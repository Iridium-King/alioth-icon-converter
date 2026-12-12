import base64
import concurrent.futures
import io
import hashlib
import importlib.util
import json
import os
import re
import socket
import ssl
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from model_health import ModelHealth, NVIDIA_IMAGES, live_endpoints, metadata_state

ROOT = Path(__file__).resolve().parent
WORKSPACE = hashlib.sha256(str(ROOT).casefold().encode()).hexdigest()[:16]
BUILD = hashlib.sha256(Path(__file__).read_bytes() + (ROOT / 'model_health.py').read_bytes()).hexdigest()[:16]
sys.path.insert(0, str(ROOT / '.runtime'))
KEYS, CATALOG, CACHE_TIME, CUSTOM = {}, [], 0, ''
GENERATION_PROGRESS = {}
CANCELLED_GENERATIONS = {}
HF_TRANSPORT_READY = False
ACTIVE_SERVICE, ACTIVE_REQUESTS = None, 0
LOCK = threading.RLock()
GEMINI = 'https://generativelanguage.googleapis.com/v1beta'
ROUTER = 'https://openrouter.ai/api/v1'
HF_CHAT = 'https://router.huggingface.co/v1'
NVIDIA = 'https://integrate.api.nvidia.com/v1'
MAX_BYTES = 40 * 1024 * 1024
HEALTH = ModelHealth(ROOT / '.runtime' / 'model-health.json')


class ServiceError(Exception):
    def __init__(self, message, status=400, kind='', retry_after=300):
        super().__init__(message)
        self.status = status
        self.kind = kind
        self.retry_after = retry_after


def request(url, key='', payload=None, gemini=False, timeout=120):
    headers = {'Accept': 'application/json', 'User-Agent': 'Alioth-Icon/2'}
    nvidia = url.startswith('https://ai.api.nvidia.com/v1/genai/') and payload is not None
    deadline, pending, request_id = time.monotonic() + timeout, False, ''
    if nvidia:
        headers['NVCF-POLL-SECONDS'] = '5'
    if key:
        headers['x-goog-api-key' if gemini else 'Authorization'] = key if gemini else 'Bearer ' + key
    if payload is not None:
        headers['Content-Type'] = 'application/json'
    req = urllib.request.Request(url, data=None if payload is None else json.dumps(payload).encode(), headers=headers)
    try:
        while True:
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError()
            with urllib.request.urlopen(req, timeout=remaining) as response:
                raw = response.read(MAX_BYTES + 1)
                if len(raw) > MAX_BYTES:
                    raise ServiceError('La respuesta supera el tamaño permitido.', 502, 'uncertain')
                if not nvidia or response.status != 202:
                    return json.loads(raw)
                pending = True
                request_id = response.headers.get('NVCF-REQID', request_id)
                if not re.fullmatch(r'[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}', request_id):
                    raise ServiceError('NVIDIA aceptó el trabajo sin un identificador válido. No se repetirá la generación.', 504, 'uncertain')
            req = urllib.request.Request('https://api.nvcf.nvidia.com/v2/nvcf/pexec/status/' + request_id, headers=headers)
            time.sleep(min(0.5, max(0, deadline - time.monotonic())))
    except urllib.error.HTTPError as error:
        if pending:
            raise ServiceError('NVIDIA aceptó el trabajo, pero no confirmó el resultado. No se repetirá la generación.', 504, 'uncertain') from None
        raw_detail = error.read(65536).decode('utf-8', errors='replace')
        detail = raw_detail.lower()
        kind = ''
        if any(word in detail for word in ('safety', 'content policy', 'prohibited', 'moderation', 'blocked prompt')):
            kind = 'policy'
        elif re.search(r'(?:model|endpoint).{0,160}(?:deprecated|retired|shutdown|decommissioned)', detail):
            kind = 'retired'
        elif re.search(r'(?:model|endpoint).{0,160}(?:suspended|disabled|unavailable|not found|not supported)', detail):
            kind = 'unavailable'
        elif error.code in (401, 402):
            kind = 'provider_access'
        elif error.code == 410:
            kind = 'retired'
        elif error.code in (403, 404, 405):
            kind = 'unavailable'
        elif error.code in (406, 415, 422):
            kind = 'parameters'
        elif error.code in (429, 500, 502, 503) or (nvidia and error.code == 504):
            kind = 'temporary'
        try:
            retry_after = max(30, min(3600, int(error.headers.get('Retry-After', '300'))))
        except (ValueError, TypeError):
            retry_after = 300
        messages = {401: 'API key inválida.', 403: 'La API key no tiene acceso al modelo.',
                    404: 'Este modelo no está disponible.', 429: 'Cuota agotada o demasiadas solicitudes.',
                    402: 'Saldo insuficiente.', 400: 'El proveedor rechazó los parámetros.',
                    405: 'El endpoint del modelo no acepta esta operación.',
                    406: 'El proveedor rechazó el formato de respuesta.',
                    415: 'El proveedor rechazó el formato de la solicitud.',
                    422: 'El proveedor rechazó los parámetros de generación.',
                    500: 'El servicio del modelo falló internamente.',
                    502: 'El proveedor recibió una respuesta inválida de su servicio.',
                    503: 'El servicio del modelo no está disponible temporalmente.',
                    504: 'El proveedor agotó el tiempo de espera sin confirmar el resultado.'}
        if error.code == 422:
            try:
                fields = {str(item.get('loc', [''])[-1]) for item in json.loads(raw_detail).get('detail', []) if isinstance(item, dict)}
                fields &= {'prompt', 'image', 'height', 'width', 'cfg_scale', 'mode', 'samples', 'seed', 'steps'}
                if fields:
                    messages[422] += ' Campos: ' + ', '.join(sorted(fields)) + '.'
            except (ValueError, TypeError, AttributeError, IndexError):
                pass
        raise ServiceError(messages.get(error.code, 'El proveedor no pudo completar la solicitud.'), error.code, kind, retry_after) from None
    except (urllib.error.URLError, TimeoutError):
        message = ('NVIDIA aceptó el trabajo, pero sigue sin confirmar el resultado. No se repetirá la generación.'
                   if pending else 'No hubo respuesta del proveedor. Revisa tu conexión.')
        raise ServiceError(message, 504, 'uncertain') from None
    except json.JSONDecodeError:
        raise ServiceError('El proveedor devolvió una respuesta no válida.', 502, 'uncertain') from None


def model(provider, ident, name='', image=False, vision=False, agent=False, protocol='chat', parameters=None):
    return {'key': provider + ':' + ident, 'id': ident, 'provider': provider, 'name': name or ident,
            'image': image, 'vision': vision, 'agent': agent, 'protocol': protocol, 'parameters': parameters or {}}


def discover(provider, key):
    found = []
    retirements = set()
    if provider in ('gemini', 'openrouter'):
        try:
            retirements = HEALTH.gemini_retirements()
        except Exception:
            pass
    def usable(entry, ident):
        canonical = ident.removeprefix('models/').removeprefix('google/')
        if canonical in retirements:
            HEALTH.exclude(provider + ':' + ident, 'Retiro anunciado por Google', 0, 'schedule')
            return False
        return HEALTH.observe(entry, provider + ':' + ident)
    if provider == 'gemini':
        page = ''
        for _ in range(5):
            data = request(GEMINI + '/models?pageSize=1000' + ('&pageToken=' + urllib.parse.quote(page) if page else ''), key, gemini=True, timeout=25)
            for entry in data.get('models', []):
                ident = entry['name'].removeprefix('models/')
                if not usable(entry, ident):
                    continue
                methods = entry.get('supportedGenerationMethods', [])
                image = bool(re.search(r'(?:image|nano-banana)', ident)) and not re.search(r'(?:embed|vision|veo)', ident)
                if image and ('gemini' in ident or 'nano-banana' in ident):
                    found.append(model(provider, ident, entry.get('displayName'), True, True,
                                       protocol='gemini' if 'generateContent' in methods else 'interactions'))
                elif 'generateContent' in methods and 'gemini' in ident:
                    found.append(model(provider, ident, entry.get('displayName'), vision=True, agent=True, protocol='gemini'))
            page = data.get('nextPageToken', '')
            if not page:
                break
    elif provider == 'openrouter':
        for entry in request(ROUTER + '/images/models', key, timeout=25).get('data', []):
            if not usable(entry, entry['id']):
                continue
            arch = entry.get('architecture', {})
            if 'image' in arch.get('output_modalities', []):
                found.append(model(provider, entry['id'], entry.get('name'), True,
                                   'image' in arch.get('input_modalities', []), protocol='router-images', parameters=entry.get('supported_parameters', {})))
        for entry in request(ROUTER + '/models', key, timeout=25).get('data', []):
            if not usable(entry, entry['id']):
                continue
            arch = entry.get('architecture', {})
            if 'text' in arch.get('output_modalities', []) and 'image' not in arch.get('output_modalities', []):
                found.append(model(provider, entry['id'], entry.get('name'), vision='image' in arch.get('input_modalities', []), agent=True))
    elif provider == 'huggingface':
        query = urllib.parse.urlencode({'inference_provider': 'all', 'pipeline_tag': 'text-to-image', 'limit': 50,
                                       'expand': 'inferenceProviderMapping', 'sort': 'likes', 'direction': -1})
        for entry in request('https://huggingface.co/api/models?' + query, key, timeout=25):
            if not usable(entry, entry['id']):
                continue
            mapping = entry.get('inferenceProviderMapping', {})
            serving = mapping.values() if isinstance(mapping, dict) else mapping
            if any(v.get('status') == 'live' and v.get('task') == 'text-to-image' for v in serving):
                found.append(model(provider, entry['id'], image=True, protocol='hf-image'))
        for entry in request(HF_CHAT + '/models', key, timeout=25).get('data', []):
            if not usable(entry, entry['id']) or not live_endpoints(entry.get('providers', [])):
                continue
            arch = entry.get('architecture', {})
            if 'text' in arch.get('output_modalities', []):
                found.append(model(provider, entry['id'], vision='image' in arch.get('input_modalities', []), agent=True))
    elif provider == 'nvidia':
        for ident, (name, _) in NVIDIA_IMAGES.items():
            if HEALTH.allowed(provider + ':' + ident):
                found.append(model(provider, ident, name, image=True, protocol='nvidia-image'))
        for entry in request(NVIDIA + '/models', key, timeout=25).get('data', []):
            ident = entry['id']
            if not usable(entry, ident):
                continue
            if not re.search(r'(?:embed|rerank|reward|guard|flux|diffusion)', ident):
                found.append(model(provider, ident, vision=bool(re.search(r'(?:vision|(?:^|[-/])vl(?:$|[-/])|vila|neva|paligemma)', ident)), agent=True))
    elif provider == 'custom':
        with LOCK:
            if not CUSTOM or key != KEYS.get('custom'):
                return []
            custom_url = CUSTOM
        for entry in request(custom_url + '/models', key, timeout=25).get('data', []):
            if not usable(entry, entry['id']):
                continue
            arch = entry.get('architecture', {})
            outputs = arch.get('output_modalities', entry.get('output_modalities', []))
            inputs = arch.get('input_modalities', entry.get('input_modalities', []))
            found.append(model(provider, entry['id'], image='image' in outputs, vision='image' not in outputs and 'image' in inputs,
                               agent='image' not in outputs, protocol='standard-image' if 'image' in outputs else 'chat'))
    return found


def catalog(refresh=False):
    global CATALOG, CACHE_TIME
    with LOCK:
        if not refresh and CATALOG and time.time() - CACHE_TIME < 300:
            return {'models': [m for m in CATALOG if HEALTH.allowed(m['key'])], 'errors': {}, 'unavailableModels': HEALTH.exclusions()}
        configured, custom_url = dict(KEYS), CUSTOM
    models, errors = [], {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        futures = {pool.submit(discover, p, k): p for p, k in configured.items()}
        for future in concurrent.futures.as_completed(futures):
            provider = futures[future]
            try:
                models.extend(future.result())
            except Exception as error:
                errors[provider] = str(error) if isinstance(error, ServiceError) else 'No se pudo consultar el catálogo.'
    with LOCK:
        if configured != KEYS or custom_url != CUSTOM:
            raise ServiceError('La configuración cambió. Actualiza los modelos.', 409)
        CATALOG, CACHE_TIME = models, time.time()
    return {'models': models, 'errors': errors, 'unavailableModels': HEALTH.exclusions()}


def candidate_models(body, capability):
    choices = [m for m in catalog()['models'] if m[capability] and (not body.get('reference') or m['vision'])]
    requested, provider = body.get('model', 'auto'), body.get('provider', 'auto')
    priority = {'gemini': 0, 'openrouter': 1, 'huggingface': 2, 'nvidia': 3, 'custom': 4}
    def rank(m):
        ident = m['id']
        recent = max([float(n) for n in re.findall(r'\d+\.\d+', ident)] or [0])
        tier = 0 if 'nano-banana' in ident else 1 if re.search('flash|schnell|mini|small', ident) else 2
        return (m['key'] != requested, provider != 'auto' and m['provider'] != provider,
                priority[m['provider']], bool(re.search('preview|experimental', ident)), tier, -recent, ident)
    ranked = sorted(choices, key=rank)
    groups = {}
    for item in ranked:
        groups.setdefault(item['provider'], []).append(item)
    return [items[index] for index in range(max(map(len, groups.values()), default=0))
            for items in groups.values() if index < len(items)]


def select_model(body, capability):
    choices = candidate_models(body, capability)
    if capability == 'agent':
        if body.get('model', 'auto') != 'auto':
            choices = [m for m in choices if m['key'] == body['model']]
        elif body.get('provider', 'auto') != 'auto':
            choices = [m for m in choices if m['provider'] == body['provider']]
    if not choices:
        raise ServiceError('No hay modelos compatibles disponibles. Conecta un proveedor y actualiza los modelos.')
    return choices[0]


def check_generation_model(chosen):
    name, ident, p = chosen['key'], chosen['id'], chosen['provider']
    if not HEALTH.allowed(name):
        raise ServiceError('El modelo está excluido.', 404, 'unavailable')
    if HEALTH.preflights.get(name, 0) > time.time():
        return
    with LOCK:
        key, custom_url = KEYS.get(p, ''), CUSTOM
    if p == 'gemini':
        entry = request(GEMINI + '/models/' + ident, key, gemini=True, timeout=12)
        if not HEALTH.observe(entry, name):
            raise ServiceError('Modelo retirado o suspendido.', 404, 'unavailable')
    elif p == 'openrouter':
        data = request(ROUTER + '/images/models/' + ident + '/endpoints', key, timeout=12)
        entry = data.get('data', data)
        if not HEALTH.observe(entry, name) or not live_endpoints(entry.get('endpoints', [])):
            raise ServiceError('El modelo no tiene proveedores activos.', 404, 'unavailable')
    elif p == 'huggingface':
        entry = request('https://huggingface.co/api/models/' + ident + '?expand=inferenceProviderMapping', key, timeout=12)
        mapping = entry.get('inferenceProviderMapping', {})
        entries = [{'provider': provider, **value} for provider, value in mapping.items()] if isinstance(mapping, dict) else mapping
        serving = [e for e in live_endpoints(entries) if e.get('task') == 'text-to-image']
        if not HEALTH.observe(entry, name) or not serving:
            raise ServiceError('El modelo no tiene proveedores activos.', 404, 'unavailable')
        chosen['parameters']['hfProvider'] = serving[0].get('provider') or 'auto'
    elif p == 'nvidia':
        # NVIDIA does not publish a unified catalog of image endpoints.
        try:
            page = HEALTH.document('https://docs.api.nvidia.com/nim/reference/' + NVIDIA_IMAGES[ident][1])
            if re.search(r'<(?:div|aside)[^>]*class="[^"]*(?:callout|warning)[^"]*"[^>]*>[^<]*(?:deprecated|retired|suspended)', page, re.I):
                HEALTH.exclude(name, 'Retiro anunciado por NVIDIA', 0, 'schedule')
                raise ServiceError('Este modelo fue retirado.', 410, 'retired')
        except ServiceError:
            raise
        except Exception:
            pass
    elif p == 'custom':
        entries = request(custom_url + '/models', key, timeout=12).get('data', [])
        entry = next((e for e in entries if e.get('id') == ident), None)
        if not entry or not HEALTH.observe(entry, name):
            raise ServiceError('Este modelo ya no está disponible.', 404, 'unavailable')
    HEALTH.preflights[name] = time.time() + 120


def quarantine(chosen, error):
    kind = error.kind
    if kind == 'provider_access':
        HEALTH.providers[chosen['provider']] = time.time() + error.retry_after
    if kind in ('retired', 'unavailable', 'temporary'):
        if HEALTH.blocked.get(chosen['key'], {}).get('source') in ('metadata', 'schedule'):
            return
        reason = {'retired': 'Retirado o deprecado', 'unavailable': 'Suspendido o sin acceso', 'temporary': 'Indisponibilidad temporal'}[kind]
        duration = 0 if kind == 'retired' else 86400 if kind == 'unavailable' else error.retry_after
        HEALTH.exclude(chosen['key'], reason, duration,
                       'access' if error.status == 403 else 'runtime')


def check_cancelled(request_id):
    with LOCK:
        if request_id in CANCELLED_GENERATIONS:
            raise ServiceError('Solicitud cancelada.', 409, 'cancelled')


def generate(body):
    prompt = str(body.get('prompt', '')).strip()
    if not prompt or len(prompt) > 8000:
        raise ServiceError('Describe el icono en un máximo de 8000 caracteres.')
    reference_image(body.get('reference'))
    request_id = str(body.get('requestId', ''))
    check_cancelled(request_id)
    choices = candidate_models(body, 'image')
    if not choices:
        check_cancelled(request_id)
        catalog(True)
        choices = candidate_models(body, 'image')
    trace = []
    def progress(chosen, phase, reason='', status=None, kind='', retry_after=0):
        trace.append({'provider': chosen['provider'], 'model': chosen['name'], 'phase': phase, 'reason': reason, 'status': status,
                      'kind': kind, 'retryAt': time.time() + retry_after if kind in ('temporary', 'provider_access') else None})
        if re.fullmatch(r'[a-f0-9]{32}', request_id):
            with LOCK:
                for key, value in list(GENERATION_PROGRESS.items()):
                    if time.time() - value['updated'] > 300:
                        GENERATION_PROGRESS.pop(key)
                if len(GENERATION_PROGRESS) < 100 or request_id in GENERATION_PROGRESS:
                    GENERATION_PROGRESS[request_id] = {'updated': time.time(), 'steps': list(trace)}
    attempts, skipped, deadline, last = 0, 0, time.monotonic() + 165, None
    for chosen in choices[:24]:
        check_cancelled(request_id)
        remaining = deadline - time.monotonic()
        if attempts >= 6 or remaining < 20:
            break
        if not HEALTH.allowed(chosen['key']):
            skipped += 1
            continue
        try:
            progress(chosen, 'checking')
            check_generation_model(chosen)
        except ServiceError as error:
            check_cancelled(request_id)
            if error.kind not in ('retired', 'unavailable', 'temporary', 'provider_access', 'parameters', 'uncertain'):
                raise
            quarantine(chosen, error)
            progress(chosen, 'fallback', str(error), error.status, error.kind, error.retry_after)
            last, skipped = error, skipped + 1
            continue
        attempts += 1
        if deadline - time.monotonic() < 10:
            break
        try:
            progress(chosen, 'generating')
            check_cancelled(request_id)
            result = generate_once(body, chosen, min(90, max(10, deadline - time.monotonic())))
            check_cancelled(request_id)
            progress(chosen, 'completed')
            result.update(fallback=attempts > 1 or skipped > 0, attempts=attempts, unavailableModels=HEALTH.exclusions(), steps=trace)
            return result
        except ServiceError as error:
            check_cancelled(request_id)
            # An ambiguous timeout may already have created a billable image.
            if error.kind not in ('retired', 'unavailable', 'temporary', 'provider_access', 'parameters'):
                progress(chosen, 'stopped', str(error), error.status, error.kind, error.retry_after)
                raise
            quarantine(chosen, error)
            progress(chosen, 'fallback', str(error), error.status, error.kind, error.retry_after)
            last = error
    if last:
        raise ServiceError('No se pudo generar con los modelos disponibles. ' + str(last), last.status, last.kind)
    raise ServiceError('No hay generadores activos compatibles. Añade una API key o actualiza los modelos.')


def reference_image(value):
    if not value:
        return None
    match = re.fullmatch(r'data:(image/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+=*)', value)
    if not match or len(value) > 12 * 1024 * 1024:
        raise ServiceError('La imagen de referencia no es válida.')
    return {'mime': match[1], 'data': match[2], 'url': value}


def image_result(data):
    try:
        raw = base64.b64decode(data, validate=True)
    except Exception:
        raise ServiceError('El proveedor devolvió una imagen inválida.') from None
    if raw.startswith(b'\x89PNG\r\n\x1a\n'):
        mime = 'image/png'
    elif raw.startswith(b'\xff\xd8'):
        mime = 'image/jpeg'
    elif raw[:4] == b'RIFF' and raw[8:12] == b'WEBP':
        mime = 'image/webp'
    else:
        raise ServiceError('El proveedor no devolvió una imagen compatible.')
    if len(raw) > 25 * 1024 * 1024:
        raise ServiceError('La imagen generada supera 25 MB.')
    return 'data:' + mime + ';base64,' + data


def configure_hf_transport():
    global HF_TRANSPORT_READY
    with LOCK:
        if not HF_TRANSPORT_READY:
            import httpx
            from huggingface_hub import set_client_factory
            context = ssl.create_default_context()
            set_client_factory(lambda: httpx.Client(verify=context, follow_redirects=True, timeout=20))
            HF_TRANSPORT_READY = True


def hf_failure(error, sent):
    status = getattr(getattr(error, 'response', None), 'status_code', None)
    detail = str(error).lower()
    if status and any(word in detail for word in ('safety', 'content policy', 'prohibited', 'moderation')):
        return ServiceError('Hugging Face rechazó la descripción por sus reglas de contenido.', status, 'policy')
    if status in (401, 402):
        return ServiceError('Hugging Face: token sin acceso o saldo insuficiente.', status, 'provider_access')
    if status in (400, 403, 404, 410, 422):
        return ServiceError('Hugging Face: este modelo no está disponible para tu token o rechazó la solicitud.', status,
                            'retired' if status == 410 else 'unavailable')
    if status in (429, 500, 502, 503):
        return ServiceError('Hugging Face: cuota agotada o servicio temporalmente no disponible.', status, 'temporary')
    if type(error).__name__ in ('ConnectError', 'ConnectTimeout') or isinstance(error, ssl.SSLError):
        return ServiceError('Hugging Face no pudo establecer una conexión segura.', 503, 'provider_access')
    if not sent:
        return ServiceError('Hugging Face no pudo preparar la solicitud para este modelo.', 503,
                            'unavailable' if isinstance(error, (ValueError, StopIteration)) else 'temporary')
    return ServiceError('Hugging Face no confirmó el resultado. Se detuvo el intento para evitar generaciones duplicadas.',
                        504, 'uncertain')


def generate_once(body, chosen, timeout):
    prompt = str(body.get('prompt', '')).strip()
    if not prompt or len(prompt) > 8000:
        raise ServiceError('Describe el icono en un máximo de 8000 caracteres.')
    ref = reference_image(body.get('reference'))
    with LOCK:
        key, custom_url = KEYS.get(chosen['provider'], ''), CUSTOM
    ident, protocol = chosen['id'], chosen['protocol']
    prompt += '\nCreate a single centered square app icon, legible at small sizes, clean silhouette, no mockup, no watermark.'
    if protocol == 'gemini':
        parts = [{'text': prompt}]
        if ref:
            parts.append({'inlineData': {'mimeType': ref['mime'], 'data': ref['data']}})
        data = request(GEMINI + '/models/' + ident + ':generateContent', key,
                       {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': {'responseModalities': ['TEXT', 'IMAGE'],
                        'imageConfig': {'aspectRatio': '1:1'}}}, gemini=True, timeout=timeout)
        images = [image_result(p['inlineData']['data']) for c in data.get('candidates', []) for p in c.get('content', {}).get('parts', []) if p.get('inlineData', {}).get('data')]
    elif protocol == 'interactions':
        inputs = [{'type': 'text', 'text': prompt}]
        if ref:
            inputs.append({'type': 'image', 'mime_type': ref['mime'], 'data': ref['data']})
        data = request(GEMINI + '/interactions', key, {'model': ident, 'input': inputs,
                       'response_format': {'type': 'image', 'mime_type': 'image/png', 'aspect_ratio': '1:1', 'image_size': '1K'}}, gemini=True, timeout=timeout)
        output = data.get('output_image')
        outputs = [o for step in data.get('steps', []) if step.get('type') == 'model_output'
                   for o in step.get('content', []) if o.get('type') == 'image']
        if not outputs:
            outputs = [output] if isinstance(output, dict) else [o for o in data.get('outputs', []) if o.get('type') == 'image']
        images = [image_result(o['data']) for o in outputs if o.get('data')]
    elif protocol == 'router-images':
        payload = {'model': ident, 'prompt': prompt}
        for name, value in [('aspect_ratio', '1:1'), ('resolution', '1K'), ('output_format', 'png')]:
            descriptor = chosen['parameters'].get(name, {})
            if name in chosen['parameters'] and (not isinstance(descriptor, dict) or descriptor.get('type') != 'enum' or value in descriptor.get('values', [])):
                payload[name] = value
        if ref:
            payload['input_references'] = [{'type': 'image_url', 'image_url': {'url': ref['url']}}]
        data = request(ROUTER + '/images', key, payload, timeout=timeout)
        images = [image_result(o['b64_json']) for o in data.get('data', []) if o.get('b64_json')]
    elif protocol == 'hf-image':
        try:
            from huggingface_hub import InferenceClient
            configure_hf_transport()
        except ImportError:
            raise ServiceError('Ejecuta INSTALAR_DEPENDENCIAS.BAT para usar Hugging Face.', 503, 'provider_access') from None
        sent = False
        try:
            client = InferenceClient(provider=chosen['parameters'].get('hfProvider', 'auto'), api_key=key, timeout=timeout)
            original_post = client._inner_post
            def tracked_post(*args, **kwargs):
                nonlocal sent
                sent = True
                return original_post(*args, **kwargs)
            client._inner_post = tracked_post
            image = client.text_to_image(prompt, model=ident)
            output = io.BytesIO()
            image.save(output, format='PNG')
            images = [image_result(base64.b64encode(output.getvalue()).decode())]
        except ServiceError:
            raise
        except Exception as error:
            raise hf_failure(error, sent) from None
    elif protocol == 'nvidia-image':
        payload = {'width': 1024, 'height': 1024, 'samples': 1, 'seed': int(time.time()) % 2147483647}
        if 'flux.1' in ident:
            quick = 'schnell' in ident
            payload.update(prompt=prompt, mode='base', cfg_scale=0 if quick else 5, steps=4 if quick else 50)
        else:
            payload.update(text_prompts=[{'text': prompt, 'weight': 1}], cfg_scale=5,
                           clip_guidance_preset='NONE', sampler='K_DPM_2_ANCESTRAL', steps=25)
        data = request('https://ai.api.nvidia.com/v1/genai/' + ident, key, payload, timeout=timeout)
        images = [image_result(o['base64']) for o in data.get('artifacts', []) if o.get('base64')]
    else:
        if ref:
            raise ServiceError('Este endpoint compatible no admite imágenes de referencia.')
        data = request(custom_url + '/images/generations', key, {'model': ident, 'prompt': prompt, 'size': '1024x1024', 'response_format': 'b64_json', 'n': 1}, timeout=timeout)
        images = [image_result(o['b64_json']) for o in data.get('data', []) if o.get('b64_json')]
    if not images:
        raise ServiceError('El modelo no devolvió imágenes. Ajusta la descripción o selecciona otro modelo.')
    return {'images': images, 'model': chosen}


def chat(body, instruction):
    chosen = select_model(body, 'agent')
    with LOCK:
        key, custom_url = KEYS.get(chosen['provider'], ''), CUSTOM
    ref = reference_image(body.get('reference'))
    prompt = instruction + '\nUSER REQUEST:\n' + str(body.get('prompt', ''))[:12000]
    if chosen['provider'] == 'gemini':
        parts = [{'text': prompt}]
        if ref:
            parts.append({'inlineData': {'mimeType': ref['mime'], 'data': ref['data']}})
        data = request(GEMINI + '/models/' + chosen['id'] + ':generateContent', key, {'contents': [{'role': 'user', 'parts': parts}],
                       'generationConfig': {'responseMimeType': 'application/json'}}, gemini=True)
        text = ''.join(p.get('text', '') for c in data.get('candidates', []) for p in c.get('content', {}).get('parts', []))
    else:
        content = prompt if not ref else [{'type': 'text', 'text': prompt}, {'type': 'image_url', 'image_url': {'url': ref['url']}}]
        endpoint = {'openrouter': ROUTER, 'huggingface': HF_CHAT, 'nvidia': NVIDIA, 'custom': custom_url}[chosen['provider']]
        data = request(endpoint + '/chat/completions', key, {'model': chosen['id'], 'messages': [{'role': 'user', 'content': content}], 'temperature': 0.2, 'max_tokens': 5000})
        text = data.get('choices', [{}])[0].get('message', {}).get('content', '')
    try:
        result = json.loads(re.sub(r'^```(?:json)?\s*|\s*```$', '', text.strip()))
        if not isinstance(result, dict):
            raise ValueError()
        return result, chosen
    except (ValueError, TypeError, AttributeError):
        raise ServiceError('El modelo devolvió un plan inválido. Intenta de nuevo o cambia de modelo.') from None


def dispatch(route, body):
    global CUSTOM, CACHE_TIME, CATALOG
    if route == 'config':
        url = str(body.get('baseURL', '')).strip().rstrip('/')
        if url:
            parsed = urllib.parse.urlparse(url)
            if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
                raise ServiceError('El endpoint compatible debe ser una URL HTTPS sin credenciales.')
        keys = {}
        for provider, value in body.get('keys', {}).items():
            if provider in ('gemini', 'openrouter', 'huggingface', 'nvidia', 'custom') and isinstance(value, str) and value.strip():
                if len(value) > 4096 or '\n' in value or '\r' in value:
                    raise ServiceError('La API key no es válida.')
                keys[provider] = value.strip()
        with LOCK:
            if 'baseURL' not in body:
                url = CUSTOM
            if url != CUSTOM and url and 'custom' in KEYS and 'custom' not in keys and not body.get('forget'):
                raise ServiceError('Escribe la API key del nuevo proveedor compatible para cambiar de dirección.')
            if body.get('forget'):
                for provider in KEYS:
                    HEALTH.provider_reset(provider)
                KEYS.clear()
            for provider, value in keys.items():
                KEYS[provider] = value
                HEALTH.provider_reset(provider)
            CUSTOM = url
            if 'custom' in KEYS and not CUSTOM:
                KEYS.pop('custom')
            CACHE_TIME, CATALOG = 0, []
        return {'configured': list(KEYS)}
    if route == 'models':
        return catalog(body.get('refresh', False))
    if route == 'generate':
        return generate(body)
    if route == 'cancel-generation':
        request_id = str(body.get('requestId', ''))
        if not re.fullmatch(r'[a-f0-9]{32}', request_id):
            raise ServiceError('Identificador de generación inválido.')
        with LOCK:
            now = time.monotonic()
            for key, timestamp in list(CANCELLED_GENERATIONS.items()):
                if now - timestamp > 600:
                    CANCELLED_GENERATIONS.pop(key)
            CANCELLED_GENERATIONS[request_id] = now
        return {'cancelled': True}
    if route == 'generation-status':
        with LOCK:
            return {'steps': list(GENERATION_PROGRESS.get(str(body.get('requestId', '')), {}).get('steps', []))}
    if route == 'translate':
        result, _ = chat({**body, 'reference': None}, 'Return only JSON {"english":"short English icon search term","terms":["synonym"]}. Maximum 5 terms.')
        return result
    if route == 'plan':
        tools = body.get('tools', {})
        if not isinstance(tools, dict) or len(json.dumps(tools)) > 30000:
            raise ServiceError('Catálogo de acciones inválido.')
        instruction = ('You operate ALIOTH Icon Converter. Return ONLY JSON {"message":"brief Spanish explanation","actions":'
                       '[{"tool":"tool_name","args":{},"label":"brief Spanish action"}]}. Maximum 20 actions. Only use listed tools and arguments; '
                       'never code, URLs, scripts or external commands. Actions will be reviewed before execution. Indices are zero-based. '
                       'Respect user intent; do not export/download/save or generate images unless requested. Never invent search results: '
                       'search_icons then use_search_result may use the returned indices. When there is no image start with new_canvas, '
                       'generate_image or search_icons/use_search_result. State: ' + json.dumps(body.get('state', {}), ensure_ascii=False)[:12000] +
                       '\nAvailable tools and schemas: ' + json.dumps(tools, ensure_ascii=False))
        result, chosen = chat(body, instruction)
        if not isinstance(result.get('actions'), list) or len(result['actions']) > 20:
            raise ServiceError('El plan supera 20 acciones o tiene un formato inválido.')
        for action in result['actions']:
            if not isinstance(action, dict) or action.get('tool') not in tools or not isinstance(action.get('args', {}), dict):
                raise ServiceError('El plan contiene una acción no disponible.')
        return {'plan': result, 'model': chosen}
    raise ServiceError('Ruta no disponible.', 404)


class LocalHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = False

    def server_bind(self):
        if hasattr(socket, 'SO_EXCLUSIVEADDRUSE'):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def live_state():
    global ACTIVE_SERVICE
    with LOCK:
        state = vars(ACTIVE_SERVICE) if ACTIVE_SERVICE else globals()
        if ACTIVE_REQUESTS:
            return state
        try:
            build = hashlib.sha256((ROOT / 'server.py').read_bytes() + (ROOT / 'model_health.py').read_bytes()).hexdigest()[:16]
            if build != state['BUILD']:
                spec = importlib.util.spec_from_file_location('_alioth_live_' + build, ROOT / 'server.py')
                module = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(module)
                health_spec = importlib.util.spec_from_file_location('_alioth_health_' + build, ROOT / 'model_health.py')
                health_module = importlib.util.module_from_spec(health_spec)
                health_spec.loader.exec_module(health_module)
                for name in ('ModelHealth', 'metadata_state', 'live_endpoints', 'NVIDIA_IMAGES'):
                    setattr(module, name, getattr(health_module, name))
                for name in ('KEYS', 'CUSTOM', 'LOCK', 'GENERATION_PROGRESS'):
                    setattr(module, name, state[name])
                module.HEALTH = module.ModelHealth(state['HEALTH'].path)
                module.HEALTH.providers.update(state['HEALTH'].providers)
                module.ServiceError = ServiceError
                ACTIVE_SERVICE = module
                state = vars(module)
        except (OSError, SyntaxError, ImportError, ValueError):
            pass
        return state


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def respond(self, status, value):
        data = json.dumps(value, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(data)

    def valid_host(self):
        return self.headers.get('Host') == '127.0.0.1:' + str(self.server.server_port)

    def do_GET(self):
        if not self.valid_host():
            return self.respond(403, {'error': 'Origen no permitido.'})
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if path == '/api/ai/health':
            state = live_state()
            return self.respond(200, {'app': 'alioth-icon-ai', 'configured': list(state['KEYS']), 'baseURL': state['CUSTOM'], 'workspace': WORKSPACE, 'build': state['BUILD'],
                                     'features': ['image-fallback', 'generation-progress', 'live-update']})
        relative = path.lstrip('/') or 'index.html'
        target = (ROOT / relative).resolve()
        if not target.is_relative_to(ROOT) or not (relative == 'index.html' or relative.startswith(('CSS/', 'JS/', 'ICONOS/'))):
            return self.respond(404, {'error': 'Archivo no disponible.'})
        if not target.is_file() or target.suffix.lower() not in ('.html', '.js', '.css', '.png', '.ico', '.svg', '.jpg', '.webp'):
            return self.respond(404, {'error': 'Archivo no disponible.'})
        mime = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png',
                '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp'}
        raw = target.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', mime[target.suffix.lower()])
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Cache-Control', 'no-cache')
        self.end_headers()
        self.wfile.write(raw)

    def do_POST(self):
        global ACTIVE_REQUESTS
        origin = 'http://127.0.0.1:' + str(self.server.server_port)
        if not self.valid_host() or self.headers.get('Origin') != origin or self.headers.get('X-Alioth-Client') != 'icon-editor':
            return self.respond(403, {'error': 'Origen no permitido.'})
        body = {}
        state = globals()
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if length < 2 or length > MAX_BYTES:
                raise ServiceError('Solicitud demasiado grande.', 413)
            body = json.loads(self.rfile.read(length))
            if not isinstance(body, dict):
                raise ServiceError('Solicitud inválida.')
            if not self.path.startswith('/api/ai/'):
                raise ServiceError('Ruta no disponible.', 404)
            with LOCK:
                state = live_state()
                ACTIVE_REQUESTS += 1
            try:
                result = state['dispatch'](self.path.removeprefix('/api/ai/'), body)
            finally:
                with LOCK:
                    ACTIVE_REQUESTS -= 1
            self.respond(200, result)
        except ServiceError as error:
            self.respond(error.status if 400 <= error.status <= 599 else 400,
                         {'error': str(error), 'unavailableModels': state['HEALTH'].exclusions(),
                          'steps': state['GENERATION_PROGRESS'].get(str(body.get('requestId', '')) if isinstance(body, dict) else '', {}).get('steps', [])})
        except (ValueError, TypeError, KeyError):
            self.respond(400, {'error': 'Solicitud inválida.'})
        except (BrokenPipeError, ConnectionResetError):
            pass
        except Exception:
            self.respond(500, {'error': 'No se pudo completar la operación.'})


def open_app(port):
    url = 'http://127.0.0.1:' + str(port) + ('/?setup=1' if not KEYS else '')
    for candidate in [Path(os.environ.get('PROGRAMFILES', '')) / 'Google/Chrome/Application/chrome.exe',
                      Path(os.environ.get('PROGRAMFILES(X86)', '')) / 'Microsoft/Edge/Application/msedge.exe',
                      Path(os.environ.get('LOCALAPPDATA', '')) / 'Google/Chrome/Application/chrome.exe']:
        if candidate.is_file():
            subprocess.Popen([str(candidate), '--app=' + url, '--start-maximized'])
            return
    import webbrowser
    webbrowser.open(url)


def main():
    ports = range(8905, 8916)
    def probe(port):
        try:
            data = request('http://127.0.0.1:' + str(port) + '/api/ai/health', timeout=0.5)
            if data.get('app') == 'alioth-icon-ai' and data.get('workspace') == WORKSPACE and data.get('build') == BUILD:
                return port
        except Exception:
            pass
        return None
    with concurrent.futures.ThreadPoolExecutor(max_workers=11) as pool:
        existing = next((port for port in pool.map(probe, ports) if port is not None), None)
    if existing:
        if '--open' in sys.argv:
            open_app(existing)
        return
    for port in ports:
        try:
            server = LocalHTTPServer(('127.0.0.1', port), Handler)
            if '--open' in sys.argv:
                open_app(port)
            server.serve_forever()
            return
        except OSError:
            continue
    raise SystemExit('No hay un puerto local disponible entre 8905 y 8915.')


if __name__ == '__main__':
    main()

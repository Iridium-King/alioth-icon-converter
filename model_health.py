import html
import json
import re
import threading
import time
import urllib.request
from datetime import date, datetime
from pathlib import Path

INACTIVE = {'deprecated', 'retired', 'suspended', 'disabled', 'unavailable', 'inactive', 'shutdown', 'deleted', 'decommissioned', 'offline', 'error'}
PERMANENT = {'deprecated', 'retired', 'shutdown', 'deleted', 'decommissioned'}


def retirement_due(value):
    if not isinstance(value, str):
        return False
    value = ' '.join(value.replace(',', ' ').split())
    match = re.search(r'\b\d{4}-\d{2}-\d{2}|\b[A-Za-z]+ \d{1,2} \d{4}\b|\b\d{1,2} [A-Za-z]+ \d{4}\b', value)
    if match:
        for fmt in ('%Y-%m-%d', '%B %d %Y', '%b %d %Y', '%d %B %Y', '%d %b %Y'):
            try:
                return datetime.strptime(match[0], fmt).date() <= date.today()
            except ValueError:
                continue
    return False


def metadata_state(entry):
    if any(retirement_due(entry.get(field)) for field in ('deprecation_date', 'deprecationDate', 'shutdown_date', 'retirement_date')):
        return 'deprecated'
    for field in ('deprecated', 'is_deprecated', 'retired', 'suspended', 'disabled'):
        if entry.get(field) is True:
            return 'deprecated' if 'deprecated' in field else field
    if entry.get('active') is False or entry.get('enabled') is False or entry.get('available') is False:
        return 'inactive'
    for field in ('status', 'state', 'lifecycle', 'availability'):
        value = entry.get(field, '')
        if isinstance(value, dict):
            value = value.get('status', value.get('state', ''))
        if isinstance(value, str) and value.lower() in INACTIVE:
            return value.lower()
    return ''


def live_endpoints(entries):
    return [entry for entry in entries if not metadata_state(entry) and entry.get('status', 'live') in (None, 0, 'live', 'active', 'available', 'ready')]


class ModelHealth:
    def __init__(self, path):
        self.path = Path(path)
        self.lock = threading.RLock()
        self.blocked, self.providers, self.documents, self.preflights = {}, {}, {}, {}
        try:
            saved = json.loads(self.path.read_text(encoding='utf-8'))
            self.blocked = {key: value for key, value in saved.items()
                            if isinstance(key, str) and len(key) < 300 and isinstance(value, dict)
                            and isinstance(value.get('until'), (float, int)) and isinstance(value.get('reason'), str)
                            and not (value.get('source') in ('schedule', 'metadata') and not value['until'])}
        except (OSError, ValueError, TypeError, AttributeError):
            pass

    def exclude(self, key, reason, seconds=900, source='runtime'):
        with self.lock:
            if seconds and self.blocked.get(key, {}).get('until') == 0:
                return
            self.blocked[key] = {'reason': reason, 'until': time.time() + seconds if seconds else 0, 'source': source}
            self.preflights.pop(key, None)
            try:
                self.path.parent.mkdir(parents=True, exist_ok=True)
                pending = self.path.with_suffix('.tmp')
                pending.write_text(json.dumps(self.blocked), encoding='utf-8')
                pending.replace(self.path)
            except OSError:
                pass

    def exclusions(self):
        with self.lock:
            return {key: value['reason'] for key, value in self.blocked.items()
                    if not value['until'] or value['until'] > time.time()}

    def allowed(self, key):
        return key not in self.exclusions() and self.providers.get(key.split(':', 1)[0], 0) <= time.time()

    def observe(self, entry, key):
        state = metadata_state(entry)
        if state:
            self.exclude(key, 'Retirado o deprecado' if state in PERMANENT else 'Suspendido o no disponible',
                         0 if state in PERMANENT else 900, 'metadata')
            return False
        with self.lock:
            old = self.blocked.get(key)
            confirmed_live = entry.get('status') in (0, 'live', 'active', 'available', 'ready') or any(entry.get(f) is True for f in ('active', 'enabled', 'available'))
            if confirmed_live and old and old.get('source') == 'metadata' and old['until']:
                self.blocked.pop(key)
        return self.allowed(key)

    def document(self, url, ttl=21600):
        with self.lock:
            cached = self.documents.get(url)
            if cached and time.time() - cached[0] < ttl:
                return cached[1]
        req = urllib.request.Request(url, headers={'User-Agent': 'Alioth-Icon/2'})
        with urllib.request.urlopen(req, timeout=12) as response:
            text = response.read(3 * 1024 * 1024).decode('utf-8')
        with self.lock:
            self.documents[url] = (time.time(), text)
        return text

    def gemini_retirements(self):
        page = self.document('https://ai.google.dev/gemini-api/docs/deprecations')
        retired = set()
        rows = re.findall(r'<tr\b[^>]*>(.*?)</tr>', page, re.S | re.I)
        for row in rows:
            cells = re.findall(r'<td\b[^>]*>(.*?)</td>', row, re.S | re.I)
            if len(cells) < 3:
                continue
            ident = html.unescape(re.sub('<[^>]+>', '', cells[0])).strip()
            retirement = html.unescape(re.sub('<[^>]+>', '', cells[2])).strip()
            if ident and retirement_due(retirement):
                retired.add(ident)
        if not rows:
            raise ValueError('El calendario de retiro no pudo leerse.')
        return retired

    def provider_reset(self, provider):
        with self.lock:
            self.providers.pop(provider, None)
            for key in list(self.preflights):
                if key.startswith(provider + ':'):
                    self.preflights.pop(key)
            for key, value in list(self.blocked.items()):
                if key.startswith(provider + ':') and value.get('source') == 'access' and value['until']:
                    self.blocked.pop(key)


NVIDIA_IMAGES = {
    'black-forest-labs/flux.1-schnell': ('FLUX.1 Schnell', 'black-forest-labs-flux_1-schnell-infer'),
    'black-forest-labs/flux.1-dev': ('FLUX.1 Dev', 'black-forest-labs-flux_1-dev-infer'),
    'stabilityai/stable-diffusion-xl': ('Stable Diffusion XL', 'stabilityai-stable-diffusion-xl-infer')
}

'use strict';

const aiBridge = { available: false, configured: [], models: [], generationController: null, unavailable: {}, lastRefresh: 0, refreshing: false,
    nativeFallback: true, progress: false, cooldowns: new Map(), failures: new Map() };
const providerNames = { gemini: 'Gemini', openrouter: 'OpenRouter', huggingface: 'Hugging Face', nvidia: 'NVIDIA', custom: 'Compatible' };
const aiElement = id => document.getElementById(id);

function aiFeedback(id, message, error = false) {
    const element = aiElement(id);
    element.textContent = message;
    element.classList.toggle('error', error);
}

async function aiRequest(route, body = {}, options = {}) {
    if (!aiBridge.available) throw new Error('Abre la aplicación con INICIAR.BAT para conectar la IA.');
    if (route === 'generate' && !options.singleAttempt && !aiBridge.nativeFallback) return generateWithLegacyFallback(body, options);
    if (route === 'generate' && !options.singleAttempt) hideGenerationHelp();
    const controller = new AbortController();
    const abort = () => {
        if (controller.signal.aborted) return;
        controller.abort();
        if (route === 'generate' && body.requestId) {
            aiRequest('cancel-generation', { requestId: body.requestId }, { timeout: 5000 })
                .catch(() => aiFeedback('generationStatus', 'No se pudo confirmar la cancelación en el servidor local.', true));
        }
    };
    options.signal?.addEventListener('abort', abort, { once: true });
    if (options.signal?.aborted) controller.abort();
    const timer = setTimeout(abort, options.timeout || 180000);
    let polling = false, progressTimer;
    if (route === 'generate' && aiBridge.progress && !options.singleAttempt && !controller.signal.aborted) {
        body = { ...body, requestId: Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('') };
        progressTimer = setInterval(async () => {
            if (polling || controller.signal.aborted) return;
            polling = true;
            try {
                const progress = await aiRequest('generation-status', { requestId: body.requestId }, { signal: controller.signal, timeout: 3000 });
                if (!controller.signal.aborted) reportGenerationSteps(progress.steps || [], options);
            } catch {} finally { polling = false; }
        }, 1000);
    }
    try {
        const response = await fetch(`/api/ai/${route}`, {
            method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Alioth-Client': 'icon-editor' },
            body: JSON.stringify(body), signal: controller.signal, keepalive: route === 'cancel-generation'
        });
        const data = await response.json();
        if (route === 'generate' && data.steps) reportGenerationSteps(data.steps, options);
        if (data.unavailableModels) applyModelHealth(data.unavailableModels);
        if (!response.ok) {
            const error = new Error(data.error || 'No se pudo completar la solicitud.');
            error.status = response.status; error.steps = data.steps || [];
            error.nativeFallback = Object.hasOwn(data, 'unavailableModels'); throw error;
        }
        return data;
    } catch (error) {
        if (error.name === 'AbortError') {
            const stopped = new Error(options.signal?.aborted ? 'Solicitud cancelada.' : 'El proveedor tardó demasiado. Comprueba su estado antes de volver a generar.');
            if (route === 'generate' && !options.singleAttempt && !options.signal?.aborted) showGenerationHelp(stopped);
            throw stopped;
        }
        if (route === 'generate' && !options.singleAttempt) showGenerationHelp(error);
        throw error;
    } finally {
        clearTimeout(timer);
        clearInterval(progressTimer);
        options.signal?.removeEventListener('abort', abort);
    }
}

let generationRetryTimer;
function hideGenerationHelp() {
    clearInterval(generationRetryTimer);
    const panel = aiElement('generationHelp'); panel.hidden = true; panel.replaceChildren();
}

function showGenerationHelp(error) {
    hideGenerationHelp();
    const panel = aiElement('generationHelp'), steps = error.steps || [];
    const failures = steps.filter(step => step.phase === 'fallback' || step.phase === 'stopped');
    const last = failures.at(-1), uncertain = last?.phase === 'stopped' && (!last.kind || last.kind === 'uncertain') && last.status === 504;
    const title = document.createElement('p'); title.textContent = uncertain || !error.status
        ? 'El resultado no se confirmó. Comprueba el estado del proveedor antes de enviar otra generación.'
        : 'No se pudo completar la generación. Estas acciones pueden resolverlo:';
    panel.append(title); panel.hidden = false;
    const descriptions = { 401: 'Reemplaza la API key en Configuración.', 402: 'Revisa el saldo y los permisos de la cuenta.',
        403: 'Esta clave no tiene acceso al modelo. Revisa los permisos o conecta otro proveedor.',
        404: 'El modelo no está disponible; se omite automáticamente.', 410: 'El modelo fue retirado; se omite automáticamente.',
        422: 'El modelo rechazó los ajustes; actualiza los modelos o conecta otra alternativa.',
        429: 'La cuota está agotada o limitada. Espera el reintento o revisa el plan.',
        500: 'El servicio falló. Conecta otra alternativa o espera a que se recupere.',
        502: 'El servicio devolvió una respuesta inválida. Prueba otra alternativa.',
        503: 'Servicio temporalmente no disponible. Espera o conecta otro proveedor.',
        504: 'El servicio no confirmó el resultado a tiempo. Consulta su estado.' };
    const providers = new Map();
    for (const step of failures) if (!providers.has(step.provider) || [401, 402].includes(step.status)) providers.set(step.provider, step);
    if (!providers.size && error.status) providers.set('', { status: error.status });
    for (const [provider, step] of providers) {
        const row = document.createElement('p'); row.textContent = `${providerNames[provider] ? providerNames[provider] + ': ' : ''}${descriptions[step.status] || 'Actualiza los modelos o revisa la configuración del proveedor.'}`;
        panel.append(row);
    }
    const add = (text, action) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = text; button.addEventListener('click', action); panel.append(button); return button; };
    add('Configuración', openApiSettings).dataset.icon = 'settings';
    add('Actualizar modelos', () => refreshAiModels()).dataset.icon = 'rotate';
    if (!uncertain && error.status && error.status !== 400) {
        const retryAt = Math.min(...failures.map(step => Number(step.retryAt) * 1000).filter(value => value > Date.now()));
        const retry = add('Reintentar', () => aiElement('btnCreateImage').click());
        const tick = () => { const remaining = Number.isFinite(retryAt) ? Math.max(0, Math.ceil((retryAt - Date.now()) / 1000)) : 0; retry.disabled = remaining > 0; retry.textContent = remaining ? `Reintentar en ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` : 'Reintentar'; if (!remaining) clearInterval(generationRetryTimer); };
        generationRetryTimer = setInterval(tick, 1000); tick();
    }
}

function reportGenerationSteps(steps, options = {}) {
    const last = steps.at(-1);
    if (!last) return;
    const attempted = [...new Set(steps.filter(step => step.phase === 'generating').map(step => `${providerNames[step.provider]} · ${step.model}`))];
    const name = `${providerNames[last.provider]} · ${last.model}`;
    const message = last.phase === 'fallback' ? `${name}: ${last.reason} Buscando otra alternativa…`
        : last.phase === 'checking' ? `Comprobando ${name}…` : last.phase === 'generating' ? `Generando con ${name}…`
        : last.phase === 'completed' ? `Icono listo · ${name}` : last.reason;
    if (options.onProgress) options.onProgress(message);
    else aiFeedback('generationStatus', message);
    const failures = [...new Map(steps.filter(step => step.phase === 'fallback' || step.phase === 'stopped').map(step =>
          [`${providerNames[step.provider]} · ${step.model}`, `${step.reason}${step.status ? ` (HTTP ${step.status})` : ''}`])).entries()].map(([model, reason]) => `${model}: ${reason}`);
    aiElement('generationAttempts').textContent = attempted.length ? `Modelos intentados (${attempted.length}): ${attempted.join(' → ')}${failures.length ? '\n' + failures.join('\n') : ''}` : '';
}

async function generateWithLegacyFallback(body, options) {
    const compatible = () => aiBridge.models.filter(model => model.image && (!body.reference || model.vision) &&
        !aiBridge.unavailable[model.key] && (aiBridge.cooldowns.get(model.key) || 0) < Date.now());
    if (!compatible().length) await refreshAiModels({ quiet: true });
    const priority = { gemini: 0, openrouter: 1, huggingface: 2, nvidia: 3, custom: 4 };
    const choices = compatible().sort((a, b) => Number(a.key !== body.model) - Number(b.key !== body.model) ||
        Number(body.provider !== 'auto' && a.provider !== body.provider) - Number(body.provider !== 'auto' && b.provider !== body.provider) ||
        priority[a.provider] - priority[b.provider] || Number(/preview|experimental/.test(a.id)) - Number(/preview|experimental/.test(b.id)) ||
        Number(!/nano-banana/.test(a.id)) - Number(!/nano-banana/.test(b.id)) || a.id.localeCompare(b.id));
    const groups = new Map();
    for (const model of choices) {
        if (!groups.has(model.provider)) groups.set(model.provider, []);
        groups.get(model.provider).push(model);
    }
    const ordered = [];
    for (let index = 0; index < choices.length; index++) for (const models of groups.values()) if (models[index]) ordered.push(models[index]);
    const blockedProviders = new Set(), steps = [];
    let last, attempts = 0;
    const deadline = Date.now() + 165000;
    for (const model of ordered) {
        if (attempts >= 6 || Date.now() > deadline - 10000) break;
        if (options.signal?.aborted) throw new Error('Solicitud cancelada.');
        if (blockedProviders.has(model.provider) || (aiBridge.cooldowns.get(model.provider) || 0) > Date.now()) continue;
        attempts++;
        steps.push({ provider: model.provider, model: model.name, phase: 'generating' }); reportGenerationSteps(steps, options);
        try {
            const data = await aiRequest('generate', { ...body, provider: model.provider, model: model.key },
                { ...options, singleAttempt: true, timeout: Math.min(90000, deadline - Date.now()) });
            steps.push({ provider: data.model.provider, model: data.model.name, phase: 'completed' }); reportGenerationSteps(steps, options);
            return { ...data, fallback: attempts > 1, attempts, steps };
        } catch (error) {
            if (error.nativeFallback) aiBridge.nativeFallback = true;
            if (options.signal?.aborted || error.nativeFallback || /respuesta no válida|completar la operación/.test(error.message) ||
                ![401, 402, 403, 404, 410, 429, 500, 502, 503].includes(error.status)) throw error;
            last = error;
            if ([401, 402].includes(error.status)) {
                blockedProviders.add(model.provider); aiBridge.cooldowns.set(model.provider, Date.now() + 300000);
            } else aiBridge.cooldowns.set(model.key, error.status === 410 ? Infinity : Date.now() + (error.status === 404 ? 86400000 : 300000));
            const failedKey = [401, 402].includes(error.status) ? model.provider : model.key;
            aiBridge.failures.set(failedKey, { provider: model.provider, model: model.name, reason: error.message });
            if ([404, 410].includes(error.status)) applyModelHealth({ ...aiBridge.unavailable, [model.key]: 'Modelo no disponible' });
            steps.push({ provider: model.provider, model: model.name, phase: 'fallback', reason: error.message }); reportGenerationSteps(steps, options);
        }
    }
    if (!attempts) {
        const reasons = [...aiBridge.failures].filter(([key]) => (aiBridge.cooldowns.get(key) || 0) > Date.now())
            .map(([key, failure]) => `${providerNames[failure.provider]} · ${failure.model}: ${failure.reason}${aiBridge.cooldowns.get(key) === Infinity ? '' : ` (reintento en ${Math.ceil((aiBridge.cooldowns.get(key) - Date.now()) / 1000)} s)`}`);
        if (reasons.length) aiElement('generationAttempts').textContent = reasons.join('\n');
        throw new Error(reasons.length ? 'Los candidatos restantes están en pausa. Revisa los motivos y tiempos indicados abajo.'
            : body.reference ? 'No hay generadores disponibles que acepten la imagen de referencia.' : 'No hay generadores disponibles. Abre Configuración y actualiza los modelos.');
    }
    throw new Error(`Se probaron ${attempts} modelos. Ninguno pudo generar. ${last?.message || ''}`);
}

function iconReference(maxSize = 768) {
    if (!currentImage) return null;
    const canvas = document.createElement('canvas');
    const ratio = Math.min(1, maxSize / Math.max(currentImage.width, currentImage.height));
    canvas.width = Math.max(1, Math.round(currentImage.width * ratio));
    canvas.height = Math.max(1, Math.round(currentImage.height * ratio));
    canvas.getContext('2d').drawImage(currentImage, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
}

function updateModelSelectors() {
    aiElement('aiConnectionLabel').textContent = aiBridge.configured.length
        ? `${aiBridge.configured.length} proveedor${aiBridge.configured.length > 1 ? 'es' : ''} conectado${aiBridge.configured.length > 1 ? 's' : ''} · elección automática`
        : 'Conecta un proveedor para crear con IA.';
    aiElement('btnAddApiKeys').textContent = aiBridge.configured.length ? 'Configurar' : 'API keys';
    aiElement('btnAddApiKeys').dataset.icon = aiBridge.configured.length ? 'settings' : 'key';
    const count = Object.keys(aiBridge.unavailable).length;
    aiElement('modelHealthSummary').textContent = count ? `${count} modelos excluidos por retiro, suspensión o falta de disponibilidad. Se comprueba el estado antes de generar.`
        : 'Estado automático: catálogo actualizado periódicamente y comprobación antes de generar.';
    const provider = aiElement('generationProvider');
    const previousProvider = provider.value;
    provider.replaceChildren(new Option('Automático · prioridad Gemini', 'auto'));
    for (const key of aiBridge.configured) {
        if (key === 'custom' && aiElement('generationReference').checked) continue;
        provider.add(new Option(providerNames[key], key));
    }
    provider.value = Array.from(provider.options).some(o => o.value === previousProvider) ? previousProvider : 'auto';
    for (const [id, capability, reference] of [
        ['generationModel', 'image', aiElement('generationReference').checked],
        ['agentModel', 'agent', aiElement('agentReference').checked && !!currentImage]
    ]) {
        const select = aiElement(id), previous = select.value;
        select.replaceChildren(new Option('Elegir automáticamente', 'auto'));
        const models = aiBridge.models.filter(m => m[capability] && (!reference || m.vision) &&
            (id !== 'generationModel' || provider.value === 'auto' || m.provider === provider.value));
        models.sort((a, b) => a.provider.localeCompare(b.provider) || a.name.localeCompare(b.name));
        for (const m of models) select.add(new Option(`${providerNames[m.provider]} · ${m.name}`, m.key));
        select.value = Array.from(select.options).some(o => o.value === previous) ? previous : 'auto';
    }
    const summary = aiElement('providerSummary');
    summary.replaceChildren();
    for (const key of aiBridge.configured) {
        const row = document.createElement('div');
        const images = aiBridge.models.filter(m => m.provider === key && m.image).length;
        const agents = aiBridge.models.filter(m => m.provider === key && m.agent).length;
        row.textContent = `${providerNames[key]} · ${images} generadores · ${agents} modelos del agente`;
        summary.appendChild(row);
    }
}

function applyModelHealth(unavailable) {
    aiBridge.unavailable = unavailable;
    aiBridge.models = aiBridge.models.filter(model => !unavailable[model.key]);
    updateModelSelectors();
}

async function refreshAiModels(options = {}) {
    if (aiBridge.refreshing) return;
    aiBridge.refreshing = true;
    const button = aiElement('btnRefreshModels');
    button.disabled = true;
    if (!options.quiet) aiFeedback('providerStatus', 'Consultando modelos disponibles…');
    try {
        const data = await aiRequest('models', { refresh: true }, { timeout: 60000 });
        aiBridge.models = data.models || [];
        aiBridge.lastRefresh = Date.now();
        updateModelSelectors();
        const errors = Object.entries(data.errors || {}).map(([provider, error]) => `${providerNames[provider]}: ${error}`);
        aiFeedback('providerStatus', errors.length ? errors.join('\n') : `Catálogo actualizado. ${aiBridge.models.filter(m => m.image).length} generadores detectados.`, !!errors.length);
    } catch (error) { aiFeedback('providerStatus', error.message, true); }
    finally { button.disabled = false; aiBridge.refreshing = false; }
}

async function addGeneratedLayer(src, name = 'Icono generado') {
    const image = await decodeImage(src);
    if (!currentImage) { startImage(image, name); return; }
    saveToHistory();
    createLayerFromImage(image, name);
    activeLayerIndex = layers.length - 1;
    renderLayers();
    await composeLayers();
    saveToHistory();
    updateWorkspace();
}

function showGeneratedImage(src, model, name) {
    const card = document.createElement('article');
    card.className = 'generated-card';
    const image = document.createElement('img');
    image.src = src; image.alt = name;
    const caption = document.createElement('p');
    caption.textContent = `${providerNames[model.provider]} · ${model.name}`;
    card.append(image, caption);
    for (const [label, action] of [
        ['Usar como icono', async () => { startImage(await decodeImage(src), name); setAppStatus('Icono generado listo para editar.'); }],
        ['Añadir como capa', async () => { await addGeneratedLayer(src, name); setAppStatus('Icono añadido como capa.'); }],
        ['Descargar imagen', async () => { const response = await fetch(src); downloadBlob(await response.blob(), safeFilename(name) + '.png'); }]
    ]) {
        const button = document.createElement('button');
        button.type = 'button'; button.textContent = label;
        button.addEventListener('click', async () => {
            button.disabled = true;
            try { await action(); } catch (error) { aiFeedback('generationStatus', error.message, true); }
            finally { button.disabled = false; }
        });
        card.appendChild(button);
    }
    aiElement('generatedGallery').prepend(card);
    while (aiElement('generatedGallery').children.length > 16) aiElement('generatedGallery').lastElementChild.remove();
}

aiElement('providerForm').addEventListener('submit', async event => {
    event.preventDefault();
    const button = aiElement('btnConnectProviders');
    button.disabled = true;
    try {
        const keys = {};
        document.querySelectorAll('[data-provider]').forEach(input => { if (input.value.trim()) keys[input.dataset.provider] = input.value.trim(); });
        const data = await aiRequest('config', { keys, baseURL: aiElement('customBaseURL').value.trim() });
        aiBridge.configured = data.configured;
        aiBridge.cooldowns.clear();
        aiBridge.failures.clear();
        document.querySelectorAll('[data-provider]').forEach(input => { input.value = ''; input.placeholder = aiBridge.configured.includes(input.dataset.provider) ? 'Clave cargada · escribe otra para reemplazar' : 'API key'; });
        for (const key of Object.keys(_geminiCache)) delete _geminiCache[key];
        await refreshAiModels();
    } catch (error) { aiFeedback('providerStatus', error.message, true); }
    finally { button.disabled = false; }
});

aiElement('btnForgetKeys').addEventListener('click', async () => {
    try {
        await aiRequest('config', { forget: true, baseURL: '' });
        aiBridge.configured = []; aiBridge.models = [];
        aiBridge.cooldowns.clear();
        aiBridge.failures.clear();
        document.querySelectorAll('[data-provider]').forEach(input => { input.value = ''; input.placeholder = 'API key'; });
        aiElement('customBaseURL').value = '';
        for (const key of Object.keys(_geminiCache)) delete _geminiCache[key];
        updateModelSelectors(); aiFeedback('providerStatus', 'Claves eliminadas de esta sesión.');
    } catch (error) { aiFeedback('providerStatus', error.message, true); }
});

aiElement('btnRefreshModels').addEventListener('click', refreshAiModels);
for (const id of ['generationProvider', 'generationReference', 'agentReference']) aiElement(id).addEventListener('change', updateModelSelectors);
document.querySelectorAll('[data-example]').forEach(button => button.addEventListener('click', () => { aiElement('createPrompt').value = button.dataset.example; aiElement('createPrompt').focus(); }));
aiElement('btnCancelGeneration').addEventListener('click', () => aiBridge.generationController?.abort());
aiElement('btnCreateImage').addEventListener('click', async () => {
    if (typeof agentSession !== 'undefined' && agentSession.busy) { aiFeedback('generationStatus', 'Espera a que termine el agente.', true); return; }
    const prompt = aiElement('createPrompt').value.trim();
    if (!prompt) { aiFeedback('generationStatus', 'Describe el icono que quieres crear.', true); aiElement('createPrompt').focus(); return; }
    if (aiElement('generationReference').checked && !currentImage) { aiFeedback('generationStatus', 'Carga un icono para usarlo como referencia.', true); return; }
    const controller = new AbortController(); aiBridge.generationController = controller;
    aiElement('btnCreateImage').disabled = true; aiElement('btnCancelGeneration').disabled = false;
    const count = Math.min(4, Number(aiElement('generationCount').value));
    const request = { prompt: prompt + (aiElement('generationStyle').value ? `\nEstilo: ${aiElement('generationStyle').value}.` : ''),
        provider: aiElement('generationProvider').value, model: aiElement('generationModel').value,
        reference: aiElement('generationReference').checked ? iconReference() : null };
    try {
        for (let index = 0; index < count; index++) {
            if (controller.signal.aborted) throw new Error('Solicitud cancelada.');
            aiFeedback('generationStatus', `Generando variante ${index + 1} de ${count}…`);
            const data = await aiRequest('generate', request, { signal: controller.signal });
            if (controller.signal.aborted) throw new Error('Solicitud cancelada.');
            for (const src of data.images) showGeneratedImage(src, data.model, `Icono IA ${index + 1}`);
            aiFeedback('generationStatus', `Variante ${index + 1} lista${data.fallback ? ' · alternativa automática utilizada' : ''} · ${providerNames[data.model.provider]} · ${data.model.name}`);
        }
    } catch (error) { aiFeedback('generationStatus', error.message, true); }
    finally { aiBridge.generationController = null; aiElement('btnCreateImage').disabled = false; aiElement('btnCancelGeneration').disabled = true; }
});

async function initializeAiBridge() {
    if (location.protocol === 'file:') {
        aiFeedback('providerStatus', 'Abre INICIAR.BAT para conectar los generadores y el agente.');
        return;
    }
    try {
        const response = await fetch('/api/ai/health');
        const data = await response.json();
        if (data.app !== 'alioth-icon-ai') return;
        aiBridge.available = true; aiBridge.configured = data.configured;
        aiBridge.nativeFallback = data.features?.includes('image-fallback') || false;
        aiBridge.progress = data.features?.includes('generation-progress') || false;
        aiElement('providerConnectionNotice').hidden = aiBridge.nativeFallback;
        aiElement('providerConnectionNotice').textContent = 'Esta sesión usa la conexión anterior. Abre INICIAR.BAT y añade tus API keys en la nueva ventana para activar el catálogo actualizado.';
        aiElement('customBaseURL').value = data.baseURL || '';
        updateModelSelectors();
        if (aiBridge.configured.length) await refreshAiModels();
        else {
            aiFeedback('providerStatus', 'Añade una API key para comenzar.');
            if (new URLSearchParams(location.search).has('setup')) {
                if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => openApiSettings(), { once: true });
                else openApiSettings();
            }
        }
    } catch { aiFeedback('providerStatus', 'Abre INICIAR.BAT para activar la conexión local.'); }
}
initializeAiBridge();
function refreshModelsIfNeeded() {
    if (document.visibilityState !== 'hidden' && aiBridge.available && aiBridge.configured.length && !aiBridge.generationController &&
        Date.now() - aiBridge.lastRefresh > 300000) refreshAiModels({ quiet: true });
}
setInterval(refreshModelsIfNeeded, 60000);
window.addEventListener('focus', refreshModelsIfNeeded);
document.addEventListener('visibilitychange', refreshModelsIfNeeded);

'use strict';

const agentTools = Object.create(null);
const agentSession = { plan: null, controller: null, backup: null, busy: false, executing: false, signature: '', search: [] };
const num = (min, max, value) => ({ type: 'number', min, max, ...(value === undefined ? {} : { default: value }) });
const str = (max = 100, value) => ({ type: 'string', max, ...(value === undefined ? {} : { default: value }) });
const choice = (values, value) => ({ type: 'enum', values, ...(value === undefined ? {} : { default: value }) });
const boolean = value => ({ type: 'boolean', default: value });
const hex = value => ({ type: 'color', default: value });
const required = rule => ({ ...rule, required: true });

function defineAgentTool(name, label, args, run, needsImage = true) {
    agentTools[name] = { label, args, run, needsImage };
}

function validateAgentValue(value, rule, field) {
    if (value === undefined) {
        if (rule.required) throw new Error(`Falta ${field}.`);
        return structuredClone(rule.default);
    }
    if (rule.type === 'number' && (!Number.isFinite(value) || value < rule.min || value > rule.max)) throw new Error(`Valor inválido: ${field}.`);
    if (rule.type === 'string' && (typeof value !== 'string' || value.length > rule.max)) throw new Error(`Texto inválido: ${field}.`);
    if (rule.type === 'enum' && !rule.values.includes(value)) throw new Error(`Opción inválida: ${field}.`);
    if (rule.type === 'boolean' && typeof value !== 'boolean') throw new Error(`Valor inválido: ${field}.`);
    if (rule.type === 'color' && (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value))) throw new Error(`Color inválido: ${field}.`);
    if (rule.type === 'array') {
        if (!Array.isArray(value) || value.length > rule.max || value.some(v => !rule.values.includes(v))) throw new Error(`Lista inválida: ${field}.`);
        return [...new Set(value)];
    }
    return value;
}

function validateAgentPlan(plan) {
    if (!plan || !Array.isArray(plan.actions) || plan.actions.length > 20) throw new Error('El plan no es válido.');
    return { message: String(plan.message || '').slice(0, 1500), actions: plan.actions.map(action => {
        const tool = agentTools[action.tool];
        if (!tool || !action.args || typeof action.args !== 'object' || Array.isArray(action.args)) throw new Error('El plan contiene una acción desconocida.');
        const args = {};
        for (const key of Object.keys(action.args)) if (!Object.hasOwn(tool.args, key)) throw new Error(`Parámetro no permitido: ${key}.`);
        for (const [key, rule] of Object.entries(tool.args)) {
            const value = validateAgentValue(action.args[key], rule, key);
            if (value !== undefined) args[key] = value;
        }
        return { tool: action.tool, args, label: String(action.label || tool.label).slice(0, 200) };
    }) };
}

function agentLayer(index = activeLayerIndex) {
    if (!Number.isInteger(index) || !layers[index]) throw new Error('La capa indicada no existe.');
    return layers[index];
}

function agentCanvas(image = agentLayer().image) {
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas;
}

async function commitAgentCanvas(canvas, label) {
    const image = await decodeImage(canvas.toDataURL('image/png'));
    await updateActiveLayerImage(image, label);
    originalImage = agentLayer().baseImage;
}

async function waitAgentImage(action) {
    const layer = agentLayer(), previous = layer.image;
    currentImage = layer.image;
    action();
    const start = Date.now();
    while (layer.image === previous) {
        if (Date.now() - start > 5000) throw new Error('El efecto no pudo aplicarse.');
        await new Promise(resolve => setTimeout(resolve, 20));
    }
    await layerComposition;
    originalImage = layer.baseImage || layer.image;
}

defineAgentTool('new_canvas', 'Crear lienzo', { size: num(16, 2048, 512), color: hex('#ffffff'), transparent: boolean(true), name: str(100, 'Nuevo icono') }, async a => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = Math.round(a.size);
    if (!a.transparent) { const ctx = canvas.getContext('2d'); ctx.fillStyle = a.color; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    startImage(await decodeImage(canvas.toDataURL()), a.name);
}, false);

defineAgentTool('generate_image', 'Generar icono con IA', { prompt: required(str(7000)), asLayer: boolean(false), useReference: boolean(false),
    provider: choice(['auto', 'gemini', 'openrouter', 'huggingface', 'nvidia', 'custom']) }, async (a, signal) => {
    if (a.useReference && !currentImage) throw new Error('No hay imagen de referencia.');
    const result = await aiRequest('generate', { prompt: a.prompt, provider: a.provider || aiElement('generationProvider').value,
        model: a.provider ? 'auto' : aiElement('generationModel').value, reference: a.useReference ? iconReference() : null },
        { signal, onProgress: message => aiFeedback('agentStatus', message) });
    if (signal?.aborted) return;
    const src = result.images[0];
    showGeneratedImage(src, result.model, 'Icono IA');
    if (a.asLayer) await addGeneratedLayer(src);
    else startImage(await decodeImage(src), 'Icono IA');
}, false);

defineAgentTool('search_icons', 'Buscar iconos', { query: required(str(150)) }, async (a, signal) => {
    const results = await searchIcons(a.query);
    if (signal?.aborted) return;
    agentSession.search = results; searchResults = results; currentQuery = a.query; displayResults(results);
}, false);

defineAgentTool('use_search_result', 'Usar un resultado de búsqueda', { index: num(0, 999, 0), asLayer: boolean(false) }, async (a, signal) => {
    const result = (agentSession.search.length ? agentSession.search : searchResults)[a.index];
    if (!result) throw new Error('No existe ese resultado de búsqueda.');
    const response = await fetch(result.url, { signal });
    if (!response.ok) throw new Error('No se pudo cargar el icono.');
    const blob = await response.blob();
    validateImageFile({ type: blob.type, size: blob.size, name: result.name + '.' + result.type });
    const src = await readFileDataURL(blob);
    if (signal?.aborted) return;
    if (a.asLayer) await addGeneratedLayer(src, result.name);
    else startImage(await decodeImage(src), result.name);
}, false);

defineAgentTool('select_layer', 'Seleccionar capa', { index: required(num(0, 99)) }, async a => { agentLayer(a.index); activeLayerIndex = a.index; originalImage = agentLayer().baseImage; renderLayers(); });
defineAgentTool('duplicate_layer', 'Duplicar capa', {}, async () => {
    const source = agentLayer();
    const layer = createLayerFromImage(source.image, source.name + ' · copia');
    layer.mask = source.mask ? { ...source.mask } : null;
    layer.baseImage = source.baseImage; layer.effects = structuredClone(source.effects); layer.visible = source.visible; layer.opacity = source.opacity;
    activeLayerIndex = layers.length - 1; renderLayers(); await composeLayers();
});
defineAgentTool('delete_layer', 'Eliminar capa', { index: num(0, 99) }, async a => {
    const index = a.index ?? activeLayerIndex; agentLayer(index);
    if (layers.length === 1) throw new Error('Conserva al menos una capa.');
    layers.splice(index, 1); activeLayerIndex = Math.min(activeLayerIndex, layers.length - 1); renderLayers(); await composeLayers();
});
defineAgentTool('set_layer', 'Cambiar propiedades de capa', { name: str(100), visible: { type: 'boolean' }, opacity: num(0, 100), position: num(0, 99) }, async a => {
    const layer = agentLayer();
    if (a.name !== undefined) layer.name = a.name;
    if (a.visible !== undefined) layer.visible = a.visible;
    if (a.opacity !== undefined) layer.opacity = layer.effects.opacity = a.opacity;
    if (a.position !== undefined) { if (!Number.isInteger(a.position) || a.position >= layers.length) throw new Error('Posición de capa inválida.'); layers.splice(activeLayerIndex, 1); layers.splice(a.position, 0, layer); activeLayerIndex = a.position; }
    renderLayers(); await composeLayers();
});
defineAgentTool('add_color_layer', 'Añadir capa de color', { color: hex('#8895ff'), name: str(100, 'Fondo'), behind: boolean(true) }, async a => {
    const canvas = agentCanvas(layers[0].image), ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.fillStyle = a.color; ctx.fillRect(0, 0, canvas.width, canvas.height);
    const layer = createLayerFromImage(await decodeImage(canvas.toDataURL()), a.name);
    if (a.behind) { layers.pop(); layers.unshift(layer); activeLayerIndex++; } else activeLayerIndex = layers.length - 1;
    renderLayers(); await composeLayers();
});
defineAgentTool('merge_layers', 'Aplanar capas visibles', {}, async () => {
    await composeLayers(); const image = currentImage;
    layers = []; layerIdCounter = 0; createLayerFromImage(image, 'Composición'); activeLayerIndex = 0; originalImage = image; renderLayers();
});

defineAgentTool('adjust', 'Ajustar colores y opacidad', { brightness: num(-100, 100, 0), contrast: num(-100, 100, 0), saturation: num(-100, 100, 0),
    opacity: num(0, 100, 100), grayscale: boolean(false), sepia: boolean(false), invert: boolean(false) }, async a => {
    const canvas = agentCanvas(), ctx = canvas.getContext('2d'), pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const d = pixels.data, factor = 259 * (a.contrast + 255) / (255 * (259 - a.contrast));
    for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        let r = factor * (d[i] + a.brightness * 2.55 - 128) + 128, g = factor * (d[i + 1] + a.brightness * 2.55 - 128) + 128, b = factor * (d[i + 2] + a.brightness * 2.55 - 128) + 128;
        const gray = .2989 * r + .587 * g + .114 * b, saturation = 1 + a.saturation / 100;
        r = gray + (r - gray) * saturation; g = gray + (g - gray) * saturation; b = gray + (b - gray) * saturation;
        if (a.grayscale) r = g = b = gray;
        if (a.sepia) [r, g, b] = [.393 * r + .769 * g + .189 * b, .349 * r + .686 * g + .168 * b, .272 * r + .534 * g + .131 * b];
        if (a.invert) [r, g, b] = [255 - r, 255 - g, 255 - b];
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] *= a.opacity / 100;
    }
    ctx.putImageData(pixels, 0, 0); await commitAgentCanvas(canvas, 'Ajuste');
});

defineAgentTool('transform', 'Rotar y reflejar', { degrees: choice([0, 90, 180, 270, -90], 0), flipH: boolean(false), flipV: boolean(false) }, async a => {
    const layer = agentLayer();
    await transformLayer(layer, a.degrees, a.flipH, a.flipV);
    originalImage = layer.baseImage; renderLayers(); await composeLayers();
});
defineAgentTool('resize', 'Cambiar resolución', { width: required(num(16, 2048)), height: required(num(16, 2048)), allLayers: boolean(true) }, async a => {
    const selected = a.allLayers ? layers : [agentLayer()];
    for (const layer of selected) { const canvas = document.createElement('canvas'); canvas.width = Math.round(a.width); canvas.height = Math.round(a.height); const ctx = canvas.getContext('2d'); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(layer.image, 0, 0, canvas.width, canvas.height); layer.image = layer.baseImage = await decodeImage(canvas.toDataURL()); }
    renderLayers(); await composeLayers(); originalImage = agentLayer().baseImage;
});
defineAgentTool('position_layer', 'Escalar y posicionar capa', { x: num(-1, 1, 0), y: num(-1, 1, 0), scale: num(.05, 3, 1) }, async a => {
    const image = agentLayer().image, canvas = agentCanvas(layers[0].image), ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, canvas.width * ((1 - a.scale) / 2 + a.x), canvas.height * ((1 - a.scale) / 2 + a.y), canvas.width * a.scale, canvas.height * a.scale);
    const layer = agentLayer();
    if (layer.mask) {
        const alpha = document.createElement('canvas'), factor = Math.min(1, 800 / canvas.width, 550 / canvas.height);
        alpha.width = Math.max(1, Math.round(canvas.width * factor)); alpha.height = Math.max(1, Math.round(canvas.height * factor));
        alpha.getContext('2d').drawImage(layer.mask.alpha, alpha.width * ((1 - a.scale) / 2 + a.x), alpha.height * ((1 - a.scale) / 2 + a.y), alpha.width * a.scale, alpha.height * a.scale);
        layer.mask = { ...layer.mask, alpha: await decodeImage(alpha.toDataURL()) };
    }
    await commitAgentCanvas(canvas, 'Posición');
});
const rectangleArgs = { x: num(0, 1, 0), y: num(0, 1, 0), width: num(.001, 1, 1), height: num(.001, 1, 1) };
defineAgentTool('crop', 'Recortar todas las capas', rectangleArgs, async a => {
    if (a.x + a.width > 1.001 || a.y + a.height > 1.001) throw new Error('El recorte queda fuera de la imagen.');
    const next = await Promise.all(layers.map(async layer => ({ layer,
        image: await decodeImage(cropCanvasRegion(layer.image, a).toDataURL()),
        base: await decodeImage(cropCanvasRegion(layer.baseImage || layer.image, a).toDataURL()),
        alpha: layer.mask ? await decodeImage(cropCanvasRegion(layer.mask.alpha, a).toDataURL()) : null })));
    for (const item of next) { item.layer.image = item.image; item.layer.baseImage = item.base; if (item.alpha) item.layer.mask = { ...item.layer.mask, alpha: item.alpha }; }
    renderLayers(); await composeLayers(); originalImage = agentLayer().baseImage;
});

defineAgentTool('add_text', 'Añadir texto como capa', { text: required(str(1000)), color: hex('#ffffff'), size: num(4, 1000, 96),
    x: num(0, 1, .5), y: num(0, 1, .5), font: choice(['Arial', 'Georgia', 'Verdana', 'Courier New', 'Segoe UI'], 'Arial'), bold: boolean(true), italic: boolean(false), opacity: num(0, 100, 100), strokeWidth: num(0, 50, 0), strokeColor: hex('#000000') }, async a => {
    const canvas = agentCanvas(layers[0].image), ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `${a.italic ? 'italic ' : ''}${a.bold ? 'bold ' : ''}${a.size}px ${a.font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = a.opacity / 100; ctx.fillStyle = a.color; ctx.strokeStyle = a.strokeColor; ctx.lineWidth = a.strokeWidth;
    const lines = a.text.split('\n');
    lines.forEach((line, i) => { const x = canvas.width * a.x, y = canvas.height * a.y + (i - (lines.length - 1) / 2) * a.size * 1.2; if (a.strokeWidth) ctx.strokeText(line, x, y); ctx.fillText(line, x, y); });
    createLayerFromImage(await decodeImage(canvas.toDataURL()), 'Texto · ' + a.text.slice(0, 40)); activeLayerIndex = layers.length - 1; renderLayers(); await composeLayers();
});

defineAgentTool('remove_background', 'Eliminar fondo contiguo', { tolerance: num(0, 255, 35), sampleX: num(0, 1, 0), sampleY: num(0, 1, 0), allMatching: boolean(false) }, async a => {
    const canvas = agentCanvas(), ctx = canvas.getContext('2d'), pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), d = pixels.data;
    const count = canvas.width * canvas.height;
    if (count > 4000000) throw new Error('Reduce la imagen a menos de 4 millones de píxeles antes de eliminar el fondo.');
    const sample = (Math.min(canvas.height - 1, Math.round(a.sampleY * canvas.height)) * canvas.width + Math.min(canvas.width - 1, Math.round(a.sampleX * canvas.width))) * 4;
    const color = [d[sample], d[sample + 1], d[sample + 2]];
    const matches = index => Math.max(Math.abs(d[index * 4] - color[0]), Math.abs(d[index * 4 + 1] - color[1]), Math.abs(d[index * 4 + 2] - color[2])) <= a.tolerance;
    if (a.allMatching) { for (let i = 0; i < count; i++) if (matches(i)) d[i * 4 + 3] = 0; }
    else {
        const seen = new Uint8Array(count), queue = new Uint32Array(count); let head = 0, tail = 0;
        const visit = index => { if (index >= 0 && index < count && !seen[index]) { seen[index] = 1; if (matches(index)) queue[tail++] = index; } };
        for (let x = 0; x < canvas.width; x++) { visit(x); visit(count - canvas.width + x); }
        for (let y = 0; y < canvas.height; y++) { visit(y * canvas.width); visit((y + 1) * canvas.width - 1); }
        while (head < tail) { const i = queue[head++]; d[i * 4 + 3] = 0; if (i % canvas.width) visit(i - 1); if (i % canvas.width < canvas.width - 1) visit(i + 1); visit(i - canvas.width); visit(i + canvas.width); }
    }
    for (let i = 0; i < d.length; i += 4) { d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = d[i + 3] ? 255 : 0; }
    ctx.putImageData(pixels, 0, 0);
    agentLayer().mask = { alpha: await decodeImage(canvas.toDataURL()), feather: 0.5, choke: 0 };
    renderLayers(); await composeLayers();
});

defineAgentTool('area_effect', 'Editar una región', { ...rectangleArgs, shape: choice(['rectangle', 'ellipse'], 'rectangle'),
    effect: required(choice(['erase', 'grayscale', 'invert', 'sepia', 'brightness', 'opacity'])), value: num(-100, 100, 25) }, async a => {
    const canvas = agentCanvas(), ctx = canvas.getContext('2d'), pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), d = pixels.data;
    const x0 = a.x * canvas.width, y0 = a.y * canvas.height, w = a.width * canvas.width, h = a.height * canvas.height;
    for (let y = Math.floor(y0); y < Math.min(canvas.height, y0 + h); y++) for (let x = Math.floor(x0); x < Math.min(canvas.width, x0 + w); x++) {
        if (a.shape === 'ellipse' && ((x - x0 - w / 2) / (w / 2)) ** 2 + ((y - y0 - h / 2) / (h / 2)) ** 2 > 1) continue;
        const i = (y * canvas.width + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
        if (a.effect === 'erase') d[i + 3] = 0;
        if (a.effect === 'opacity') d[i + 3] *= Math.max(0, a.value) / 100;
        if (a.effect === 'grayscale') d[i] = d[i + 1] = d[i + 2] = .299 * r + .587 * g + .114 * b;
        if (a.effect === 'invert') { d[i] = 255 - r; d[i + 1] = 255 - g; d[i + 2] = 255 - b; }
        if (a.effect === 'sepia') { d[i] = .393 * r + .769 * g + .189 * b; d[i + 1] = .349 * r + .686 * g + .168 * b; d[i + 2] = .272 * r + .534 * g + .131 * b; }
        if (a.effect === 'brightness') { d[i] += a.value * 2.55; d[i + 1] += a.value * 2.55; d[i + 2] += a.value * 2.55; }
    }
    ctx.putImageData(pixels, 0, 0); await commitAgentCanvas(canvas, 'Región');
});

const agentEffects = { extrude: apply3DExtrude, isometric: apply3DIsometric, shadow3d: apply3DShadow, radial: applyGradientRadial,
    glass: applyGlassEffect, neon: applyNeonEffect, glitch: applyGlitchEffect, pixelate: applyPixelateEffect, chrome: applyChromeEffect, outline: applyOutlineEffect };
defineAgentTool('apply_effect', 'Aplicar efecto', { effect: required(choice([...Object.keys(agentEffects), 'circle', 'hexagon', 'shield', 'roundSquare', 'ios', 'android', 'wintile', 'bigsur', 'folder', 'dock', 'sonoma', 'gradient'])),
    color1: hex('#667eea'), color2: hex('#764ba2'), radius: num(0, 50, 15), padding: num(0, 30, 10) }, async a => {
    if (a.effect === 'gradient') {
        const canvas = agentCanvas(), ctx = canvas.getContext('2d'), gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, a.color1); gradient.addColorStop(1, a.color2); ctx.fillStyle = gradient; ctx.globalCompositeOperation = 'source-in'; ctx.fillRect(0, 0, canvas.width, canvas.height); await commitAgentCanvas(canvas, 'Degradado'); return;
    }
    await waitAgentImage(() => {
        if (agentEffects[a.effect]) agentEffects[a.effect]();
        else if (['circle', 'hexagon', 'shield'].includes(a.effect)) applyIconShape(a.effect);
        else if (a.effect === 'dock' || a.effect === 'sonoma') aiElement(a.effect === 'dock' ? 'macDock' : 'macSonoma').click();
        else {
            openEffectPanel(aiElement('btnAgentExecute'), a.effect, false);
            for (const [id, value] of Object.entries({ eopRoundRadius: a.radius, eopIosPad: a.padding, eopAndPad: a.padding,
                eopAndBg: a.color1, eopWinBg: a.color1, eopWinPad: Math.max(5, a.padding), eopWinRadius: Math.min(20, a.radius),
                eopBsColor1: a.color1, eopBsColor2: a.color2, eopBsPad: Math.max(5, a.padding), eopFolderColor: a.color1 })) {
                if (aiElement(id)) aiElement(id).value = value;
            }
            applyEffectFromPanel();
        }
    });
});

defineAgentTool('set_export', 'Preparar exportación y encuadre', { profile: choice(['windows', 'web', 'hd', 'custom']), name: str(90),
    sizes: { type: 'array', values: sizes, max: 13 }, ico: { type: 'boolean' }, png: { type: 'boolean' }, webp: { type: 'boolean' }, zip: { type: 'boolean' },
    transparent: { type: 'boolean' }, background: hex(), padding: num(0, 50), roundCorners: num(0, 50) }, async a => {
    if (a.profile && a.profile !== 'custom') applyExportProfile(a.profile);
    if (a.sizes) { if (!a.sizes.length) throw new Error('Selecciona al menos un tamaño.'); selectedSizes = a.sizes; }
    if (a.name !== undefined) aiElement('exportName').value = safeFilename(a.name);
    for (const [field, id] of Object.entries({ ico: 'exportICO', png: 'exportPNG', webp: 'exportWebP', zip: 'exportZIP' })) if (a[field] !== undefined) aiElement(id).checked = a[field];
    if (a.transparent !== undefined) imageEdits.transparentBg = transparentBg.checked = a.transparent;
    if (a.background) aiElement('exportBackground').value = a.background;
    if (a.padding !== undefined) imageEdits.padding = a.padding;
    if (a.roundCorners !== undefined) imageEdits.roundCorners = a.roundCorners;
    if (a.sizes || ['ico', 'png', 'webp'].some(k => a[k] !== undefined) || a.profile === 'custom') aiElement('exportProfile').value = 'custom';
    syncEditControls(); syncAllSizeUI(selectedSizes); updateWorkspace();
});
defineAgentTool('border', 'Configurar borde', { enabled: boolean(true), width: num(1, 50, 5), color: hex('#ffffff'), style: choice(['solid', 'dashed', 'dotted'], 'solid') }, async a => { imageEdits.border = a; syncEditControls(); showPreview(); });
defineAgentTool('shadow', 'Configurar sombra', { enabled: boolean(true), x: num(-50, 50, 5), y: num(-50, 50, 5), blur: num(0, 50, 10), color: hex('#000000') }, async a => { imageEdits.shadow = a; syncEditControls(); showPreview(); });
defineAgentTool('download', 'Descargar iconos', {}, async () => { await exportIcons(); });
defineAgentTool('save_project', 'Guardar proyecto editable', {}, async () => saveProject());
defineAgentTool('preview', 'Cambiar vista previa', { background: choice(['white', 'gray', 'black', 'checker'], 'checker'), zoom: num(.5, 3, 1), actualSize: boolean(false) }, async a => {
    previewBg = a.background === 'gray' ? '#888' : a.background; updateBgButtons(); updateZoom(a.zoom); previewGrid.classList.toggle('actual-size', a.actualSize); aiElement('btnActualSize').setAttribute('aria-pressed', String(a.actualSize)); aiElement('btnActualSize').textContent = a.actualSize ? 'Ajustar vista' : 'Tamaño real'; showPreview();
});
defineAgentTool('reset_adjustments', 'Restablecer ajustes', {}, async () => { resetEdits(); currentRotation = 0; currentFlipH = currentFlipV = false; syncEditControls(); showPreview(); });

defineAgentTool('mix_layers', 'Combinar capas en un diseño', { layout: choice(['overlay', 'sideBySide', 'grid'], 'grid') }, async a => {
    const visible = layers.filter(l => l.visible);
    if (visible.length < 2) throw new Error('Se necesitan al menos dos capas visibles.');
    const canvas = agentCanvas(layers[0].image), ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const cols = a.layout === 'grid' ? Math.ceil(Math.sqrt(visible.length)) : visible.length;
    const rows = a.layout === 'grid' ? Math.ceil(visible.length / cols) : 1;
    visible.forEach((layer, i) => {
        ctx.globalAlpha = layer.effects.opacity / 100;
        const image = layer.mask ? maskedLayerCanvas(layer) : layer.image;
        if (a.layout === 'overlay') ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        else { const w = canvas.width / cols, h = canvas.height / rows, scale = Math.min(w / image.width, h / image.height); ctx.drawImage(image, i % cols * w + (w - image.width * scale) / 2, Math.floor(i / cols) * h + (h - image.height * scale) / 2, image.width * scale, image.height * scale); }
    });
    const image = await decodeImage(canvas.toDataURL()); layers = []; layerIdCounter = 0; createLayerFromImage(image, 'Mezcla'); activeLayerIndex = 0; originalImage = image; renderLayers(); await composeLayers();
});
defineAgentTool('favorite_result', 'Guardar o quitar favorito', { index: num(0, 999, 0), favorite: boolean(true) }, async a => {
    const result = (agentSession.search.length ? agentSession.search : searchResults)[a.index];
    if (!result) throw new Error('No existe ese resultado.');
    if (favorites.some(f => f.id === result.id) !== a.favorite) toggleFavorite(result);
}, false);
defineAgentTool('use_favorite', 'Usar un icono favorito', { index: num(0, 999, 0), asLayer: boolean(false) }, async (a, signal) => {
    const result = favorites[a.index]; if (!result) throw new Error('No existe ese favorito.');
    const response = await fetch(result.url, { signal }); if (!response.ok) throw new Error('No se pudo cargar el favorito.');
    const blob = await response.blob(); validateImageFile({ type: blob.type, size: blob.size, name: result.name + '.' + result.type }); const src = await readFileDataURL(blob);
    if (signal?.aborted) return;
    if (a.asLayer) await addGeneratedLayer(src, result.name); else startImage(await decodeImage(src), result.name);
}, false);
defineAgentTool('overlay', 'Configurar imagen superpuesta', { layerIndex: num(0, 99), remove: boolean(false), opacity: num(0, 100, 100), scale: num(10, 200, 100) }, async a => {
    if (a.remove) overlayImage = null;
    else { overlayImage = agentLayer(a.layerIndex ?? activeLayerIndex).image; overlaySettings = { opacity: a.opacity, scale: a.scale, x: 0, y: 0 }; }
    removeOverlay.style.display = overlayImage ? 'inline-block' : 'none'; showPreview();
});
defineAgentTool('save_preset', 'Guardar ajustes reutilizables', { name: required(str(100)) }, async a => {
    const presets = readStoredJSON('iconPresets', {});
    Object.defineProperty(presets, a.name, { value: { edits: structuredClone(imageEdits), rotation: currentRotation, flipH: currentFlipH, flipV: currentFlipV }, enumerable: true, configurable: true });
    if (!writeStoredJSON('iconPresets', presets)) throw new Error('No se pudieron guardar los ajustes.'); loadPresetList();
});
defineAgentTool('apply_preset', 'Aplicar ajustes guardados', { name: required(str(150)) }, async a => {
    const option = Array.from(presetList.options).find(option => option.value === a.name || option.textContent === a.name);
    if (!option || !option.value) throw new Error('No existe ese preset.');
    originalImage = agentLayer().baseImage || agentLayer().image;
    await waitAgentImage(() => { presetList.value = option.value; presetList.dispatchEvent(new Event('change')); });
});
defineAgentTool('delete_preset', 'Eliminar ajustes guardados', { name: required(str(100)) }, async a => {
    const presets = readStoredJSON('iconPresets', {}); if (!Object.hasOwn(presets, a.name)) throw new Error('No existe ese preset.');
    delete presets[a.name]; if (!writeStoredJSON('iconPresets', presets)) throw new Error('No se pudo eliminar el preset.'); loadPresetList();
}, false);
defineAgentTool('history', 'Deshacer o rehacer un paso', { action: required(choice(['undo', 'redo'])) }, async a => {
    if (a.action === 'undo') { if (historyIndex <= 0) throw new Error('No hay un paso disponible.'); await undo(); }
    else { if (historyIndex >= imageHistory.length - 1) throw new Error('No hay un paso disponible.'); await redo(); }
});

defineAgentTool('new_project', 'Vaciar el editor', {}, async () => { imageLoadVersion++; compositionVersion++; resetAppState(); updateWorkspace(); }, false);
defineAgentTool('choose_file', 'Abrir archivo seleccionado por el usuario', { type: choice(['image', 'project'], 'image') }, async (a, signal) => {
    const input = document.createElement('input'); input.type = 'file'; input.accept = a.type === 'project' ? '.json,.alioth' : 'image/*,.ico'; input.hidden = true; document.body.appendChild(input);
    await new Promise((resolve, reject) => {
        const cleanup = () => { signal?.removeEventListener('abort', abort); input.remove(); };
        const abort = () => { cleanup(); reject(new Error('Selección de archivo cancelada.')); };
        signal?.addEventListener('abort', abort, { once: true });
        input.addEventListener('cancel', abort, { once: true });
        input.addEventListener('change', async () => {
            try { if (!input.files[0]) throw new Error('No se seleccionó un archivo.'); if (a.type === 'project') await openProject(input.files[0]); else await processImage(input.files[0]); if (aiElement('appStatus').classList.contains('status-error')) throw new Error(aiElement('appStatus').textContent); resolve(); }
            catch (error) { reject(error); } finally { cleanup(); }
        }, { once: true });
        input.click();
    });
}, false);

function agentSignature() {
    return JSON.stringify({ image: currentImage?.src, layers: layers.map(l => [l.id, l.image.src, l.visible, l.name, l.effects, l.mask ? [l.mask.alpha.src, l.mask.feather, l.mask.choke] : null]), activeLayerIndex,
        edits: imageEdits, export: exportOptions(), overlay: overlayImage?.src, overlaySettings, rotation: currentRotation, flipH: currentFlipH, flipV: currentFlipV });
}

function agentState() {
    return { hasImage: !!currentImage, width: currentImage?.width, height: currentImage?.height, activeLayerIndex,
        layers: layers.map((l, index) => ({ index, name: l.name, visible: l.visible, opacity: l.effects.opacity })),
        export: exportOptions(), edits: imageEdits, searchResults: searchResults.slice(0, 20).map((r, index) => ({ index, name: r.name })),
        favorites: favorites.slice(0, 30).map((r, index) => ({ index, name: r.name })), presets: Array.from(presetList.options).filter(o => o.value).map(o => ({ name: o.textContent, value: o.value })),
        providers: aiBridge.configured, generators: Object.fromEntries(aiBridge.configured.map(provider => [provider, aiBridge.models.filter(m => m.provider === provider && m.image).length])) };
}

function renderAgentPlan(plan) {
    const container = aiElement('agentPlan'); container.replaceChildren(); container.hidden = false;
    const message = document.createElement('p'); message.textContent = plan.message; container.appendChild(message);
    const list = document.createElement('ol');
    for (const action of plan.actions) { const item = document.createElement('li'); item.textContent = action.label; const detail = document.createElement('small'); detail.textContent = `${agentTools[action.tool].label}: ${JSON.stringify(action.args)}`; item.appendChild(detail); list.appendChild(item); }
    container.appendChild(list);
}

function setAgentBusy(busy) {
    agentSession.busy = busy; aiElement('btnAgentPlan').disabled = busy; aiElement('btnAgentCancel').disabled = !busy;
    aiElement('btnAgentExecute').disabled = busy || !agentSession.plan?.actions.length;
    aiElement('btnAgentUndo').disabled = busy || !agentSession.backup;
}

async function executeAgentPlan() {
    if (agentSession.busy || !agentSession.plan) return;
    if (agentSession.signature !== agentSignature()) { aiFeedback('agentStatus', 'El proyecto cambió. Prepara un nuevo plan.', true); aiElement('btnAgentExecute').disabled = true; return; }
    const plan = validateAgentPlan(agentSession.plan);
    agentSession.backup = currentImage ? { project: serializeProject() } : { empty: true };
    agentSession.backup.favorites = structuredClone(favorites);
    agentSession.backup.presets = readStoredJSON('iconPresets', {});
    const controller = new AbortController(); agentSession.controller = controller; setAgentBusy(true);
    agentSession.executing = true;
    const workspace = [aiElement('previewArea'), document.querySelector('.header'), aiElement('leftSidebar'), aiElement('layersPanel'), aiElement('createTab'), aiElement('searchTab'), aiElement('mixerTab'), aiElement('favoritesTab'), aiElement('providersTab')].filter(Boolean);
    const blocked = workspace.map(element => [element, element.inert]); workspace.forEach(element => { element.inert = true; });
    try {
        for (let index = 0; index < plan.actions.length; index++) {
            if (controller.signal.aborted) break;
            const action = plan.actions[index], tool = agentTools[action.tool];
            if (tool.needsImage && !currentImage) throw new Error('Carga o crea un icono antes de editar.');
            const row = aiElement('agentPlan').querySelectorAll('li')[index]; row?.classList.add('running');
            aiFeedback('agentStatus', `${index + 1}/${plan.actions.length} · ${action.label}`);
            await tool.run(action.args, controller.signal);
            row?.classList.remove('running'); row?.classList.add('done');
            if (currentImage && action.tool !== 'history') saveToHistory();
        }
        aiFeedback('agentStatus', controller.signal.aborted ? 'Lote detenido. Puedes deshacer los cambios aplicados.' : 'Plan ejecutado. Puedes deshacer el lote.');
    } catch (error) { aiFeedback('agentStatus', `${error.message}\nLos pasos restantes se detuvieron. Puedes deshacer el lote.`, true); }
    finally { blocked.forEach(([element, inert]) => { element.inert = inert; }); agentSession.executing = false; agentSession.controller = null; agentSession.plan = null; setAgentBusy(false); updateWorkspace(); }
}

aiElement('btnAgentPlan').addEventListener('click', async () => {
    const prompt = aiElement('agentPrompt').value.trim();
    if (!prompt) { aiFeedback('agentStatus', 'Describe qué quieres hacer.', true); aiElement('agentPrompt').focus(); return; }
    if (aiBridge.generationController) { aiFeedback('agentStatus', 'Espera a que termine la generación actual.', true); return; }
    const controller = new AbortController(); agentSession.controller = controller; agentSession.plan = null; agentSession.signature = agentSignature(); setAgentBusy(true);
    aiElement('agentPlan').hidden = true; aiFeedback('agentStatus', 'Preparando un plan…');
    try {
        const tools = Object.fromEntries(Object.entries(agentTools).map(([name, tool]) => [name, { description: tool.label, args: tool.args, needsImage: tool.needsImage }]));
        const data = await aiRequest('plan', { prompt, model: aiElement('agentModel').value, tools, state: agentState(),
            reference: aiElement('agentReference').checked ? iconReference() : null }, { signal: controller.signal });
        if (controller.signal.aborted) return;
        agentSession.plan = validateAgentPlan(data.plan); renderAgentPlan(agentSession.plan);
        aiFeedback('agentStatus', `${providerNames[data.model.provider]} · ${data.model.name}\nRevisa los pasos y sus parámetros antes de ejecutarlos.`);
    } catch (error) { aiFeedback('agentStatus', error.message, true); }
    finally { agentSession.controller = null; setAgentBusy(false); }
});
aiElement('btnAgentExecute').addEventListener('click', executeAgentPlan);
aiElement('btnAgentCancel').addEventListener('click', () => agentSession.controller?.abort());
aiElement('btnAgentUndo').addEventListener('click', async () => {
    if (!agentSession.backup || agentSession.busy) return;
    setAgentBusy(true);
    try {
        if (agentSession.backup.empty) { imageLoadVersion++; compositionVersion++; resetAppState(); updateWorkspace(); }
        else { const text = JSON.stringify(agentSession.backup.project); await openProject({ size: new Blob([text]).size, text: async () => text }); }
        favorites = agentSession.backup.favorites; writeStoredJSON('iconFavorites', favorites); renderFavorites();
        writeStoredJSON('iconPresets', agentSession.backup.presets); loadPresetList();
        agentSession.backup = null; agentSession.plan = null; aiFeedback('agentStatus', 'Proyecto restaurado al estado anterior al lote.');
    } finally { setAgentBusy(false); }
});

for (const type of ['keydown', 'paste', 'drop', 'dragover']) document.addEventListener(type, event => {
    if (!agentSession.executing) return;
    const editingField = event.target.closest?.('input, textarea, [contenteditable="true"]');
    if (type === 'keydown' && editingField?.closest('#agentTab') && !(event.ctrlKey || event.metaKey)) return;
    if (type === 'keydown' && !event.ctrlKey && !event.metaKey && ['Tab', 'Enter', ' '].includes(event.key) && event.target.closest?.('#agentTab')) return;
    if (type === 'keydown' && event.key === 'Escape') agentSession.controller?.abort();
    event.preventDefault(); event.stopImmediatePropagation();
}, true);

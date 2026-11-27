'use strict';

const maskCache = new WeakMap();
function maskCanvas(mask) {
    const key = `${mask.alpha.src || ''}:${mask.feather}:${mask.choke}`;
    const cached = maskCache.get(mask);
    if (cached?.key === key) return cached.canvas;
    const canvas = document.createElement('canvas');
    canvas.width = mask.alpha.width; canvas.height = mask.alpha.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(mask.alpha, 0, 0);
    const radius = Math.round(mask.choke || 0);
    if (radius) {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), d = pixels.data;
        for (const horizontal of [true, false]) {
            const original = new Uint8ClampedArray(d);
            for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
                let alpha = 255;
                for (let offset = -radius; offset <= radius; offset++) {
                    const px = Math.max(0, Math.min(canvas.width - 1, x + (horizontal ? offset : 0)));
                    const py = Math.max(0, Math.min(canvas.height - 1, y + (horizontal ? 0 : offset)));
                    alpha = Math.min(alpha, original[(py * canvas.width + px) * 4 + 3]);
                }
                d[(y * canvas.width + x) * 4 + 3] = alpha;
            }
        }
        ctx.putImageData(pixels, 0, 0);
    }
    if (mask.feather > 0) {
        const blurred = document.createElement('canvas'); blurred.width = canvas.width; blurred.height = canvas.height;
        const b = blurred.getContext('2d'); b.filter = `blur(${mask.feather}px)`; b.drawImage(canvas, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height); ctx.drawImage(blurred, 0, 0);
    }
    maskCache.set(mask, { key, canvas }); return canvas;
}

function maskedLayerCanvas(layer) {
    const canvas = document.createElement('canvas'); canvas.width = layer.image.width; canvas.height = layer.image.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(layer.image, 0, 0);
    if (layer.mask) { ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(maskCanvas(layer.mask), 0, 0, canvas.width, canvas.height); }
    return canvas;
}

function layerPreviewURL(layer) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d'), scale = Math.min(64 / layer.image.width, 64 / layer.image.height);
    const w = layer.image.width * scale, h = layer.image.height * scale, x = (64 - w) / 2, y = (64 - h) / 2;
    ctx.drawImage(layer.image, x, y, w, h);
    if (layer.mask) { ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(maskCanvas(layer.mask), x, y, w, h); }
    return canvas.toDataURL();
}

async function transformBitmap(image, degrees, flipHorizontal, flipVertical) {
    const canvas = document.createElement('canvas'), quarter = Math.abs(degrees) % 180 === 90;
    canvas.width = quarter ? image.height : image.width; canvas.height = quarter ? image.width : image.height;
    const ctx = canvas.getContext('2d'); ctx.translate(canvas.width / 2, canvas.height / 2); ctx.rotate(degrees * Math.PI / 180);
    ctx.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1); ctx.drawImage(image, -image.width / 2, -image.height / 2);
    return decodeImage(canvas.toDataURL());
}

async function transformLayer(layer, degrees, flipHorizontal, flipVertical) {
    const [image, base, alpha] = await Promise.all([
        transformBitmap(layer.image, degrees, flipHorizontal, flipVertical),
        transformBitmap(layer.baseImage || layer.image, degrees, flipHorizontal, flipVertical),
        layer.mask ? transformBitmap(layer.mask.alpha, degrees, flipHorizontal, flipVertical) : null
    ]);
    layer.image = image; layer.baseImage = base;
    if (alpha) layer.mask = { ...layer.mask, alpha };
}

function detectUniformMask(pixels, toleranceValue = 30) {
    const { width: w, height: h, data } = pixels, count = w * h, colors = new Map(), edges = [];
    for (let x = 0; x < w; x++) edges.push(x, (h - 1) * w + x);
    for (let y = 1; y < h - 1; y++) edges.push(y * w, y * w + w - 1);
    for (const p of edges) {
        if (data[p * 4 + 3] < 16) continue;
        const key = [0, 1, 2].map(c => data[p * 4 + c] >> 4).join(',');
        const entry = colors.get(key) || { count: 0, pixel: p }; entry.count++; colors.set(key, entry);
    }
    const sample = [...colors.values()].sort((a, b) => b.count - a.count)[0]?.pixel;
    const seen = new Uint8Array(count), queue = new Uint32Array(count), threshold = toleranceValue * 2.55;
    let head = 0, tail = 0;
    const visit = p => {
        if (p < 0 || p >= count || seen[p]) return;
        seen[p] = 1;
        if (data[p * 4 + 3] < 16 || (sample !== undefined && [0, 1, 2].every(c => Math.abs(data[p * 4 + c] - data[sample * 4 + c]) <= threshold))) queue[tail++] = p;
    };
    edges.forEach(visit);
    while (head < tail) { const p = queue[head++]; if (p % w) visit(p - 1); if (p % w < w - 1) visit(p + 1); visit(p - w); visit(p + w); }
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    const alpha = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < tail; i++) alpha.data[queue[i] * 4 + 3] = 0;
    ctx.putImageData(alpha, 0, 0); return canvas;
}

function editorMaskCanvas() {
    const canvas = document.createElement('canvas'); canvas.width = editCanvas.width; canvas.height = editCanvas.height;
    const pixels = removalImageData();
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] ? 255 : 0;
    canvas.getContext('2d').putImageData(pixels, 0, 0); return canvas;
}

function loadEditorMask(alpha) {
    const canvas = document.createElement('canvas'); canvas.width = editCanvas.width; canvas.height = editCanvas.height;
    const ctx = canvas.getContext('2d'); ctx.drawImage(alpha, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    magicMarks = new Set(); removeMarks = []; keepMarks = [];
    for (let p = 0; p < canvas.width * canvas.height; p++) if (data[p * 4 + 3] < 128) {
        magicMarks.add(p); removeMarks.push({ x: p % canvas.width, y: Math.floor(p / canvas.width), size: 1, _magic: true });
    }
    renderRemovalPreview();
}

function contentBounds(image, threshold = 12) {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 800 / image.width, 800 / image.height);
    canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let left = canvas.width, top = canvas.height, right = -1, bottom = -1;
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) if (data[(y * canvas.width + x) * 4 + 3] > threshold) {
        left = Math.min(left, x); top = Math.min(top, y); right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
    return right < 0 ? null : { x: left / canvas.width, y: top / canvas.height, width: (right - left + 1) / canvas.width, height: (bottom - top + 1) / canvas.height };
}

function cropCanvasRegion(image, bounds) {
    const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.width * bounds.width)); canvas.height = Math.max(1, Math.round(image.height * bounds.height));
    canvas.getContext('2d').drawImage(image, -Math.round(image.width * bounds.x), -Math.round(image.height * bounds.y)); return canvas;
}

function syncCropFields() {
    if (!currentImage || !document.getElementById('cropWidth')) return;
    const r = _getCropRect(), sx = currentImage.width / cropCanvas.width, sy = currentImage.height / cropCanvas.height;
    for (const [id, value, maximum] of [['cropX', r.x * sx, currentImage.width - 1], ['cropY', r.y * sy, currentImage.height - 1], ['cropWidth', r.w * sx, currentImage.width], ['cropHeight', r.h * sy, currentImage.height]]) {
        const field = document.getElementById(id); field.max = maximum; field.value = Math.max(Number(field.min), Math.round(value));
    }
}
const cropFields = document.createElement('div'); cropFields.className = 'crop-fields';
for (const [id, text, min] of [['cropX', 'X', 0], ['cropY', 'Y', 0], ['cropWidth', 'Ancho', 1], ['cropHeight', 'Alto', 1]]) {
    const label = document.createElement('label'); label.textContent = text + ' ';
    const input = document.createElement('input'); input.type = 'number'; input.id = id; input.min = min; input.step = '1'; input.setAttribute('aria-label', `${text} del recorte en píxeles`); label.append(input, ' px'); cropFields.append(label);
    input.addEventListener('change', () => {
        const sx = cropCanvas.width / currentImage.width, sy = cropCanvas.height / currentImage.height, r = _getCropRect();
        const value = Math.min(Number(input.max), Math.max(min, Math.round(input.valueAsNumber || min)));
        if (id === 'cropX') r.x = value * sx;
        if (id === 'cropY') r.y = value * sy;
        if (id === 'cropWidth') { r.w = value * sx; if (cropState.ratio) r.h = r.w / cropState.ratio; }
        if (id === 'cropHeight') { r.h = value * sy; if (cropState.ratio) r.w = r.h * cropState.ratio; }
        _setCropRect(r.x, r.y, r.w, r.h);
    });
}
document.querySelector('#cropModal .editor-tools').after(cropFields);
document.getElementById('cropCenter').addEventListener('click', () => { const r = _getCropRect(); _setCropRect((cropCanvas.width - r.w) / 2, (cropCanvas.height - r.h) / 2, r.w, r.h); });
document.getElementById('cropContent').addEventListener('click', () => {
    const bounds = contentBounds(currentImage);
    if (!bounds) return setAppStatus('La imagen no tiene contenido visible para recortar.', true);
    cropState.ratio = null;
    for (const button of [cropFree, cropSquare, crop16_9, crop4_3]) { button.classList.toggle('active', button === cropFree); button.setAttribute('aria-pressed', String(button === cropFree)); }
    _setCropRect(bounds.x * cropCanvas.width, bounds.y * cropCanvas.height, bounds.width * cropCanvas.width, bounds.height * cropCanvas.height);
});
cropOverlay.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const r = _getCropRect(), step = event.shiftKey ? 10 : 1;
    r.x += (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0) * cropCanvas.width / currentImage.width;
    r.y += (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0) * cropCanvas.height / currentImage.height;
    _setCropRect(r.x, r.y, r.w, r.h);
});
for (const id of ['maskFeather', 'maskChoke']) {
    document.getElementById(id).addEventListener('input', renderRemovalPreview);
    document.getElementById(id).addEventListener('change', saveEditorState);
}
document.getElementById('resetLayerMask').addEventListener('click', () => {
    automaticBackgroundPreview = false; removeMarks = []; keepMarks = []; magicMarks = new Set();
    document.getElementById('maskFeather').value = 0; document.getElementById('maskChoke').value = 0;
    renderRemovalPreview(); saveEditorState();
});
document.addEventListener('change', captureHistorySoon);

const batchState = { files: [], running: false, controller: null };
function batchSettings() {
    const edits = document.getElementById('batchApplyEdits').checked ? structuredClone(imageEdits) : structuredClone(DEFAULT_EDITS);
    return { ...exportOptions(), edits, background: document.getElementById('exportBackground').value,
        remove: document.getElementById('batchRemoveBg').checked, center: document.getElementById('batchCenter').checked,
        overlay: document.getElementById('batchApplyEdits').checked ? overlayImage : null, overlaySettings: structuredClone(overlaySettings) };
}
function renderBatchList() {
    const list = document.getElementById('batchList'); list.replaceChildren();
    batchState.files.forEach((file, index) => {
        const row = document.createElement('li'); row.textContent = file.name; row.dataset.index = index;
        const state = document.createElement('span'); state.className = 'batch-file-state'; state.textContent = 'Pendiente'; row.append(state); list.append(row);
    });
    document.getElementById('batchRun').disabled = !batchState.files.length || batchState.running;
    const settings = batchSettings();
    document.getElementById('batchSettings').textContent = `${batchState.files.length} imágenes · ${settings.sizes.join(', ')} px · ${['ico', 'png', 'webp'].filter(f => settings[f]).join(', ').toUpperCase() || 'Selecciona un formato en Exportar'}`;
}
function openBatch(files = []) {
    if (batchState.running) return;
    if (files.length) addBatchFiles(files);
    document.getElementById('batchModal').classList.add('active'); renderBatchList(); document.getElementById('batchAdd').focus();
}
function addBatchFiles(files) {
    if (batchState.running) return;
    const next = [...batchState.files], existing = new Set(next.map(f => `${f.name}:${f.size}:${f.lastModified}`));
    for (const file of files) if (!existing.has(`${file.name}:${file.size}:${file.lastModified}`)) { next.push(file); existing.add(`${file.name}:${file.size}:${file.lastModified}`); }
    if (next.length > 50) { document.getElementById('batchStatus').textContent = 'Puedes procesar hasta 50 imágenes por lote. Añade menos archivos.'; return; }
    batchState.files = next; renderBatchList();
}
function cancelBatch(close = false) {
    batchState.controller?.abort();
    if (close) document.getElementById('batchModal').classList.remove('active');
}
async function prepareBatchImage(image, settings, signal) {
    let canvas = document.createElement('canvas');
    const scale = Math.min(1, 2048 / image.width, 2048 / image.height);
    canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
    let ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (settings.remove) {
        const preview = document.createElement('canvas'), s = Math.min(1, 800 / canvas.width, 550 / canvas.height);
        preview.width = Math.max(1, Math.round(canvas.width * s)); preview.height = Math.max(1, Math.round(canvas.height * s));
        const p = preview.getContext('2d'); p.drawImage(canvas, 0, 0, preview.width, preview.height);
        ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(detectUniformMask(p.getImageData(0, 0, preview.width, preview.height)), 0, 0, canvas.width, canvas.height); ctx.globalCompositeOperation = 'source-over';
    }
    if (settings.center) {
        const bounds = contentBounds(canvas);
        if (!bounds) throw new Error('La imagen quedó vacía. Desactiva quitar fondo y vuelve a intentar.');
        canvas = cropCanvasRegion(canvas, bounds); ctx = canvas.getContext('2d');
    }
    const e = settings.edits;
    if (!e.brightness && !e.contrast && !e.saturation && !e.grayscale && !e.sepia && !e.invert && e.opacity === 100) return canvas;
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), d = pixels.data;
    const factor = 259 * (e.contrast + 255) / (255 * (259 - e.contrast));
    for (let i = 0; i < d.length; i += 4) {
        if (!(i % 1048576)) { if (signal?.aborted) throw new Error('Lote cancelado.'); await new Promise(resolve => setTimeout(resolve, 0)); }
        let r = factor * (d[i] + e.brightness * 2.55 - 128) + 128;
        let g = factor * (d[i + 1] + e.brightness * 2.55 - 128) + 128;
        let b = factor * (d[i + 2] + e.brightness * 2.55 - 128) + 128;
        const gray = .2989 * r + .587 * g + .114 * b, saturation = 1 + e.saturation / 100;
        r = gray + (r - gray) * saturation; g = gray + (g - gray) * saturation; b = gray + (b - gray) * saturation;
        if (e.grayscale) r = g = b = gray;
        if (e.sepia) [r, g, b] = [.393 * r + .769 * g + .189 * b, .349 * r + .686 * g + .168 * b, .272 * r + .534 * g + .131 * b];
        if (e.invert) [r, g, b] = [255 - r, 255 - g, 255 - b];
        d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] *= e.opacity / 100;
    }
    ctx.putImageData(pixels, 0, 0); return canvas;
}
async function runBatch() {
    if (batchState.running || !batchState.files.length) return;
    const settings = batchSettings(), status = document.getElementById('batchStatus');
    if (!settings.sizes.length || !['ico', 'png', 'webp'].some(f => settings[f]) || (settings.ico && !settings.sizes.some(s => s <= 256))) { status.textContent = 'Revisa los formatos y tamaños en Exportar antes de iniciar.'; return; }
    if (batchState.files.reduce((sum, f) => sum + f.size, 0) > 200 * 1024 * 1024) { status.textContent = 'El lote supera 200 MB. Procesa menos imágenes a la vez.'; return; }
    const files = [], controller = new AbortController(), progress = document.getElementById('batchProgress');
    batchState.running = true; batchState.controller = controller;
    for (const id of ['batchRun', 'batchAdd', 'batchClear', 'batchRemoveBg', 'batchCenter', 'batchApplyEdits']) document.getElementById(id).disabled = true;
    document.getElementById('batchCancel').disabled = false; progress.max = batchState.files.length; progress.value = 0;
    let failures = 0, completed = 0, bytes = 0;
    try {
        for (let index = 0; index < batchState.files.length; index++) {
            if (controller.signal.aborted) break;
            const file = batchState.files[index], state = document.querySelector(`#batchList li[data-index="${index}"] .batch-file-state`);
            state.textContent = 'Procesando…'; status.textContent = `Procesando ${index + 1} de ${batchState.files.length}…`;
            try {
                validateImageFile(file); const image = await decodeImage(await readFileDataURL(file));
                const source = await prepareBatchImage(image, settings, controller.signal), name = `${String(index + 1).padStart(2, '0')}-${safeFilename(file.name)}`;
                const canvases = settings.sizes.map(size => createIconCanvas(size, { image: source, edits: settings.edits, overlay: settings.overlay, overlaySettings: settings.overlaySettings, background: settings.background }));
                const generated = [];
                if (settings.ico) generated.push({ name: `${name}/${name}.ico`, blob: await buildICO(canvases) });
                for (const format of ['png', 'webp']) if (settings[format]) for (const canvas of canvases) generated.push({ name: `${name}/${name}-${canvas.width}.${format}`, blob: await canvasBlob(canvas, `image/${format}`) });
                const added = generated.reduce((sum, f) => sum + f.blob.size, 0);
                if (bytes + added > 128 * 1024 * 1024) throw new Error('Límite de 128 MB de salida alcanzado. Usa lotes más pequeños.');
                files.push(...generated); bytes += added; completed++; state.textContent = `${generated.length} archivos listos`;
            } catch (error) { failures++; state.textContent = error.message; }
            progress.value = index + 1;
            await new Promise(resolve => setTimeout(resolve, 0));
        }
        if (controller.signal.aborted) { status.textContent = 'Lote cancelado. Tu documento abierto se conserva.'; return; }
        if (files.length) { const zip = await buildZIP(files); if (controller.signal.aborted) return; downloadBlob(zip, 'iconos-lote.zip'); }
        status.textContent = `${completed} imágenes listas, ${failures} con errores.${files.length ? ' ZIP preparado.' : ' Revisa los motivos en la lista.'}`;
    } finally {
        batchState.running = false; batchState.controller = null;
        for (const id of ['batchRun', 'batchAdd', 'batchClear', 'batchRemoveBg', 'batchCenter', 'batchApplyEdits']) document.getElementById(id).disabled = false;
        document.getElementById('batchCancel').disabled = true;
    }
}
document.getElementById('btnBatch').addEventListener('click', () => openBatch());
document.getElementById('batchAdd').addEventListener('click', () => document.getElementById('batchInput').click());
document.getElementById('batchInput').addEventListener('change', event => { addBatchFiles([...event.target.files]); event.target.value = ''; });
document.getElementById('batchClear').addEventListener('click', () => { if (!batchState.running) { batchState.files = []; renderBatchList(); } });
document.getElementById('batchRun').addEventListener('click', runBatch);
document.getElementById('batchCancel').addEventListener('click', () => cancelBatch());
document.getElementById('closeBatch').addEventListener('click', () => cancelBatch(true));

document.getElementById('btnWelcomeBatch').addEventListener('click', () => openBatch());

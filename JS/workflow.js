'use strict';

let imageLoadVersion = 0;
let sourceName = 'Icono';
let exportBusy = false;
const MAX_PROJECT_BYTES = 96 * 1024 * 1024;
const DEFAULT_EDITS = JSON.parse(JSON.stringify(imageEdits));
const PROFILES = {
    windows: { sizes: [16, 24, 32, 48, 64, 128, 256], formats: ['ico'] },
    web: { sizes: [16, 32, 48, 128, 256, 512], formats: ['png'] },
    hd: { sizes: [256, 512, 768, 1024], formats: ['png', 'webp'] }
};

function setAppStatus(message, error = false) {
    const status = document.getElementById('appStatus');
    status.textContent = message;
    status.classList.toggle('status-error', error);
}

function safeFilename(value) {
    const name = String(value || 'icono').replace(/\.(?:png|jpe?g|webp|svg|bmp|ico|alioth|json)$/i, '')
        .replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').replace(/[.\s]+$/g, '').trim().slice(0, 90) || 'icono';
    return /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name) ? `icono-${name}` : name;
}

function validateImageFile(file) {
    if (!file || !(/image\//.test(file.type) || /\.(png|jpe?g|webp|svg|bmp|ico)$/i.test(file.name))) {
        throw new Error('Selecciona una imagen PNG, JPG, WebP, SVG, BMP o ICO.');
    }
    if (file.size > 25 * 1024 * 1024) throw new Error('La imagen supera 25 MB. Selecciona un archivo más pequeño.');
}

function readFileDataURL(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('No se pudo leer el archivo. Intenta seleccionarlo nuevamente.'));
        reader.readAsDataURL(file);
    });
}

function decodeImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            if (!img.width || !img.height || img.width * img.height > 32000000) {
                reject(new Error('La imagen debe tener menos de 32 millones de píxeles.'));
            } else resolve(img);
        };
        img.onerror = () => reject(new Error('No se pudo abrir la imagen. Comprueba que el archivo sea válido.'));
        img.src = src;
    });
}

function startImage(img, name = 'Icono') {
    compositionVersion++;
    editRenderVersion++;
    sourceName = name || 'Icono';
    document.getElementById('exportName').value = safeFilename(sourceName);
    originalImage = currentImage = img;
    overlayImage = null;
    overlaySettings = { opacity: 100, scale: 100, x: 0, y: 0 };
    textContent.textContent = '';
    overlayInput.value = '';
    removeOverlay.style.display = 'none';
    currentRotation = 0;
    currentFlipH = currentFlipV = false;
    resetEdits();
    previewArea.style.display = '';
    syncEditControls();
    layers = [];
    layerIdCounter = 0;
    createLayerFromImage(img, 'Capa base');
    activeLayerIndex = 0;
    imageHistory = [];
    historyIndex = -1;
    revealWorkspace();
    setupEditCanvas(img);
    renderLayers();
    showPreview();
    saveToHistory();
}

function revealWorkspace() {
    dropzoneFullscreen.classList.add('hidden');
    previewArea.classList.add('active');
    btnDownload.classList.remove('hidden');
    bgSelector.classList.add('active');
    toggleZoomControls(true);
    toggleHistoryControls(true);
    createSizeCheckboxes();
    updateZoom(1);
}

function syncEditControls() {
    const bindings = { brightness: 'brightness', contrast: 'contrast', saturation: 'saturation',
        effectOpacity: 'opacity', padding: 'padding', roundCorners: 'roundCorners' };
    for (const [id, key] of Object.entries(bindings)) {
        document.getElementById(id).value = imageEdits[key];
        document.getElementById(id === 'roundCorners' ? 'roundVal' : id + 'Val').textContent = imageEdits[key];
    }
    transparentBg.checked = imageEdits.transparentBg;
    document.getElementById('exportBgRow').hidden = imageEdits.transparentBg;
    enableShadow.checked = imageEdits.shadow.enabled;
    enableBorder.checked = imageEdits.border.enabled;
    for (const [id, value] of Object.entries({shadowX: imageEdits.shadow.x, shadowY: imageEdits.shadow.y,
        shadowBlur: imageEdits.shadow.blur, borderWidth: imageEdits.border.width})) {
        document.getElementById(id).value = value;
        document.getElementById(id + 'Val').textContent = value;
    }
    shadowColor.value = imageEdits.shadow.color;
    borderColor.value = imageEdits.border.color;
    borderStyle.value = imageEdits.border.style;
    for (const id of ['grayscale', 'sepia', 'invert']) document.getElementById(id).classList.toggle('active', imageEdits[id]);
}

function exportOptions() {
    return { ico: exportICO.checked, png: exportPNG.checked, webp: exportWebP.checked,
        zip: document.getElementById('exportZIP').checked, sizes: [...selectedSizes],
        name: safeFilename(document.getElementById('exportName').value) };
}

function updateWorkspace() {
    const ready = !!currentImage;
    document.querySelectorAll('.workflow-step').forEach(step => step.classList.remove('active'));
    document.getElementById(!ready ? 'stepLoad' : document.getElementById('sidebar-exportar').classList.contains('active') ? 'stepExport' : 'stepEdit').classList.add('active');
    for (const id of ['btnSaveProject', 'stepEdit', 'stepExport']) document.getElementById(id).disabled = !ready;
    for (const control of document.querySelectorAll('#sidebar-inicio button, #sidebar-inicio input, #sidebar-inicio select, #sidebar-efectos button, #sidebar-efectos input, #sidebar-efectos select')) control.disabled = !ready;
    document.getElementById('quickSizesHeader').classList.toggle('hidden', !ready);
    if (!ready) document.getElementById('quickSizesHeader').style.display = 'none';
    document.getElementById('imageName').textContent = sourceName;
    document.getElementById('imageInfo').textContent = ready ? `${currentImage.width} × ${currentImage.height} px · ${layers.length} ${layers.length === 1 ? 'capa' : 'capas'} · ${selectedSizes.length} tamaños` : '';
    const options = exportOptions();
    const icoSizes = options.sizes.filter(size => size <= 256);
    const count = (options.ico && icoSizes.length ? 1 : 0) + options.sizes.length * (Number(options.png) + Number(options.webp));
    const valid = count > 0 && (!options.ico || icoSizes.length > 0);
    btnDownload.disabled = exportBusy || !ready || !valid;
    document.getElementById('btnExportPanel').disabled = btnDownload.disabled;
    let summary = `${count} ${count === 1 ? 'archivo' : 'archivos'}${options.zip && count > 1 ? ' en un ZIP' : ''} · ${imageEdits.transparentBg ? 'Transparente' : 'Fondo sólido'}`;
    if (!count) summary = 'Selecciona un formato para descargar.';
    if (options.ico && options.sizes.some(size => size > 256)) summary += icoSizes.length ? ' · ICO: solo tamaños ≤ 256 px.' : ' · ICO requiere un tamaño ≤ 256 px.';
    document.getElementById('exportSummary').textContent = summary;
    document.getElementById('exportBgRow').hidden = imageEdits.transparentBg;
    document.querySelectorAll('.bg-btn').forEach(button => button.setAttribute('aria-pressed', String(button.classList.contains('active'))));
}

function selectSidebar(name) {
    const button = document.querySelector(`[data-sidebar="${name}"]`);
    if (!button.classList.contains('active')) button.click();
    leftSidebar.classList.remove('collapsed');
    updateWorkspace();
}

function applyExportProfile(name) {
    const profile = PROFILES[name];
    if (!profile) return;
    exportICO.checked = profile.formats.includes('ico');
    exportPNG.checked = profile.formats.includes('png');
    exportWebP.checked = profile.formats.includes('webp');
    selectedSizes = [...profile.sizes];
    if (currentImage) syncAllSizeUI(selectedSizes);
    updateWorkspace();
}

function canvasBlob(canvas, type) {
    return new Promise((resolve, reject) => canvas.toBlob(blob => {
        if (blob && blob.type === type) resolve(blob);
        else reject(new Error('Este navegador no pudo generar el formato seleccionado. Prueba PNG.'));
    }, type, 1));
}

async function buildICO(canvases) {
    const valid = canvases.filter(canvas => canvas.width <= 256).sort((a, b) => a.width - b.width);
    if (!valid.length) throw new Error('ICO requiere al menos un tamaño de hasta 256 px.');
    const parts = await Promise.all(valid.map(canvas => canvasBlob(canvas, 'image/png')));
    const directory = new Uint8Array(6 + parts.length * 16);
    const view = new DataView(directory.buffer);
    view.setUint16(2, 1, true);
    view.setUint16(4, parts.length, true);
    let offset = directory.length;
    parts.forEach((part, index) => {
        const pos = 6 + index * 16;
        view.setUint8(pos, valid[index].width === 256 ? 0 : valid[index].width);
        view.setUint8(pos + 1, valid[index].height === 256 ? 0 : valid[index].height);
        view.setUint16(pos + 4, 1, true);
        view.setUint16(pos + 6, 32, true);
        view.setUint32(pos + 8, part.size, true);
        view.setUint32(pos + 12, offset, true);
        offset += part.size;
    });
    return new Blob([directory, ...parts], { type: 'image/x-icon' });
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    return value >>> 0;
});

function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
    return (crc ^ 0xffffffff) >>> 0;
}

async function buildZIP(files) {
    const local = [], central = [];
    let offset = 0, centralSize = 0;
    const now = new Date();
    const date = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    for (const file of files) {
        const name = new TextEncoder().encode(file.name);
        const bytes = new Uint8Array(await file.blob.arrayBuffer());
        const checksum = crc32(bytes);
        const header = new Uint8Array(30 + name.length);
        const h = new DataView(header.buffer);
        h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true);
        h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, checksum, true);
        h.setUint32(18, bytes.length, true); h.setUint32(22, bytes.length, true); h.setUint16(26, name.length, true);
        header.set(name, 30);
        const entry = new Uint8Array(46 + name.length);
        const e = new DataView(entry.buffer);
        e.setUint32(0, 0x02014b50, true); e.setUint16(4, 20, true); e.setUint16(6, 20, true); e.setUint16(8, 0x800, true);
        e.setUint16(12, time, true); e.setUint16(14, date, true); e.setUint32(16, checksum, true);
        e.setUint32(20, bytes.length, true); e.setUint32(24, bytes.length, true); e.setUint16(28, name.length, true);
        e.setUint32(42, offset, true); entry.set(name, 46);
        local.push(header, bytes); central.push(entry);
        offset += header.length + bytes.length; centralSize += entry.length;
    }
    const end = new Uint8Array(22);
    const view = new DataView(end.buffer);
    view.setUint32(0, 0x06054b50, true); view.setUint16(8, files.length, true); view.setUint16(10, files.length, true);
    view.setUint32(12, centralSize, true); view.setUint32(16, offset, true);
    return new Blob([...local, ...central, end], { type: 'application/zip' });
}

function downloadBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function exportIcons() {
    if (!currentImage || exportBusy) return;
    const options = exportOptions();
    if (!options.ico && !options.png && !options.webp) { setAppStatus('Selecciona un formato de exportación.', true); return; }
    if (options.ico && !options.sizes.some(size => size <= 256)) {
        setAppStatus('Para ICO, selecciona el perfil Windows o un tamaño de hasta 256 px.', true); return;
    }
    exportBusy = true; updateWorkspace();
    setAppStatus('Preparando descarga…');
    try {
        if (!await finishEdits()) return;
        const canvases = options.sizes.map(createIconCanvas);
        const files = [];
        if (options.ico) files.push({ name: `${options.name}.ico`, blob: await buildICO(canvases) });
        for (const format of ['png', 'webp']) {
            if (!options[format]) continue;
            for (const canvas of canvases) files.push({ name: `${options.name}-${canvas.width}x${canvas.height}.${format}`, blob: await canvasBlob(canvas, `image/${format}`) });
        }
        if (options.zip && files.length > 1) downloadBlob(await buildZIP(files), `${options.name}.zip`);
        else for (const file of files) downloadBlob(file.blob, file.name);
        setAppStatus(`Descarga preparada: ${files.length} ${files.length === 1 ? 'archivo' : 'archivos'}.`);
    } catch (error) {
        setAppStatus('No se pudo preparar la descarga. Revisa los formatos e intenta nuevamente.', true);
    } finally { exportBusy = false; updateWorkspace(); }
}

function imageDataURL(image) {
    if (typeof image.src === 'string' && image.src.startsWith('data:image/png;base64,')) return image.src;
    const canvas = document.createElement('canvas');
    canvas.width = image.width; canvas.height = image.height;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/png');
}

function serializeProject() {
    return {
        app: 'ALIOTH Icon Converter', version: 2, name: sourceName,
        image: imageDataURL(currentImage), original: imageDataURL(originalImage),
        edits: structuredClone(imageEdits), rotation: currentRotation, flipH: currentFlipH, flipV: currentFlipV,
        layers: layers.map(layer => ({id: layer.id, name: layer.name, image: imageDataURL(layer.image),
            baseImage: imageDataURL(layer.baseImage || layer.image), visible: layer.visible,
            opacity: layer.opacity, effects: structuredClone(layer.effects),
            mask: layer.mask ? { alpha: imageDataURL(layer.mask.alpha), feather: layer.mask.feather, choke: layer.mask.choke } : null })), activeLayerIndex,
        overlay: overlayImage ? imageDataURL(overlayImage) : null, overlaySettings: structuredClone(overlaySettings),
        text: structuredClone(textSettings), textContent: textContent.textContent,
        export: { ...exportOptions(), background: document.getElementById('exportBackground').value,
            profile: document.getElementById('exportProfile').value }, previewBg
    };
}

function packProject(project) {
    const images = [], ids = new Map();
    const ref = src => {
        if (!src) return null;
        if (!ids.has(src)) ids.set(src, images.push(src) - 1);
        return ids.get(src);
    };
    return { ...project, version: 3, images, image: ref(project.image), original: ref(project.original),
        overlay: ref(project.overlay), layers: project.layers.map(layer => ({ ...layer,
            image: ref(layer.image), baseImage: ref(layer.baseImage),
            mask: layer.mask ? { ...layer.mask, alpha: ref(layer.mask.alpha) } : null })) };
}

async function saveProject() {
    if (!currentImage) return;
    try {
        if (!await finishEdits()) return;
        const project = packProject(validateProject(serializeProject()));
        const file = new Blob([JSON.stringify(project)], { type: 'application/json' });
        if (file.size > MAX_PROJECT_BYTES) {
            setAppStatus('El proyecto supera 96 MB. Reduce el tamaño de las imágenes o la cantidad de capas.', true);
            return;
        }
        downloadBlob(file, `${project.export.name}.alioth.json`);
        setAppStatus('Proyecto preparado para guardar. Ábrelo después para continuar editando.');
    } catch (error) { setAppStatus('No se pudo guardar el proyecto. Intenta cargar de nuevo la imagen.', true); }
}

function validateProject(project) {
    const invalid = () => { throw new Error('El archivo no es un proyecto ALIOTH válido.'); };
    if (!project || project.app !== 'ALIOTH Icon Converter' || ![1, 2, 3].includes(project.version) ||
        !Array.isArray(project.layers) || !project.layers.length || project.layers.length > 100) invalid();
    const imageSource = src => {
        if (project.version === 3) {
            if (!Array.isArray(project.images) || !Number.isInteger(src) || src < 0 || src >= project.images.length) invalid();
            src = project.images[src];
        }
        if (typeof src !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(src)) invalid();
        return src;
    };
    const number = (value, min, max) => {
        if (!Number.isFinite(value) || value < min || value > max) invalid();
        return value;
    };
    const bool = value => { if (typeof value !== 'boolean') invalid(); return value; };
    const color = value => { if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) invalid(); return value; };
    const effects = input => {
        if (!input || typeof input !== 'object') invalid();
        const result = {};
        for (const key of ['brightness', 'contrast', 'saturation']) result[key] = number(input[key], -100, 100);
        result.opacity = number(input.opacity, 0, 100);
        for (const key of ['grayscale', 'sepia', 'invert']) result[key] = bool(input[key]);
        return result;
    };
    const edits = { ...DEFAULT_EDITS, ...effects(project.edits) };
    edits.transparentBg = bool(project.edits.transparentBg);
    edits.padding = number(project.edits.padding, 0, 50); edits.roundCorners = number(project.edits.roundCorners, 0, 50);
    const shadow = project.edits.shadow, border = project.edits.border;
    if (!shadow || !border || !['solid', 'dashed', 'dotted'].includes(border.style)) invalid();
    edits.shadow = { enabled: bool(shadow.enabled), x: number(shadow.x, -50, 50), y: number(shadow.y, -50, 50),
        blur: number(shadow.blur, 0, 50), color: color(shadow.color) };
    edits.border = { enabled: bool(border.enabled), width: number(border.width, 1, 50), color: color(border.color), style: border.style };
    const options = project.export;
    if (!options || !Array.isArray(options.sizes) || options.sizes.some(size => !sizes.includes(size))) invalid();
    const clean = { app: 'ALIOTH Icon Converter', version: 2, name: String(project.name || 'Icono').slice(0, 200), image: imageSource(project.image),
        original: imageSource(project.original), edits, rotation: number(project.rotation, -360, 360),
        flipH: bool(project.flipH), flipV: bool(project.flipV), activeLayerIndex: number(project.activeLayerIndex, 0, project.layers.length - 1),
        layers: project.layers.map((layer, index) => ({ id: index, name: String(layer.name || `Capa ${index + 1}`).slice(0, 120),
            image: imageSource(layer.image), baseImage: imageSource(layer.baseImage), visible: bool(layer.visible),
            opacity: number(layer.opacity, 0, 100), effects: effects(layer.effects),
            mask: layer.mask ? { alpha: imageSource(layer.mask.alpha), feather: number(layer.mask.feather, 0, 6), choke: number(layer.mask.choke, 0, 3) } : null })),
        overlay: project.overlay || project.overlay === 0 ? imageSource(project.overlay) : null,
        export: { sizes: [...new Set(options.sizes)], name: safeFilename(options.name), ico: bool(options.ico), png: bool(options.png),
            webp: bool(options.webp), zip: bool(options.zip), background: color(options.background),
            profile: Object.hasOwn(PROFILES, options.profile) ? options.profile : 'custom' },
        previewBg: ['checker', 'white', '#888', 'black'].includes(project.previewBg) ? project.previewBg : 'checker',
        textContent: String(project.textContent || '').slice(0, 10000) };
    if (!Number.isInteger(clean.activeLayerIndex)) invalid();
    const overlay = project.overlaySettings || {};
    clean.overlaySettings = { opacity: number(overlay.opacity, 0, 100), scale: number(overlay.scale, 0, 1000),
        x: number(overlay.x, -1000, 1000), y: number(overlay.y, -1000, 1000) };
    const text = project.text || {};
    clean.text = { content: String(text.content || '').slice(0, 10000), font: String(text.font || 'Arial').slice(0, 100),
        size: number(text.size, 1, 1000), color: color(text.color), x: number(text.x, -1000, 1000), y: number(text.y, -1000, 1000),
        bold: bool(text.bold), italic: bool(text.italic), opacity: number(text.opacity ?? 100, 0, 100),
        strokeWidth: number(text.strokeWidth ?? 0, 0, 100), strokeColor: color(text.strokeColor || '#ffffff') };
    return clean;
}

async function restoreProjectSnapshot(input, version = ++imageLoadVersion) {
    const project = validateProject(input);
    const cache = new Map();
    const load = src => {
        if (!cache.has(src)) cache.set(src, decodeImage(src));
        return cache.get(src);
    };
    const [image, original, overlay, loadedLayers] = await Promise.all([
        load(project.image), load(project.original),
        project.overlay ? load(project.overlay) : null,
        Promise.all(project.layers.map(async layer => ({ ...layer,
            image: await load(layer.image), baseImage: await load(layer.baseImage),
            mask: layer.mask ? { ...layer.mask, alpha: await load(layer.mask.alpha) } : null })))
    ]);
    if (version !== imageLoadVersion) return false;
    compositionVersion++;
    editRenderVersion++;
    sourceName = project.name; currentImage = image; originalImage = original;
    imageEdits = project.edits; currentRotation = project.rotation; currentFlipH = project.flipH; currentFlipV = project.flipV;
    layers = loadedLayers; layerIdCounter = Math.max(...layers.map(layer => layer.id)) + 1; activeLayerIndex = project.activeLayerIndex;
    overlayImage = overlay; overlaySettings = project.overlaySettings; textSettings = project.text;
    textContent.textContent = project.textContent;
    removeOverlay.style.display = overlay ? 'inline-block' : 'none';
    selectedSizes = project.export.sizes; previewBg = project.previewBg;
    exportICO.checked = project.export.ico; exportPNG.checked = project.export.png; exportWebP.checked = project.export.webp;
    document.getElementById('exportZIP').checked = project.export.zip;
    document.getElementById('exportName').value = project.export.name;
    document.getElementById('exportBackground').value = project.export.background;
    document.getElementById('exportProfile').value = project.export.profile;
    syncEditControls(); revealWorkspace(); updateBgButtons(); renderLayers(); setupEditCanvas(image); showPreview();
    return true;
}

async function openProject(file) {
    const version = ++imageLoadVersion;
    try {
        if (file.size > 144 * 1024 * 1024) return setAppStatus('El proyecto supera 144 MB.', true);
        setAppStatus('Abriendo proyecto…');
        const project = JSON.parse(await file.text());
        if (project?.version === 3 && file.size > MAX_PROJECT_BYTES) return setAppStatus('El proyecto supera 96 MB.', true);
        if (!await restoreProjectSnapshot(project, version)) return;
        imageHistory = []; historyIndex = -1; saveToHistory();
        setAppStatus('Proyecto abierto. Puedes continuar editando.');
    } catch { if (version === imageLoadVersion) setAppStatus('No se pudo abrir el proyecto. Comprueba que sea un archivo ALIOTH válido.', true); }
}

document.getElementById('btnLoadImage').addEventListener('click', () => fileInput.click());
document.getElementById('stepLoad').addEventListener('click', () => fileInput.click());
document.getElementById('stepEdit').addEventListener('click', () => selectSidebar('inicio'));
document.getElementById('stepExport').addEventListener('click', () => selectSidebar('exportar'));
document.getElementById('btnSaveProject').addEventListener('click', saveProject);
document.getElementById('btnOpenProject').addEventListener('click', () => document.getElementById('projectInput').click());
document.getElementById('btnWelcomeProject').addEventListener('click', () => document.getElementById('projectInput').click());
document.getElementById('projectInput').addEventListener('change', event => {
    if (event.target.files[0]) openProject(event.target.files[0]);
    event.target.value = '';
});
for (const id of ['btnSearchIcons', 'btnWelcomeSearch']) document.getElementById(id).addEventListener('click', () => {
    setAiPanelOpen(true); aiPrompt.focus();
});
document.getElementById('btnExportPanel').addEventListener('click', exportIcons);
document.getElementById('exportProfile').addEventListener('change', event => applyExportProfile(event.target.value));
for (const id of ['exportICO', 'exportPNG', 'exportWebP', 'exportZIP', 'transparentBg']) document.getElementById(id).addEventListener('change', () => {
    if (['exportICO', 'exportPNG', 'exportWebP'].includes(id)) document.getElementById('exportProfile').value = 'custom';
    updateWorkspace();
});
document.getElementById('exportBackground').addEventListener('input', showPreview);
transparentBg.addEventListener('change', () => {
    imageEdits.transparentBg = transparentBg.checked;
    showPreview();
    saveToHistory();
});
document.getElementById('btnActualSize').addEventListener('click', event => {
    const enabled = previewGrid.classList.toggle('actual-size');
    event.currentTarget.setAttribute('aria-pressed', String(enabled));
    event.currentTarget.textContent = enabled ? 'Ajustar vista' : 'Tamaño real';
});
document.getElementById('btnMoreResults').addEventListener('click', () => showSearchPage());
dropzoneBox.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInput.click(); }
});
document.addEventListener('paste', event => {
    if (event.target.closest('input, textarea, [contenteditable="true"]') || getActiveModal()) return;
    const image = Array.from(event.clipboardData?.items || []).find(item => item.type.startsWith('image/'));
    if (image) { event.preventDefault(); processImage(image.getAsFile()); }
});
document.querySelectorAll('.sb-group-header').forEach(header => {
    if (!header.hasAttribute('onclick')) return;
    header.tabIndex = 0; header.setAttribute('role', 'button');
    const sync = () => header.setAttribute('aria-expanded', String(header.parentElement.classList.contains('open')));
    header.addEventListener('click', sync);
    header.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); header.click(); }
    });
    sync();
});
document.querySelectorAll('.bg-btn').forEach(button => {
    button.tabIndex = 0; button.setAttribute('role', 'button'); button.setAttribute('aria-label', button.title);
    button.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); button.click(); } });
});
document.querySelectorAll('button').forEach(button => {
    if (!button.getAttribute('aria-label') && button.title) button.setAttribute('aria-label', button.title);
});
document.querySelectorAll('input[type="range"], input[type="color"], select').forEach(input => {
    const label = input.closest('.sb-row, .eop-row, .area-opt-row')?.querySelector('label');
    if (label && !input.labels?.length) input.setAttribute('aria-label', label.textContent.replace(':', '').trim());
});
document.querySelectorAll('#sidebar-inicio .sb-group').forEach((group, index) => {
    if (index > 4) group.classList.remove('open');
    group.querySelector('.sb-group-header').setAttribute('aria-expanded', String(group.classList.contains('open')));
});
if (window.innerWidth <= 760) document.getElementById('leftSidebar').classList.add('collapsed');
updateWorkspace();

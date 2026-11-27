'use strict';

const outlinePaths = {
    settings: '<path d="m9 3-1 3-3 1-2 3 2 3 3 1 1 3h6l1-3 3-1 2-3-2-3-3-1-1-3Z"/><circle cx="12" cy="10" r="3"/>',
    key: '<circle cx="8" cy="8" r="5"/><path d="m12 12 8 8m-3-3 3-3m-6 0 3-3"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 6-6 4 4 3-3 5 5"/>',
    folder: '<path d="M3 7V5a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12l4 4v12a2 2 0 0 1-2 2Z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M3 15v5a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-5"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M3 15v5a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-5"/>',
    layers: '<path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    plus: '<path d="M12 4v16M4 12h16"/>', minus: '<path d="M4 12h16"/>', close: '<path d="m6 6 12 12M6 18 18 6"/>',
    check: '<path d="m4 12 5 5L20 6"/>', search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    star: '<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>',
    sparkles: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM4 3v4M2 5h4M20 17v4m-2-2h4"/>',
    wand: '<path d="m4 20 12-12 4 4L8 24M13 11l4 4M5 2v4M3 4h4m13-3v4m-2-2h4M4 11v4m-2-2h4"/>',
    crop: '<path d="M6 3v15h15M3 6h15v15"/>',
    brush: '<path d="m14 4 6 6-7 7-6-6Zm-7 7 6 6M7 17c0 4-4 4-5 4 0-1 0-5 4-5"/>',
    text: '<path d="M4 4h16M12 4v16M8 20h8M4 4v4m16-4v4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
    contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18m0-15 6 6m-6-2 5 5m-5-1 3 3"/>',
    sliders: '<path d="M4 3v6m0 4v8M12 3v10m0 4v4M20 3v2m0 4v12M1 9h6m2 8h6m2-12h6"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c2 0 3-1 2-3-.6-1.5 0-3 2-3h2a3 3 0 0 0 3-3 9 9 0 0 0-9-9Z"/><circle cx="7" cy="10" r="1"/><circle cx="10" cy="6" r="1"/><circle cx="16" cy="7" r="1"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="m3 3 18 18M9 5c7-2 13 7 13 7a20 20 0 0 1-4 5M6 6a20 20 0 0 0-4 6s4 7 10 7c2 0 4-1 5-2"/>',
    trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
    undo: '<path d="M3 10V4m0 6h6M3 10a9 9 0 1 1 2 8"/>', redo: '<path d="M21 10V4m0 6h-6m6 0a9 9 0 1 0-2 8"/>',
    rotate: '<path d="M21 9V3m0 6h-6m6 0a9 9 0 1 0 0 7"/>',
    flip: '<path d="M12 2v20M3 6v12l6-6Zm18 0v12l-6-6Z"/>',
    cube: '<path d="m12 2 9 5v10l-9 5-9-5V7Zm0 10v10m-9-15 9 5 9-5M7 4l10 5v4"/>',
    circle: '<circle cx="12" cy="12" r="9"/>', square: '<rect x="3" y="3" width="18" height="18" rx="4"/>',
    hexagon: '<path d="m7 3 10 0 5 9-5 9H7l-5-9Z"/>',
    shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8m-4-4v4"/>',
    arrowUp: '<path d="M12 20V4m-6 6 6-6 6 6"/>', arrowDown: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>', link: '<path d="m10 14 4-4M8 16l-2 2a4 4 0 0 1-6-6l6-6a4 4 0 0 1 6 0m0 0 2-2a4 4 0 0 1 6 6l-6 6a4 4 0 0 1-6 0"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    play: '<path d="m6 3 15 9-15 9Z"/>', stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
    bolt: '<path d="m13 2-9 12h7l-1 8 10-13h-7Z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    file: '<path d="M14 2H5v20h14V7Zm0 0v5h5M8 12h8m-8 4h8"/>',
    select: '<path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 12l3 3 5-6"/>',
    cursor: '<path d="m4 3 6 17 3-7 7-3Z"/>',
    bold: '<path d="M6 3h7a4.5 4.5 0 0 1 0 9H6Zm0 9h8a4.5 4.5 0 0 1 0 9H6Z"/>',
    italic: '<path d="M9 3h10M5 21h10M15 3 9 21"/>', underline: '<path d="M5 3v7a7 7 0 0 0 14 0V3M3 21h18"/>'
};
function outlineIcon(name) {
    return `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${outlinePaths[name] || outlinePaths.sparkles}</svg>`;
}
const outlineGlyphs = {
    '👁️‍🗨️': 'eyeOff', '👁️': 'eye', '👁': 'eye', '📋': 'layers', '📚': 'layers', '▧': 'layers', '📑': 'layers',
    '📂': 'folder', '📁': 'folder', '💾': 'save', '📥': 'download', '⬇️': 'download', '⬆️': 'upload', '📤': 'upload',
    '✦': 'sparkles', '✨': 'wand', '🎨': 'palette', '🖌️': 'brush', '🖌': 'brush', '🖍️': 'brush', '✏️': 'text', '📝': 'text',
    '✂️': 'crop', '✂': 'crop', '🔍': 'search', '🔎': 'search', '⭐': 'star', '★': 'star', '☆': 'star', '⚙️': 'settings',
    '➕': 'plus', '➖': 'minus', '✕': 'close', '×': 'close', '✖': 'close', '❌': 'close', '✓': 'check', '✔️': 'check', '✅': 'check',
    '🗑️': 'trash', '🗑': 'trash', '↩️': 'undo', '↪️': 'redo', '↶': 'undo', '↷': 'redo', '⟲': 'undo', '⟳': 'redo',
    '☀️': 'sun', '🌞': 'sun', '🌗': 'contrast', '◐': 'contrast', '🌈': 'palette', '🌑': 'circle', '⬛': 'square', '⬜': 'square',
    '🪟': 'grid', '⊞': 'grid', '🍎': 'phone', '🤖': 'phone', '📱': 'phone', '🖥️': 'monitor', '🎲': 'cube', '🧊': 'cube',
    '🔄': 'rotate', '🔃': 'flip', '↔️': 'flip', '↔': 'flip', '⬆': 'arrowUp', '↑': 'arrowUp', '⬇': 'arrowDown', '↓': 'arrowDown',
    '🔗': 'link', '🕒': 'clock', '⚡': 'bolt', '🌐': 'globe', '🖼️': 'image', '🖼': 'image', '🎭': 'layers', '🛡️': 'shield'
};
const outlineTokens = new RegExp(Object.keys(outlineGlyphs).sort((a, b) => b.length - a.length)
    .map(value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + '|\\p{Extended_Pictographic}(?:\\uFE0F|\\u200D\\p{Extended_Pictographic})*', 'gu');
const outlineControls = 'button, .panel-tab, .sb-group-title, .area-tool-btn, .area-options-card-title, .layers-header h3, .ai-section-title, .editor-box h3, .sb-text-btn';
const controlIcons = {
    btnSettings: 'settings', btnPanelSettings: 'settings', btnWelcomeSettings: 'key', btnAddApiKeys: 'key', btnWelcomeCreate: 'sparkles',
    btnLoadImage: 'upload', btnOpenProject: 'folder', btnSaveProject: 'save', btnDownload: 'download', btnClose: 'plus',
    btnWelcomeSearch: 'search', btnWelcomeProject: 'folder', btnSearchIcons: 'search', btnActualSize: 'image',
    btnCreateImage: 'sparkles', btnCancelGeneration: 'stop', btnAgentPlan: 'sliders', btnAgentExecute: 'play', btnAgentCancel: 'stop', btnAgentUndo: 'undo',
    btnConnectProviders: 'key', btnForgetKeys: 'trash', btnRefreshModels: 'rotate', textBold: 'bold', textItalic: 'italic',
    zoomIn: 'plus', zoomOut: 'minus',
    'iconTab-search': 'search'
};

function normalizeOutlineIcons(root = document) {
    enhanceRangeInputs(root);
    const controls = [...(root.matches?.(outlineControls) ? [root] : []), ...root.querySelectorAll(outlineControls)];
    for (const control of controls) {
        if (control.closest('[contenteditable="true"]')) continue;
        const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
        const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
        for (const node of nodes) {
            if (node.parentElement.closest('svg, .layer-name, input, textarea')) continue;
            const matches = [...node.nodeValue.matchAll(outlineTokens)];
            if (!matches.length) continue;
            const fragment = document.createDocumentFragment(); let offset = 0;
            for (const match of matches) {
                fragment.append(document.createTextNode(node.nodeValue.slice(offset, match.index)));
                const template = document.createElement('template'); template.innerHTML = outlineIcon(outlineGlyphs[match[0]] || 'sparkles'); fragment.append(template.content);
                offset = match.index + match[0].length;
            }
            fragment.append(document.createTextNode(node.nodeValue.slice(offset))); node.replaceWith(fragment);
        }
        const tabIcons = { search: 'search', create: 'sparkles', agent: 'sliders', favorites: 'star', mixer: 'layers', providers: 'key' };
        const name = control.dataset.icon || controlIcons[control.id] || tabIcons[control.dataset.tab];
        if (name && !control.querySelector('svg')) {
            if (['zoomIn', 'zoomOut'].includes(control.id)) control.textContent = '';
            control.insertAdjacentHTML('afterbegin', outlineIcon(name));
        }
    }
    root.querySelectorAll('option').forEach(option => {
        const value = option.textContent.replace(outlineTokens, '').trim(); if (value !== option.textContent) option.textContent = value;
    });
}

const rangeFields = new WeakMap();
function enhanceRangeInputs(root = document) {
    const ranges = [...(root.matches?.('input[type="range"]') ? [root] : []), ...root.querySelectorAll('input[type="range"]')];
    for (const range of ranges) {
        let field = rangeFields.get(range);
        if (!field) {
            const label = range.labels?.[0]?.textContent || range.parentElement.querySelector('label')?.textContent || range.id || 'Ajuste';
            const group = document.createElement('span'); group.className = 'range-input-group';
            field = document.createElement('input'); field.type = 'number'; field.className = 'range-number'; field.inputMode = 'decimal';
            field.setAttribute('aria-label', 'Valor de ' + label.replace(outlineTokens, '').trim().replace(/\s+/g, ' '));
            range.before(group); group.append(range, field); rangeFields.set(range, field);
            const tooltip = group.parentElement.querySelector('.slider-tooltip') || (group.parentElement.classList.contains('layer-effect-row') ? group.nextElementSibling : null);
            const unit = range.dataset.unit || tooltip?.textContent.match(/%|px|°/)?.[0];
            if (unit) { const suffix = document.createElement('span'); suffix.className = 'range-unit'; suffix.textContent = unit; group.append(suffix); }
            if (tooltip) tooltip.classList.add('range-value-hidden');
            const sync = () => { field.value = range.value; };
            let changed = false;
            const commit = (final = false) => {
                const value = field.valueAsNumber, min = Number(range.min || 0), max = Number(range.max || 100), step = range.step === 'any' ? 0 : Number(range.step || 1);
                if (!Number.isFinite(value)) { if (final) sync(); return; }
                if (!final && (value < min || value > max || (step && Math.abs((value - min) / step - Math.round((value - min) / step)) > 1e-7))) return;
                const next = Math.max(min, Math.min(max, step ? Number((min + Math.round((value - min) / step) * step).toFixed(10)) : value));
                if (range.value !== String(next)) { range.value = next; changed = true; range.dispatchEvent(new Event('input', { bubbles: true })); }
                if (final) { if (changed) range.dispatchEvent(new Event('change', { bubbles: true })); changed = false; sync(); }
            };
            range.addEventListener('input', sync); range.addEventListener('change', sync);
            field.addEventListener('input', () => commit()); field.addEventListener('change', () => commit(true)); field.addEventListener('blur', () => commit(true));
            field.addEventListener('keydown', event => { if (event.key === 'Enter') { commit(true); event.preventDefault(); } });
        }
        for (const name of ['min', 'max', 'step']) {
            const value = range.getAttribute(name) || ({ min: '0', max: '100', step: '1' })[name];
            if (field.getAttribute(name) !== value) field.setAttribute(name, value);
        }
        if (field.disabled !== range.disabled) field.disabled = range.disabled;
        if (document.activeElement !== field && field.value !== range.value) field.value = range.value;
    }
}
normalizeOutlineIcons();
const outlineQueue = new Set(); let outlineScheduled = false;
new MutationObserver(records => {
    for (const record of records) {
        const element = record.target.nodeType === Node.TEXT_NODE ? record.target.parentElement : record.target;
        if (element?.closest?.('script, style, svg, input, textarea, [contenteditable="true"]')) continue;
        if (element?.nodeType === Node.ELEMENT_NODE) outlineQueue.add(element);
    }
    if (outlineScheduled || !outlineQueue.size) return;
    outlineScheduled = true;
    setTimeout(() => { outlineScheduled = false; for (const root of outlineQueue) normalizeOutlineIcons(root); outlineQueue.clear(); enhanceRangeInputs(); }, 0);
}).observe(document.body, { childList: true, characterData: true, subtree: true });
new MutationObserver(records => { for (const record of records) if (record.target.matches('input[type="range"]')) enhanceRangeInputs(record.target); }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['min', 'max', 'step', 'disabled'] });

function openApiSettings() {
    setAiPanelOpen(true); document.querySelector('[data-tab="providers"]').click();
    aiElement('keyGemini').focus();
}
for (const id of ['btnSettings', 'btnPanelSettings', 'btnWelcomeSettings', 'btnAddApiKeys']) aiElement(id).addEventListener('click', openApiSettings);
aiElement('btnWelcomeCreate').addEventListener('click', () => { setAiPanelOpen(true); document.querySelector('[data-tab="create"]').click(); aiElement('createPrompt').focus(); });

const panelWidthDefaults = { aiPanel: 520, layersPanel: 360 };
const storedPanelWidths = readStoredJSON('rightPanelWidths', {});
const panelWidthPreferences = storedPanelWidths && typeof storedPanelWidths === 'object' && !Array.isArray(storedPanelWidths) ? storedPanelWidths : {};
function setRightPanelWidth(panel, width, remember = false) {
    const maximum = Math.max(180, Math.min(900, window.innerWidth - 48));
    const minimum = Math.min(320, maximum);
    const clamped = Math.round(Math.max(minimum, Math.min(maximum, Number(width) || panelWidthDefaults[panel.id])));
    panel.style.width = clamped + 'px'; panel.style.setProperty('--panel-width', clamped + 'px');
    panel.dataset.narrow = String(clamped < 320);
    const handle = panel.querySelector('.panel-resize-handle');
    handle.setAttribute('aria-valuemin', minimum); handle.setAttribute('aria-valuemax', maximum); handle.setAttribute('aria-valuenow', clamped);
    if (remember) { panelWidthPreferences[panel.id] = clamped; writeStoredJSON('rightPanelWidths', panelWidthPreferences); }
    syncZoomPosition(); return clamped;
}
for (const [panelId, handleId] of [['aiPanel', 'aiResizeHandle'], ['layersPanel', 'layersResizeHandle']]) {
    const panel = aiElement(panelId), handle = aiElement(handleId); let drag = null;
    setRightPanelWidth(panel, panelWidthPreferences[panelId] || panelWidthDefaults[panelId]);
    handle.addEventListener('pointerdown', event => {
        if (!panel.classList.contains('open') || event.button !== 0) return;
        drag = { x: event.clientX, width: panel.offsetWidth || parseFloat(panel.style.width), pointer: event.pointerId };
        handle.classList.add('resizing'); document.body.classList.add('resizing-panel');
        handle.setPointerCapture?.(event.pointerId); event.preventDefault();
    });
    handle.addEventListener('pointermove', event => { if (drag && event.pointerId === drag.pointer) setRightPanelWidth(panel, drag.width + drag.x - event.clientX); });
    const finish = () => { if (!drag) return; setRightPanelWidth(panel, parseFloat(panel.style.width), true); drag = null; handle.classList.remove('resizing'); document.body.classList.remove('resizing-panel'); };
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) handle.addEventListener(event, finish);
    window.addEventListener('blur', finish);
    handle.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const width = event.key === 'Home' ? 320 : event.key === 'End' ? 900 : parseFloat(panel.style.width) + (event.key === 'ArrowLeft' ? 1 : -1) * (event.shiftKey ? 80 : 20);
        setRightPanelWidth(panel, width, true); event.preventDefault();
    });
    handle.addEventListener('dblclick', () => setRightPanelWidth(panel, panelWidthDefaults[panelId], true));
}
window.addEventListener('resize', () => {
    for (const id of Object.keys(panelWidthDefaults)) setRightPanelWidth(aiElement(id), panelWidthPreferences[id] || panelWidthDefaults[id]);
});

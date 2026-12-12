// ===== HEADER TABS → LEFT SIDEBAR =====
const headerTabs = document.querySelectorAll('.header-tab[data-sidebar]');
const sidebarPanels = document.querySelectorAll('.sidebar-panel');
const leftSidebar = document.getElementById('leftSidebar');

headerTabs.forEach(tab => {
    tab.addEventListener('click', () => {
        const targetPanel = tab.dataset.sidebar;

        // If clicking the already-active tab, toggle sidebar collapse
        if (tab.classList.contains('active')) {
            leftSidebar.classList.toggle('collapsed');
            updateWorkspace();
            return;
        }

        // Switch active tab
        headerTabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // Switch active panel
        sidebarPanels.forEach(p => p.classList.remove('active'));
        const panel = document.getElementById('sidebar-' + targetPanel);
        if (panel) panel.classList.add('active');

        // Ensure sidebar is visible
        leftSidebar.classList.remove('collapsed');
        updateWorkspace();
    });
});

// ===== DRAG & DROP =====
[document.body].forEach(el => {
    el.addEventListener('click', (e) => {
        if (e.target === dropzoneBox || e.target.closest('#dropzoneBox')) {
            fileInput.click();
        }
    });

    el.addEventListener('dragover', (e) => {
        // Ignorar si es un drag de reordenar capas
        if (e.dataTransfer.types.includes('application/x-layer-reorder')) {
            return;
        }
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        if (currentImage && e.target !== dropzoneBox) {
            dropzoneOverlay.classList.add('active');
        } else {
            dropzoneBox.style.borderColor = '#764ba2';
            dropzoneBox.style.transform = 'scale(1.05)';
        }
    });

    el.addEventListener('dragleave', (e) => {
        if (!e.relatedTarget || !el.contains(e.relatedTarget)) {
            dropzoneOverlay.classList.remove('active');
            dropzoneBox.style.borderColor = '#667eea';
            dropzoneBox.style.transform = 'scale(1)';
        }
    });

    el.addEventListener('drop', (e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        dropzoneOverlay.classList.remove('active');
        dropzoneBox.style.borderColor = '#667eea';
        dropzoneBox.style.transform = 'scale(1)';

        if (e.dataTransfer.files.length > 1) { openBatch([...e.dataTransfer.files]); return; }
        const file = e.dataTransfer.files[0];
        if (file) {
            if (currentImage && e.target !== dropzoneBox && !e.target.closest('#dropzoneBox')) {
                // Overlay automático
                trackEdit(loadOverlayImage(file));
            } else {
                processImage(file);
            }
        }
    });
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 1) openBatch([...e.target.files]);
    else if (e.target.files[0]) processImage(e.target.files[0]);
    e.target.value = '';
});

async function processImage(file) {
    const version = ++imageLoadVersion;
    try {
        validateImageFile(file);
        setAppStatus('Cargando imagen…');
        const img = await decodeImage(await readFileDataURL(file));
        if (version !== imageLoadVersion) return;
        startImage(img, file.name);
        setAppStatus('Imagen lista. Ajusta el diseño o descarga tus iconos.');
    } catch (error) {
        if (version === imageLoadVersion) setAppStatus(error.message, true);
    }
}

function resetEdits() {
    imageEdits = {
        brightness: 0,
        contrast: 0,
        saturation: 0,
        opacity: 100,
        grayscale: false,
        sepia: false,
        invert: false,
        transparentBg: true,
        padding: 0,
        roundCorners: 0,
        shadow: {
            enabled: false,
            x: 5,
            y: 5,
            blur: 10,
            color: '#000000'
        },
        border: {
            enabled: false,
            width: 5,
            color: '#000000',
            style: 'solid'
        }
    };
    textSettings = {
        content: '',
        font: 'Arial',
        size: 48,
        color: '#000000',
        x: 0,
        y: 0,
        bold: false,
        italic: false
    };
    brightness.value = 0;
    brightnessVal.textContent = '0';
    contrast.value = 0;
    contrastVal.textContent = '0';
    saturation.value = 0;
    saturationVal.textContent = '0';
    padding.value = 0;
    paddingVal.textContent = '0';
    roundCorners.value = 0;
    roundVal.textContent = '0';
    transparentBg.checked = true;
    document.getElementById('exportBgRow').hidden = true;
    enableShadow.checked = false;
    enableBorder.checked = false;
    borderWidth.value = 5;
    borderWidthVal.textContent = '5';
    borderColor.value = '#000000';
    borderStyle.value = 'solid';
    grayscale.classList.remove('active');
    sepia.classList.remove('active');
    invert.classList.remove('active');
}

btnClose.addEventListener('click', () => {
    if (currentImage && !confirm('¿Crear un nuevo icono? Guarda tu proyecto si deseas continuar después.')) return;
    imageLoadVersion++;
    resetAppState();
    updateWorkspace();
    setAppStatus('Carga una imagen o busca un icono para comenzar.');
});

// Limpiar estado al cerrar/recargar la ventana
window.addEventListener('beforeunload', () => {
    resetAppState();
});

function resetAppState() {
    compositionVersion++;
    editRenderVersion++;
    // Imágenes
    currentImage = null;
    originalImage = null;
    overlayImage = null;

    // Historial
    imageHistory = [];
    historyIndex = -1;

    // Capas
    layers = [];
    activeLayerIndex = 0;

    // Efectos pendientes
    pendingEffect = null;
    areaSelectionData = null;
    areaSelectorTool = 'magic';
    areaTolerance = 30;

    // Ajustes de imagen
    imageEdits = {
        brightness: 0, contrast: 0, saturation: 0,
        padding: 0, roundCorners: 0, transparentBg: true,
        opacity: 100, grayscale: false, sepia: false, invert: false,
        shadow: { enabled: false, x: 5, y: 5, blur: 10, color: '#000000' },
        border: { enabled: false, width: 5, color: '#000000', style: 'solid' }
    };
    currentRotation = 0;
    currentFlipH = false;
    currentFlipV = false;

    // Resetear controles UI
    brightness.value = 0; brightnessVal.textContent = '0';
    contrast.value = 0; contrastVal.textContent = '0';
    saturation.value = 0; saturationVal.textContent = '0';
    padding.value = 0; paddingVal.textContent = '0';
    roundCorners.value = 0; roundVal.textContent = '0';
    transparentBg.checked = true;
    enableShadow.checked = false;
    enableBorder.checked = false;

    // Cerrar paneles abiertos
    document.getElementById('areaSelectorOverlay')?.classList.remove('active');
    document.getElementById('layersPanel')?.classList.remove('open');
    document.getElementById('layersList') && (document.getElementById('layersList').innerHTML = '');

    // Reset de selector de efecto en el overlay
    const _sel = document.getElementById('areaEffectSelect');
    const _row = document.getElementById('areaEffectValueRow');
    const _sld = document.getElementById('areaEffectValueSlider');
    const _num = document.getElementById('areaEffectValueNum');
    if (_sel) _sel.value = 'grayscale';
    if (_row) _row.style.display = 'none';
    if (_sld) _sld.value = 100;
    if (_num) _num.textContent = '100';

    // Reset herramientas de selección en overlay
    document.querySelectorAll('.area-tool-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.area-tool-btn[data-tool="magic"]')?.classList.add('active');

    // Ocultar UI principal
    dropzoneFullscreen.classList.remove('hidden');
    previewArea.classList.remove('active');
    btnDownload.classList.add('hidden');
    bgSelector.classList.remove('active');
    toggleZoomControls(false);
    toggleHistoryControls(false);
    updateZoom(1);
    previewGrid.innerHTML = '';
}

// Deshacer/Rehacer
document.getElementById('btnUndoMain')?.addEventListener('click', undo);
document.getElementById('btnRedoMain')?.addEventListener('click', redo);

// Atajos de teclado
// ── Helper: detect which modal is currently open ──
function getActiveModal() {
    if (document.getElementById('batchModal')?.classList.contains('active')) return 'batchModal';
    if (areaSelectorOverlay?.classList.contains('active')) return 'areaSelectorOverlay';
    if (editorModal?.classList.contains('active')) return 'editorModal';
    if (textModal?.classList.contains('active')) return 'textModal';
    if (cropModal?.classList.contains('active')) return 'cropModal';
    const dynIds = ['gradientModal', 'newLayerModal', 'radialGradientModal'];
    for (const id of dynIds) { if (document.getElementById(id)) return id; }
    return null;
}

function closeActiveModal() {
    const m = getActiveModal();
    if (!m) return false;
    if (m === 'batchModal') { cancelBatch(true);
    } else if (m === 'areaSelectorOverlay') {
        areaSelectorOverlay.classList.remove('active');
        pendingEffect = null; areaSelectionData = null;
    } else if (m === 'editorModal') {
        editorModal.classList.remove('active');
    } else if (m === 'textModal') {
        textModal.classList.remove('active');
    } else if (m === 'cropModal') {
        cropModal.classList.remove('active');
    } else {
        const el = document.getElementById(m);
        if (el) el.remove();
    }
    return true;
}

document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, [contenteditable="true"]') && e.key.toLowerCase() !== 's') return;
    const modal = getActiveModal();

    // Escape = cerrar el modal activo
    if (e.key === 'Escape') {
        if (closeActiveModal()) { e.preventDefault(); return; }
    }

    // Ctrl+Z / Cmd+Z
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        if (modal === 'areaSelectorOverlay') {
            // En selector de área: limpiar selección actual
            areaSelectionData = null;
            if (layers[activeLayerIndex]) {
                areaCtx.drawImage(layers[activeLayerIndex].image, 0, 0,
                    areaSelectorCanvas.width, areaSelectorCanvas.height);
            }
        } else {
            // En cualquier otro contexto: deshacer global
            undo();
        }
        return;
    }

    // Ctrl+Y / Cmd+Shift+Z = Rehacer (solo fuera de modales)
    if (((e.ctrlKey || e.metaKey) && e.key === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z')) {
        e.preventDefault();
        redo();
        return;
    }

    // Ctrl+= / Ctrl+- / Ctrl+0 = Zoom (funciona siempre, también dentro de modales)
    if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        if (modal) { zoomModalCanvas(modal, +0.25); } else { updateZoom(currentZoom + ZOOM_STEP); }
        return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        if (modal) { zoomModalCanvas(modal, -0.25); } else { updateZoom(currentZoom - ZOOM_STEP); }
        return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        if (modal) { zoomModalCanvas(modal, 0); } else { updateZoom(1); }
        return;
    }

    // Ctrl+S = Exportar rápido
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (currentImage && !modal) {
            document.getElementById(e.shiftKey ? 'btnSaveProject' : 'btnDownload')?.click();
        }
        return;
    }

    // Ctrl+D = Duplicar capa
    if ((e.ctrlKey || e.metaKey) && e.key === 'd') {
        e.preventDefault();
        if (currentImage && !modal) {
            document.getElementById('duplicateLayer')?.click();
        }
        return;
    }

    // Delete = Eliminar capa activa
    if (e.key === 'Delete' && !modal) {
        if (currentImage && layers.length > 1) {
            document.getElementById('deleteLayer')?.click();
        }
        return;
    }

    // [ y ] = Ajustar opacidad ±10%
    if (e.key === '[' && !modal && currentImage) {
        e.preventDefault();
        const newVal = Math.max(0, parseInt(effectOpacity.value) - 10);
        effectOpacity.value = newVal;
        effectOpacityVal.textContent = newVal;
        imageEdits.opacity = newVal;
        applyAllEdits();
        return;
    }
    if (e.key === ']' && !modal && currentImage) {
        e.preventDefault();
        const newVal = Math.min(100, parseInt(effectOpacity.value) + 10);
        effectOpacity.value = newVal;
        effectOpacityVal.textContent = newVal;
        imageEdits.opacity = newVal;
        applyAllEdits();
        return;
    }

    // Space = Toggle panel AI
    if (e.key === ' ' && !modal && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && !document.activeElement.isContentEditable) {
        e.preventDefault();
        document.getElementById('aiPanelToggle')?.click();
        return;
    }
});

// ── Zoom for canvases inside modals ──
const _modalZoom = { editorModal: 1, textModal: 1, cropModal: 1, areaSelectorOverlay: 1 };
const _modalCanvasId = {
    editorModal: 'editCanvas',
    textModal: 'textInteractionCanvas',
    cropModal: 'cropCanvas',
    areaSelectorOverlay: 'areaSelectorCanvas'
};

function zoomModalCanvas(modalId, delta) {
    if (!_modalCanvasId[modalId]) return;
    const canvas = document.getElementById(_modalCanvasId[modalId]);
    if (!canvas) return;
    if (delta === 0) {
        _modalZoom[modalId] = 1;
    } else {
        _modalZoom[modalId] = Math.max(0.25, Math.min(4, (_modalZoom[modalId] || 1) + delta));
    }
    const z = _modalZoom[modalId];
    if (modalId === 'cropModal') {
        const wrapper = document.getElementById('cropCanvasWrapper');
        if (wrapper) {
            wrapper.style.transform = `scale(${z})`;
            wrapper.style.transformOrigin = 'top left';
        }
    } else {
        canvas.style.transform = `scale(${z})`;
        canvas.style.transformOrigin = 'top left';
    }
    // Show zoom indicator
    const ind = document.getElementById('modalZoomIndicator');
    if (ind) { ind.textContent = Math.round(z * 100) + '%'; ind.style.opacity = '1'; clearTimeout(ind._t); ind._t = setTimeout(() => ind.style.opacity = '0', 1200); }
    
    // Update visual zoom span in modal
    const modalZoomVals = {
        editorModal: 'editorModalZoomVal',
        textModal: 'textModalZoomVal',
        cropModal: 'cropModalZoomVal',
        areaSelectorOverlay: 'areaSelectorOverlayZoomVal'
    };
    const valSpanId = modalZoomVals[modalId];
    if (valSpanId) {
        const span = document.getElementById(valSpanId);
        if (span) {
            span.textContent = Math.round(z * 100) + '%';
        }
    }
}

// Wheel zoom on modal canvases
['editCanvas', 'textInteractionCanvas', 'cropCanvas', 'areaSelectorCanvas'].forEach(cid => {
    const el = document.getElementById(cid);
    if (!el) return;
    el.addEventListener('wheel', (e) => {
        if (!(e.ctrlKey || e.metaKey)) return;
        e.preventDefault();
        // find parent modal
        const modalId = Object.keys(_modalCanvasId).find(k => _modalCanvasId[k] === cid);
        if (modalId) zoomModalCanvas(modalId, e.deltaY > 0 ? -0.08 : 0.08);
    }, { passive: false });
});

// Click zoom on modal mini zoom controls
const modalZoomBtns = [
    { in: 'btnZoomInEdit', out: 'btnZoomOutEdit', reset: 'btnZoomResetEdit', modal: 'editorModal' },
    { in: 'btnZoomInText', out: 'btnZoomOutText', reset: 'btnZoomResetText', modal: 'textModal' },
    { in: 'btnZoomInCrop', out: 'btnZoomOutCrop', reset: 'btnZoomResetCrop', modal: 'cropModal' },
    { in: 'btnZoomInArea', out: 'btnZoomOutArea', reset: 'btnZoomResetArea', modal: 'areaSelectorOverlay' }
];
modalZoomBtns.forEach(btn => {
    const btnIn = document.getElementById(btn.in);
    const btnOut = document.getElementById(btn.out);
    const btnReset = document.getElementById(btn.reset);
    
    if (btnIn) btnIn.addEventListener('click', () => zoomModalCanvas(btn.modal, 0.25));
    if (btnOut) btnOut.addEventListener('click', () => zoomModalCanvas(btn.modal, -0.25));
    if (btnReset) btnReset.addEventListener('click', () => zoomModalCanvas(btn.modal, 0));
});

// Mostrar/ocultar botones de historia
function toggleHistoryControls(show) {
    const historyControls = document.getElementById('historyControls');
    if (historyControls) {
        historyControls.classList.toggle('active', show);
    }
}

function toggleZoomControls(show) {
    zoomControls.style.display = show ? 'flex' : 'none';
}

// ===== SIZE CHECKBOXES =====
const quickSizesHeader = document.getElementById('quickSizesHeader');
const selectAllHeader = document.getElementById('selectAllHeader');
const selectHDHeader = document.getElementById('selectHDHeader');
const select1024Header = document.getElementById('select1024Header');

function createSizeCheckboxes() {
    checkboxContainer.innerHTML = '';
    sizes.forEach(size => {
        const label = document.createElement('label');
        label.style.cssText = 'display:flex;align-items:center;gap:2px;cursor:pointer;color:#cbd5e1;white-space:nowrap;';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = size;
        checkbox.checked = selectedSizes.includes(size);
        checkbox.style.cursor = 'pointer';
        checkbox.addEventListener('change', updateSelectedSizes);
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(`${size}`));
        checkboxContainer.appendChild(label);
    });
    quickSizesHeader.classList.remove('hidden');
    quickSizesHeader.style.display = 'flex';
}

function updateSelectedSizes() {
    const inputs = Array.from(checkboxContainer.querySelectorAll('input'));
    const checked = inputs.filter(cb => cb.checked).map(cb => parseInt(cb.value));
    if (checked.length > 0) {
        selectedSizes = checked;
        document.getElementById('exportProfile').value = 'custom';
        showPreview();
    } else {
        if (inputs.length) { inputs[0].checked = true; updateSelectedSizes(); }
    }
}

function syncAllSizeUI(newSizes) {
    selectedSizes = newSizes;
    checkboxContainer.querySelectorAll('input').forEach(cb => {
        cb.checked = newSizes.includes(parseInt(cb.value));
    });
    showPreview();
}

selectAll.addEventListener('click', () => syncAllSizeUI([...sizes]));
selectHD.addEventListener('click', () => syncAllSizeUI([256, 512, 768, 1024]));
select1024.addEventListener('click', () => syncAllSizeUI([1024]));

// Header quick-size buttons (same behaviour as sidebar)
selectAllHeader.addEventListener('click', () => syncAllSizeUI([...sizes]));
selectHDHeader.addEventListener('click', () => syncAllSizeUI([256, 512, 768, 1024]));
select1024Header.addEventListener('click', () => syncAllSizeUI([1024]));

// ===== EDIT CONTROLS (con debounce para rendimiento) =====
const debouncedApplyEdits = (() => {
    let timer, render, target;
    const apply = () => {
        if (timer && target !== layers[activeLayerIndex]) apply.flush();
        clearTimeout(timer);
        const layer = layers[activeLayerIndex], edits = { ...imageEdits };
        target = layer;
        render = () => { timer = null; return applyAllEdits(layer, edits); };
        timer = setTimeout(render, 50);
    };
    apply.flush = () => { if (!timer) return editRender; clearTimeout(timer); return render(); };
    return apply;
})();

brightness.addEventListener('input', (e) => {
    brightnessVal.textContent = e.target.value;
    imageEdits.brightness = parseInt(e.target.value);
    debouncedApplyEdits();
});

contrast.addEventListener('input', (e) => {
    contrastVal.textContent = e.target.value;
    imageEdits.contrast = parseInt(e.target.value);
    debouncedApplyEdits();
});

saturation.addEventListener('input', (e) => {
    saturationVal.textContent = e.target.value;
    imageEdits.saturation = parseInt(e.target.value);
    debouncedApplyEdits();
});

effectOpacity.addEventListener('input', (e) => {
    effectOpacityVal.textContent = e.target.value;
    imageEdits.opacity = parseInt(e.target.value);
    debouncedApplyEdits();
});

// Rotar/voltear la imagen de la capa activa directamente (preserva efectos aplicados)
function applyTransformToLayer(rotDeg, flipHorizontal, flipVertical) {
    const layer = layers[activeLayerIndex];
    debouncedApplyEdits.flush();
    return queueLayerEdit(layer, async () => {
        await transformLayer(layer, rotDeg, flipHorizontal, flipVertical);
        if (!layers.includes(layer)) return;
        originalImage = layer.baseImage;
        renderLayers();
        await composeLayers();
    });
}

rotateLeft.addEventListener('click', () => {
    saveToHistory();
    applyTransformToLayer(-90, false, false);
});

rotateRight.addEventListener('click', () => {
    saveToHistory();
    applyTransformToLayer(90, false, false);
});

flipH.addEventListener('click', () => {
    saveToHistory();
    currentFlipH = !currentFlipH;
    applyTransformToLayer(0, true, false);
});

flipV.addEventListener('click', () => {
    saveToHistory();
    currentFlipV = !currentFlipV;
    applyTransformToLayer(0, false, true);
});

// Los efectos grayscale, sepia e invert ahora usan el selector de área
// Ver más abajo en la sección "SELECTOR DE ÁREA PARA EFECTOS"

// ===== EFECTOS 3D =====
document.getElementById('effect3DExtrude')?.addEventListener('click', () => {
    apply3DExtrude();
});

document.getElementById('effect3DIsometric')?.addEventListener('click', () => {
    apply3DIsometric();
});

document.getElementById('effect3DShadow')?.addEventListener('click', () => {
    apply3DShadow();
});

// ===== FONDOS ELEGANTES =====
document.getElementById('effectGradient2')?.addEventListener('click', () => {
    applyGradient2Colors();
});

document.getElementById('effectGradientRadial')?.addEventListener('click', () => {
    applyGradientRadial();
});

document.getElementById('effectGlass')?.addEventListener('click', () => {
    applyGlassEffect();
});

document.getElementById('effectNeon')?.addEventListener('click', () => {
    applyNeonEffect();
});

// ===== FORMAS DE ICONO =====
document.getElementById('shapeCircle')?.addEventListener('click', () => {
    applyIconShape('circle');
});

document.getElementById('shapeRoundSquare')?.addEventListener('click', (e) => {
    openEffectPanel(e.currentTarget, 'roundSquare');
});

document.getElementById('shapeHexagon')?.addEventListener('click', () => {
    applyIconShape('hexagon');
});

document.getElementById('shapeShield')?.addEventListener('click', () => {
    applyIconShape('shield');
});

// ===== ESTILOS AVANZADOS =====
document.getElementById('effectGlitch')?.addEventListener('click', () => {
    applyGlitchEffect();
});

document.getElementById('effectPixelate')?.addEventListener('click', () => {
    applyPixelateEffect();
});

document.getElementById('effectChrome')?.addEventListener('click', () => {
    applyChromeEffect();
});

document.getElementById('effectOutline')?.addEventListener('click', () => {
    applyOutlineEffect();
});


// ===== BORDER =====
enableBorder.addEventListener('change', (e) => {
    if (!imageEdits.border) imageEdits.border = { enabled: false, width: 5, color: '#000000', style: 'solid' };
    imageEdits.border.enabled = e.target.checked;
    showPreview();
});

borderWidth.addEventListener('input', (e) => {
    borderWidthVal.textContent = e.target.value;
    if (!imageEdits.border) imageEdits.border = { enabled: false, width: 5, color: '#000000', style: 'solid' };
    imageEdits.border.width = parseInt(e.target.value);
    showPreview();
});

borderColor.addEventListener('input', (e) => {
    if (!imageEdits.border) imageEdits.border = { enabled: false, width: 5, color: '#000000', style: 'solid' };
    imageEdits.border.color = e.target.value;
    showPreview();
});

borderStyle.addEventListener('change', (e) => {
    if (!imageEdits.border) imageEdits.border = { enabled: false, width: 5, color: '#000000', style: 'solid' };
    imageEdits.border.style = e.target.value;
    showPreview();
});

// ===== SHADOW (preview en tiempo real) =====
enableShadow.addEventListener('change', (e) => {
    if (!imageEdits.shadow) imageEdits.shadow = { enabled: false, x: 5, y: 5, blur: 10, color: '#000000' };
    imageEdits.shadow.enabled = e.target.checked;
    showPreview();
});

shadowX.addEventListener('input', (e) => {
    shadowXVal.textContent = e.target.value;
    if (!imageEdits.shadow) imageEdits.shadow = { enabled: false, x: 5, y: 5, blur: 10, color: '#000000' };
    imageEdits.shadow.x = parseInt(e.target.value);
    showPreview();
});

shadowY.addEventListener('input', (e) => {
    shadowYVal.textContent = e.target.value;
    if (!imageEdits.shadow) imageEdits.shadow = { enabled: false, x: 5, y: 5, blur: 10, color: '#000000' };
    imageEdits.shadow.y = parseInt(e.target.value);
    showPreview();
});

shadowBlur.addEventListener('input', (e) => {
    shadowBlurVal.textContent = e.target.value;
    if (!imageEdits.shadow) imageEdits.shadow = { enabled: false, x: 5, y: 5, blur: 10, color: '#000000' };
    imageEdits.shadow.blur = parseInt(e.target.value);
    showPreview();
});

shadowColor.addEventListener('input', (e) => {
    if (!imageEdits.shadow) imageEdits.shadow = { enabled: false, x: 5, y: 5, blur: 10, color: '#000000' };
    imageEdits.shadow.color = e.target.value;
    showPreview();
});

// ===== OVERLAY =====
const btnSelectOverlay = document.getElementById('btnSelectOverlay');
if (btnSelectOverlay) {
    btnSelectOverlay.addEventListener('click', () => {
        overlayInput.click();
    });
}
overlayInput.addEventListener('change', (e) => {
    if (e.target.files[0]) {
        trackEdit(loadOverlayImage(e.target.files[0]));
    }
});

async function loadOverlayImage(file) {
    const version = imageLoadVersion;
    try {
        validateImageFile(file);
        const img = await decodeImage(await readFileDataURL(file));
        if (version !== imageLoadVersion || !currentImage) return;
        overlayImage = img;
        removeOverlay.style.display = 'inline-block';
        overlayInput.value = '';
        showPreview();
        setAppStatus('Imagen superpuesta añadida.');
    } catch (error) { setAppStatus(error.message, true); }
}

removeOverlay.addEventListener('click', () => {
    overlayImage = null;
    overlayInput.value = '';
    removeOverlay.style.display = 'none';
    showPreview();
});

// ===== BACKGROUND PREVIEW =====
bgWhite.addEventListener('click', () => { previewBg = 'white'; updateBgButtons(); showPreview(); });
bgGray.addEventListener('click', () => { previewBg = '#888'; updateBgButtons(); showPreview(); });
bgBlack.addEventListener('click', () => { previewBg = 'black'; updateBgButtons(); showPreview(); });
bgChecker.addEventListener('click', () => { previewBg = 'checker'; updateBgButtons(); showPreview(); });

const bgSelectorToggle = document.getElementById('bgSelectorToggle');
if (bgSelectorToggle) {
    bgSelectorToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        bgSelector.classList.toggle('collapsed');
    });
}

function updateBgButtons() {
    [bgWhite, bgGray, bgBlack, bgChecker].forEach(btn => btn.classList.remove('active'));
    const activeBtn = { 'white': bgWhite, '#888': bgGray, 'black': bgBlack, 'checker': bgChecker }[previewBg];
    if (activeBtn) activeBtn.classList.add('active');
}

// ===== TEXT TOOL =====
let textInteractionState = { isDragging: false, lastX: 0, lastY: 0 };
let activeSelectionRange = null;
let previewBgCache = null;

function restoreSelection() {
    if (activeSelectionRange) {
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(activeSelectionRange);
    }
}

function applyFormatToSelection(property, value) {
    const selection = window.getSelection();

    // Only restore and apply command if we have a non-empty selection to format
    if (activeSelectionRange && !activeSelectionRange.collapsed) {
        restoreSelection();
        if (property === 'bold') document.execCommand('bold');
        else if (property === 'italic') document.execCommand('italic');
        else if (property === 'foreColor') document.execCommand('foreColor', false, value);
        else if (property === 'fontFamily') document.execCommand('fontName', false, value);
        else if (property === 'fontSize') {
            const span = document.createElement('span');
            span.style.fontSize = value + 'px';
            const range = selection.getRangeAt(0);
            const fragment = range.extractContents();
            span.appendChild(fragment);
            range.insertNode(span);
        }
        activeSelectionRange = selection.getRangeAt(0).cloneRange();
    } else {
        // If nothing is selected, we only update the editor's base style
        // This keeps the focus on the current input field (like font size)
        if (property === 'fontFamily') textContent.style.fontFamily = value;
        if (property === 'fontSize') textContent.style.fontSize = value + 'px';
        if (property === 'foreColor') textContent.style.color = value;
        if (property === 'bold') textContent.style.fontWeight = textBold.checked ? 'bold' : 'normal';
        if (property === 'italic') textContent.style.fontStyle = textItalic.checked ? 'italic' : 'normal';
    }
    updateTextInteractionPreview();
}

// Link controls
textFont.addEventListener('change', () => applyFormatToSelection('fontFamily', textFont.value));
textSize.addEventListener('input', () => applyFormatToSelection('fontSize', textSize.value));
textColor.addEventListener('input', () => applyFormatToSelection('foreColor', textColor.value));
textBold.addEventListener('change', () => applyFormatToSelection('bold'));
textItalic.addEventListener('change', () => applyFormatToSelection('italic'));

btnAddText.addEventListener('click', () => {
    if (!currentImage) return;
    textModal.classList.add('active');
    zoomModalCanvas('textModal', 0);

    // Sync editor container styles with current modal controls
    textContent.style.fontFamily = textFont.value;
    textContent.style.fontSize = textSize.value + 'px';
    textContent.style.color = textColor.value;
    textContent.style.fontWeight = textBold.checked ? 'bold' : 'normal';
    textContent.style.fontStyle = textItalic.checked ? 'italic' : 'normal';

    document.execCommand('styleWithCSS', false, true);
    setupTextInteraction();
});

closeTextModal.addEventListener('click', () => {
    textModal.classList.remove('active');
});

// ===== APLICAR TEXTO AL ICONO =====
applyText.addEventListener('click', () => {
    if (!currentImage) return;
    if (!textContent.textContent.trim()) {
        textModal.classList.remove('active');
        return;
    }

    saveToHistory();

    const canvas = document.createElement('canvas');
    const source = layers[activeLayerIndex].image;
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(source, 0, 0);
    ctx.globalAlpha = parseInt(textOpacity.value) / 100;

    const centerX = canvas.width / 2 + (canvas.width * textSettings.x / 100);
    const centerY = canvas.height / 2 + (canvas.height * textSettings.y / 100);

    drawRichText(ctx, textContent, centerX, centerY, 1);

    ctx.globalAlpha = 1;

    commitLayerCanvas(canvas);
    textModal.classList.remove('active');
});

document.getElementById('resetTextPos').addEventListener('click', () => {
    textSettings.x = 0; textSettings.y = 0;
    updateTextInteractionPreview();
});

function setupTextInteraction() {
    const maxWidth = 500;
    const maxHeight = 500;
    const scale = Math.min(1, maxWidth / currentImage.width, maxHeight / currentImage.height);
    textInteractionCanvas.width = currentImage.width * scale;
    textInteractionCanvas.height = currentImage.height * scale;

    previewBgCache = document.createElement('canvas');
    previewBgCache.width = textInteractionCanvas.width;
    previewBgCache.height = textInteractionCanvas.height;
    const bCtx = previewBgCache.getContext('2d');
    bCtx.drawImage(currentImage, 0, 0, previewBgCache.width, previewBgCache.height);

    updateTextInteractionPreview();
}

// ===== DIBUJAR TEXTO RICO EN CANVAS =====
function drawRichText(ctx, editorEl, centerX, centerY, scale) {
    const segments = [];

    function extractSegments(node, inherited) {
        if (node.nodeType === Node.TEXT_NODE) {
            const text = node.textContent;
            if (text) segments.push({ text, style: { ...inherited } });
            return;
        }
        if (node.nodeType === Node.ELEMENT_NODE) {
            const computed = window.getComputedStyle(node);
            const style = {
                fontFamily: computed.fontFamily || inherited.fontFamily,
                fontSize: parseFloat(computed.fontSize) || inherited.fontSize,
                fontWeight: computed.fontWeight || inherited.fontWeight,
                fontStyle: computed.fontStyle || inherited.fontStyle,
                color: computed.color || inherited.color
            };
            if (node.tagName === 'BR') {
                segments.push({ text: '\n', style: { ...style } });
                return;
            }
            if (node.tagName === 'DIV' && segments.length > 0 && segments[segments.length - 1].text !== '\n') {
                segments.push({ text: '\n', style: { ...style } });
            }
            for (const child of node.childNodes) {
                extractSegments(child, style);
            }
        }
    }

    const baseStyle = {
        fontFamily: editorEl.style.fontFamily || 'Arial',
        fontSize: parseFloat(editorEl.style.fontSize) || 48,
        fontWeight: editorEl.style.fontWeight || 'normal',
        fontStyle: editorEl.style.fontStyle || 'normal',
        color: editorEl.style.color || '#000000'
    };

    for (const child of editorEl.childNodes) {
        extractSegments(child, baseStyle);
    }

    if (segments.length === 0) return;

    // Agrupar en líneas
    const lines = [[]];
    segments.forEach(seg => {
        if (seg.text === '\n') {
            lines.push([]);
        } else {
            const parts = seg.text.split('\n');
            parts.forEach((part, i) => {
                if (i > 0) lines.push([]);
                if (part) lines[lines.length - 1].push({ text: part, style: seg.style });
            });
        }
    });

    // Calcular alturas de línea
    const LH = 1.3;
    const lineHeights = lines.map(line => {
        const maxSz = line.reduce((m, s) => Math.max(m, s.style.fontSize * scale), 20 * scale);
        return maxSz * LH;
    });
    const totalH = lineHeights.reduce((a, b) => a + b, 0);

    const strokeW = parseInt(textStrokeWidth?.value || 0);
    const strokeC = textStrokeColor?.value || '#ffffff';

    let curY = centerY - totalH / 2;

    lines.forEach((line, li) => {
        // Medir ancho de línea
        let lineW = 0;
        line.forEach(seg => {
            const fs = Math.round(seg.style.fontSize * scale);
            ctx.font = `${seg.style.fontStyle} ${seg.style.fontWeight} ${fs}px ${seg.style.fontFamily}`;
            lineW += ctx.measureText(seg.text).width;
        });

        let curX = centerX - lineW / 2;
        curY += lineHeights[li];

        line.forEach(seg => {
            const fs = Math.round(seg.style.fontSize * scale);
            ctx.font = `${seg.style.fontStyle} ${seg.style.fontWeight} ${fs}px ${seg.style.fontFamily}`;
            ctx.textBaseline = 'bottom';

            if (strokeW > 0) {
                ctx.strokeStyle = strokeC;
                ctx.lineWidth = strokeW * scale;
                ctx.lineJoin = 'round';
                ctx.strokeText(seg.text, curX, curY);
            }

            ctx.fillStyle = seg.style.color;
            ctx.fillText(seg.text, curX, curY);
            curX += ctx.measureText(seg.text).width;
        });
    });
}

function updateTextInteractionPreview() {
    if (!previewBgCache) return;
    const ctx = textInteractionCanvas.getContext('2d');
    const w = textInteractionCanvas.width;
    const h = textInteractionCanvas.height;
    const scale = w / currentImage.width;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(previewBgCache, 0, 0);
    ctx.globalAlpha = parseInt(textOpacity.value) / 100;

    const centerX = w / 2 + (w * textSettings.x / 100);
    const centerY = h / 2 + (h * textSettings.y / 100);
    drawRichText(ctx, textContent, centerX, centerY, scale);
    ctx.globalAlpha = 1;
}

textContent.addEventListener('keyup', updateTextInteractionPreview);
textContent.addEventListener('click', () => {
    updateTextInteractionPreview();
    const selection = window.getSelection();
    if (selection.rangeCount > 0) activeSelectionRange = selection.getRangeAt(0).cloneRange();
});
textContent.addEventListener('input', updateTextInteractionPreview);
textContent.addEventListener('blur', () => {
    const selection = window.getSelection();
    if (selection.rangeCount > 0) activeSelectionRange = selection.getRangeAt(0).cloneRange();
});

// ===== ARRASTRAR TEXTO EN CANVAS =====
textInteractionCanvas.addEventListener('mousedown', (e) => {
    textInteractionState.isDragging = true;
    textInteractionState.lastX = e.clientX;
    textInteractionState.lastY = e.clientY;
});

textInteractionCanvas.addEventListener('mousemove', (e) => {
    if (!textInteractionState.isDragging) return;
    const z = _modalZoom['textModal'] || 1;
    const dx = (e.clientX - textInteractionState.lastX) / z;
    const dy = (e.clientY - textInteractionState.lastY) / z;
    textSettings.x += (dx / textInteractionCanvas.width) * 100;
    textSettings.y += (dy / textInteractionCanvas.height) * 100;
    textInteractionState.lastX = e.clientX;
    textInteractionState.lastY = e.clientY;
    updateTextInteractionPreview();
});

textInteractionCanvas.addEventListener('mouseup', () => {
    textInteractionState.isDragging = false;
});

textInteractionCanvas.addEventListener('mouseleave', () => {
    textInteractionState.isDragging = false;
});


// ===== CROP TOOL =====
let _cropHDrag = null; // handle being dragged: {dir, startX, startY, origRect}
let _cropMDrag = null; // move drag: {startX, startY, origRect}
let _cropDrawStart = null;

btnCrop.addEventListener('click', () => {
    if (!currentImage) return;
    setupCropCanvas();
    cropModal.classList.add('active');
    zoomModalCanvas('cropModal', 0);
});

closeCrop.addEventListener('click', () => {
    cropModal.classList.remove('active');
    cropState.active = false;
});

function setupCropCanvas() {
    const scale = Math.min(1, 800 / currentImage.width, 550 / currentImage.height);
    cropCanvas.width = currentImage.width * scale;
    cropCanvas.height = currentImage.height * scale;
    const ctx = cropCanvas.getContext('2d');
    ctx.drawImage(currentImage, 0, 0, cropCanvas.width, cropCanvas.height);
    cropState.ratio = null;
    cropState.active = true;
    // Mostrar overlay cubriendo toda la imagen desde el inicio
    cropState.startX = 0;
    cropState.startY = 0;
    cropState.endX = cropCanvas.width;
    cropState.endY = cropCanvas.height;
    _setCropRect(0, 0, cropCanvas.width, cropCanvas.height);
    cropOverlay.style.display = 'block';
    setCropRatio(null);
}

function _getCropRect() {
    return {
        x: parseFloat(cropOverlay.style.left) || 0,
        y: parseFloat(cropOverlay.style.top) || 0,
        w: parseFloat(cropOverlay.style.width) || 0,
        h: parseFloat(cropOverlay.style.height) || 0
    };
}

function _setCropRect(x, y, w, h) {
    const cw = cropCanvas.width, ch = cropCanvas.height;
    w = Math.max(1, Math.min(w, cw)); h = Math.max(1, Math.min(h, ch));
    if (cropState.ratio) { w = Math.min(w, h * cropState.ratio); h = w / cropState.ratio; }
    x = Math.max(0, Math.min(x, cw - w)); y = Math.max(0, Math.min(y, ch - h));
    cropOverlay.style.left   = x + 'px';
    cropOverlay.style.top    = y + 'px';
    cropOverlay.style.width  = w + 'px';
    cropOverlay.style.height = h + 'px';
    // sync cropState
    cropState.startX = x; cropState.startY = y;
    cropState.endX = x + w; cropState.endY = y + h;
    if (typeof syncCropFields === 'function') syncCropFields();
    document.getElementById('cropDimensions').textContent = `${Math.round(w * currentImage.width / cw)} × ${Math.round(h * currentImage.height / ch)} px`;
}

function setCropRatio(ratio) {
    cropState.ratio = ratio;
    const w = ratio ? Math.min(cropCanvas.width, cropCanvas.height * ratio) : cropCanvas.width;
    const h = ratio ? w / ratio : cropCanvas.height;
    _setCropRect((cropCanvas.width - w) / 2, (cropCanvas.height - h) / 2, w, h);
    for (const [button, value] of [[cropFree, null], [cropSquare, 1], [crop16_9, 16 / 9], [crop4_3, 4 / 3]]) {
        button.classList.toggle('active', value === ratio); button.setAttribute('aria-pressed', String(value === ratio));
    }
}

// Handle mousedown
cropOverlay.querySelectorAll('.crop-handle').forEach(handle => {
    handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return; e.preventDefault(); e.stopPropagation();
        handle.setPointerCapture?.(e.pointerId);
        const z = _modalZoom['cropModal'] || 1;
        _cropHDrag = {
            dir: handle.dataset.dir,
            startX: e.clientX / z,
            startY: e.clientY / z,
            origRect: _getCropRect()
        };
        _cropMDrag = null;
    });
});

// Move drag on overlay body
cropOverlay.addEventListener('pointerdown', (e) => {
    if (e.target.classList.contains('crop-handle') || e.button !== 0) return;
    e.preventDefault(); cropOverlay.setPointerCapture?.(e.pointerId);
    const z = _modalZoom['cropModal'] || 1;
    _cropMDrag = {
        startX: e.clientX / z,
        startY: e.clientY / z,
        origRect: _getCropRect()
    };
    _cropHDrag = null;
});

cropFree.addEventListener('click', () => setCropRatio(null));
cropSquare.addEventListener('click', () => setCropRatio(1));
crop16_9.addEventListener('click', () => setCropRatio(16 / 9));
crop4_3.addEventListener('click', () => setCropRatio(4 / 3));
document.getElementById('cropReset').addEventListener('click', () => setCropRatio(null));

cropCanvas.addEventListener('pointerdown', (e) => {
    if (e.target !== cropCanvas || e.button !== 0) return;
    e.preventDefault(); cropCanvas.setPointerCapture?.(e.pointerId);
    const rect = cropCanvas.getBoundingClientRect();
    const z = _modalZoom['cropModal'] || 1;
    cropState.startX = (e.clientX - rect.left) / z;
    cropState.startY = (e.clientY - rect.top) / z;
    _cropDrawStart = { x: cropState.startX, y: cropState.startY };
    cropState.isDragging = true;
    cropState.active = true;
    cropOverlay.style.display = 'block';
    _cropHDrag = null;
    _cropMDrag = null;
});

document.addEventListener('pointermove', (e) => {
    const z = _modalZoom['cropModal'] || 1;

    // Resize via handle
    if (_cropHDrag) {
        const dx = e.clientX / z - _cropHDrag.startX;
        const dy = e.clientY / z - _cropHDrag.startY;
        let { x, y, w, h } = _cropHDrag.origRect;
        const dir = _cropHDrag.dir;
        if (dir.includes('e')) w += dx;
        if (dir.includes('s')) h += dy;
        if (dir.includes('w')) { x += dx; w -= dx; }
        if (dir.includes('n')) { y += dy; h -= dy; }
        if (cropState.ratio) {
            if (dir === 'n' || dir === 's') w = h * cropState.ratio;
            else h = w / cropState.ratio;
            if (dir.includes('w')) x = _cropHDrag.origRect.x + _cropHDrag.origRect.w - w;
            if (dir.includes('n')) y = _cropHDrag.origRect.y + _cropHDrag.origRect.h - h;
        }
        _setCropRect(x, y, w, h);
        return;
    }

    // Move overlay
    if (_cropMDrag) {
        const dx = e.clientX / z - _cropMDrag.startX;
        const dy = e.clientY / z - _cropMDrag.startY;
        const { x, y, w, h } = _cropMDrag.origRect;
        _setCropRect(x + dx, y + dy, w, h);
        return;
    }

    // Draw new selection
    if (!cropState.isDragging) return;
    const rect = cropCanvas.getBoundingClientRect();
    let endX = (e.clientX - rect.left) / z;
    let endY = (e.clientY - rect.top) / z;
    const start = _cropDrawStart;
    if (!start) return;
    if (cropState.ratio) {
        const width = Math.abs(endX - start.x);
        const height = width / cropState.ratio;
        endX = start.x + (endX > start.x ? width : -width);
        endY = start.y + (endY > start.y ? height : -height);
    }
    cropState.endX = endX;
    cropState.endY = endY;
    const x = Math.min(start.x, endX);
    const y = Math.min(start.y, endY);
    const w = Math.abs(endX - start.x);
    const h = Math.abs(endY - start.y);
    _setCropRect(x, y, w, h);
});

document.addEventListener('pointerup', () => {
    cropState.isDragging = false;
    _cropHDrag = null;
    _cropMDrag = null;
    _cropDrawStart = null;
});

document.addEventListener('pointercancel', () => { cropState.isDragging = false; _cropHDrag = _cropMDrag = _cropDrawStart = null; });

applyCrop.addEventListener('click', () => trackEdit(applyCropSelection()));
async function applyCropSelection() {
    if (!cropState.active) return;
    applyCrop.disabled = true;
    const scaleX = currentImage.width / cropCanvas.width;
    const scaleY = currentImage.height / cropCanvas.height;
    const x = Math.min(cropState.startX, cropState.endX) * scaleX;
    const y = Math.min(cropState.startY, cropState.endY) * scaleY;
    const w = Math.abs(cropState.endX - cropState.startX) * scaleX;
    const h = Math.abs(cropState.endY - cropState.startY) * scaleY;
    try {
        saveToHistory();
        await agentTools.crop.run({ x: x / currentImage.width, y: y / currentImage.height, width: w / currentImage.width, height: h / currentImage.height });
        saveToHistory();
        cropModal.classList.remove('active');
        cropState.active = false;
    } catch { setAppStatus('No se pudo aplicar el recorte. Inténtalo de nuevo.', true); }
    finally { applyCrop.disabled = false; }
}

// ===== BACKGROUND REMOVAL =====
let automaticBackgroundPreview = false;
btnBgRemoval.addEventListener('click', () => {
    if (!currentImage) return;
    currentTool = 'magic';
    setupEditCanvas(layers[activeLayerIndex]?.image || currentImage);
    editorModal.classList.add('active');
    zoomModalCanvas('editorModal', 0);
    updateEditorToolUI();
    const saved = layers[activeLayerIndex]?.mask;
    document.getElementById('maskFeather').value = saved?.feather ?? 0.5;
    document.getElementById('maskChoke').value = saved?.choke ?? 0;
    if (saved) { loadEditorMask(saved.alpha); saveEditorState(); }
    else if (document.getElementById('removalAuto').checked) document.getElementById('autoRemoveBackground').click();
});

closeEditor.addEventListener('click', () => {
    editorModal.classList.remove('active');
});

function setupEditCanvas(img) {
    const scale = Math.min(1, 800 / img.width, 550 / img.height);
    editCanvas.width = img.width * scale;
    editCanvas.height = img.height * scale;
    editCtx = editCanvas.getContext('2d', { willReadFrequently: true });
    editCtx.drawImage(img, 0, 0, editCanvas.width, editCanvas.height);
    originalImageData = editCtx.getImageData(0, 0, editCanvas.width, editCanvas.height);
    removeMarks = [];
    keepMarks = [];
    magicMarks = new Set();
    automaticBackgroundPreview = false;
    document.getElementById('removalShowOriginal').checked = false;
    // Reset editor history for fresh session
    editorHistory = [];
    editorHistoryIndex = -1;
    updateEditorHistoryButtons();
    // Save initial state
    saveEditorState();
}

magicWand.addEventListener('click', () => {
    currentTool = 'magic';
    updateEditorToolUI();
});

// Magic wand mode buttons
if (magicModeNew) {
    magicModeNew.addEventListener('click', () => {
        magicWandMode = 'new';
        magicModeNew.classList.add('active');
        magicModeAdd.classList.remove('active');
        magicModeSub.classList.remove('active');
    });
}
if (magicModeAdd) {
    magicModeAdd.addEventListener('click', () => {
        magicWandMode = 'add';
        magicModeAdd.classList.add('active');
        magicModeNew.classList.remove('active');
        magicModeSub.classList.remove('active');
    });
}
if (magicModeSub) {
    magicModeSub.addEventListener('click', () => {
        magicWandMode = 'sub';
        magicModeSub.classList.add('active');
        magicModeNew.classList.remove('active');
        magicModeAdd.classList.remove('active');
    });
}

markRemove.addEventListener('click', () => {
    currentTool = 'remove';
    updateEditorToolUI();
});

markKeep.addEventListener('click', () => {
    currentTool = 'keep';
    updateEditorToolUI();
});

clearMarks.addEventListener('click', () => {
    automaticBackgroundPreview = false;
    removeMarks = [];
    keepMarks = [];
    magicMarks = new Set();
    document.getElementById('removalShowOriginal').checked = false;
    if (originalImageData) {
        editCtx.putImageData(originalImageData, 0, 0);
    }
    saveEditorState();
});

// ===== EDITOR HISTORY (Undo/Redo for background removal canvas) =====
function saveEditorState() {
    if (!originalImageData) return;
    editorHistory = editorHistory.slice(0, editorHistoryIndex + 1);
    editorHistory.push({
        removeMarks: removeMarks.filter(m => !m._magic).map(m => ({ ...m })),
        keepMarks: keepMarks.map(m => ({ ...m })), magicMarks: Uint32Array.from(magicMarks),
        maskFeather: document.getElementById('maskFeather').value, maskChoke: document.getElementById('maskChoke').value
    });
    if (editorHistory.length > MAX_HISTORY) editorHistory.shift();
    editorHistoryIndex = editorHistory.length - 1; updateEditorHistoryButtons();
}

function restoreEditorState(state) {
    removeMarks = state.removeMarks.map(m => ({ ...m })); keepMarks = state.keepMarks.map(m => ({ ...m }));
    magicMarks = new Set(state.magicMarks);
    for (const p of magicMarks) removeMarks.push({ x: p % editCanvas.width, y: Math.floor(p / editCanvas.width), size: 1, _magic: true });
    document.getElementById('maskFeather').value = state.maskFeather ?? 0.5;
    document.getElementById('maskChoke').value = state.maskChoke ?? 0;
    automaticBackgroundPreview = false; renderRemovalPreview(); updateEditorHistoryButtons();
}
function undoEditor() { if (editorHistoryIndex > 0) restoreEditorState(editorHistory[--editorHistoryIndex]); }
function redoEditor() { if (editorHistoryIndex < editorHistory.length - 1) restoreEditorState(editorHistory[++editorHistoryIndex]); }

function updateEditorHistoryButtons() {
    if (btnUndoEditor) btnUndoEditor.disabled = editorHistoryIndex <= 0;
    if (btnRedoEditor) btnRedoEditor.disabled = editorHistoryIndex >= editorHistory.length - 1;
}

if (btnUndoEditor) btnUndoEditor.addEventListener('click', undoEditor);
if (btnRedoEditor) btnRedoEditor.addEventListener('click', redoEditor);

// Ctrl+Z / Ctrl+Y inside editor modal intercept
editorModal.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        undoEditor();
    } else if (((e.ctrlKey || e.metaKey) && e.key === 'y') ||
               ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z')) {
        e.preventDefault();
        e.stopPropagation();
        redoEditor();
    }
}, true);

// Show/hide magic wand mode UI based on active tool
const magicWandModeLabel = document.getElementById('magicWandModeLabel');

function updateEditorToolUI() {
    const isMagic = currentTool === 'magic';
    const magicWandActionGroup = document.getElementById('magicWandActionGroup');
    if (magicWandModeLabel) magicWandModeLabel.style.display = isMagic ? 'flex' : 'none';
    if (magicWandActionGroup) magicWandActionGroup.style.display = isMagic ? 'flex' : 'none';
    if (brushSizeLabelGroup) brushSizeLabelGroup.style.display = 'flex';
    [magicWand, markRemove, markKeep].forEach(btn => btn?.classList.remove('active'));
    if (currentTool === 'magic') magicWand?.classList.add('active');
    else if (currentTool === 'remove') markRemove?.classList.add('active');
    else if (currentTool === 'keep') markKeep?.classList.add('active');
}

brushSize.addEventListener('input', (e) => {
    brushSizeLabel.textContent = e.target.value;
});

tolerance.addEventListener('input', (e) => {
    toleranceLabel.textContent = e.target.value;
});
tolerance.addEventListener('change', () => { if (automaticBackgroundPreview) document.getElementById('autoRemoveBackground').click(); });

editCanvas.addEventListener('mousedown', (e) => {
    if (currentTool === 'magic') {
        useMagicWand(e);
    } else {
        isDrawing = true;
        drawMark(e);
    }
});

editCanvas.addEventListener('mousemove', (e) => {
    if (isDrawing && currentTool !== 'magic') {
        drawMark(e);
    }
});

editCanvas.addEventListener('mouseup', () => {
    if (isDrawing) saveEditorState();
    isDrawing = false;
});

editCanvas.addEventListener('mouseleave', () => {
    if (isDrawing) saveEditorState();
    isDrawing = false;
});

function useMagicWand(e) {
    automaticBackgroundPreview = false;
    const rect = editCanvas.getBoundingClientRect();
    const scaleX = editCanvas.width / rect.width;
    const scaleY = editCanvas.height / rect.height;
    const x = Math.floor((e.clientX - rect.left) * scaleX);
    const y = Math.floor((e.clientY - rect.top) * scaleY);

    if (x < 0 || x >= editCanvas.width || y < 0 || y >= editCanvas.height) return;

    const imageData = new ImageData(
        new Uint8ClampedArray(originalImageData.data),
        originalImageData.width, originalImageData.height
    );
    const data = imageData.data;
    const w = editCanvas.width;
    const h = editCanvas.height;
    const brushRadius = Math.max(1, Math.floor(parseInt(brushSize.value, 10) / 2));

    const toleranceValue = parseInt(tolerance.value, 10);
    const isContiguous = magicContiguous ? magicContiguous.checked : true;

    function sampleTargetColor(cx, cy, radius) {
        let sumR = 0, sumG = 0, sumB = 0, sumA = 0, count = 0;
        for (let dy = -radius; dy <= radius; dy++) {
            for (let dx = -radius; dx <= radius; dx++) {
                if (dx * dx + dy * dy > radius * radius) continue;
                const px = cx + dx;
                const py = cy + dy;
                if (px < 0 || px >= w || py < 0 || py >= h) continue;
                const i = (py * w + px) * 4;
                sumR += data[i];
                sumG += data[i + 1];
                sumB += data[i + 2];
                sumA += data[i + 3];
                count++;
            }
        }
        if (count === 0) return null;
        return {
            r: Math.round(sumR / count),
            g: Math.round(sumG / count),
            b: Math.round(sumB / count),
            a: Math.round(sumA / count)
        };
    }

    const target = sampleTargetColor(x, y, brushRadius);
    if (!target) return;

    function colorDiff(i) {
        return Math.abs(data[i] - target.r) + Math.abs(data[i + 1] - target.g) +
               Math.abs(data[i + 2] - target.b) + Math.abs(data[i + 3] - target.a);
    }

    const pixels = [];

    if (isContiguous) {
        const visited = new Set();
        const toFill = [];
        for (let dy = -brushRadius; dy <= brushRadius; dy++) {
            for (let dx = -brushRadius; dx <= brushRadius; dx++) {
                if (dx * dx + dy * dy > brushRadius * brushRadius) continue;
                const sx = x + dx;
                const sy = y + dy;
                if (sx >= 0 && sx < w && sy >= 0 && sy < h) toFill.push([sx, sy]);
            }
        }
        const maxPixels = 200000;

        while (toFill.length > 0 && pixels.length < maxPixels) {
            const [cx, cy] = toFill.pop();
            const key = cy * w + cx;
            if (visited.has(key)) continue;
            if (cx < 0 || cx >= w || cy < 0 || cy >= h) continue;
            visited.add(key);
            const i = key * 4;
            if (colorDiff(i) <= toleranceValue * 10) {
                pixels.push([cx, cy]);
                toFill.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
            }
        }
    } else {
        for (let py = 0; py < h; py++) {
            for (let px = 0; px < w; px++) {
                const i = (py * w + px) * 4;
                if (colorDiff(i) <= toleranceValue * 10) {
                    pixels.push([px, py]);
                }
            }
        }
    }

    // Redraw original image first to clear previous wand overlays
    editCtx.putImageData(originalImageData, 0, 0);

    if (magicWandMode === 'new') {
        magicMarks = new Set();
        removeMarks = removeMarks.filter(m => m._magic !== true);
    }

    pixels.forEach(([px, py]) => {
        if (magicWandMode === 'sub') {
            magicMarks.delete(py * w + px);
        } else {
            magicMarks.add(py * w + px);
        }
    });

    // Rebuild removeMarks from magicMarks (replace magic entries)
    removeMarks = removeMarks.filter(m => !m._magic);
    magicMarks.forEach(key => {
        const px = key % w;
        const py = Math.floor(key / w);
        removeMarks.push({ x: px, y: py, size: 1, _magic: true });
    });

    renderRemovalPreview();
    saveEditorState();
}

function drawMark(e) {
    automaticBackgroundPreview = false;
    const rect = editCanvas.getBoundingClientRect();
    const scaleX = editCanvas.width / rect.width;
    const scaleY = editCanvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const size = parseInt(brushSize.value);

    if (currentTool === 'remove') {
        removeMarks.push({ x, y, size });
    } else {
        keepMarks.push({ x, y, size });
    }
    renderRemovalPreview();
}

function removalImageData() {

    // Work from a clean copy of the original (no overlay residues)
    const imageData = new ImageData(
        new Uint8ClampedArray(originalImageData.data),
        originalImageData.width, originalImageData.height
    );
    const data = imageData.data;
    const W = editCanvas.width;
    const H = editCanvas.height;

    const keepPixels = new Set();
    keepMarks.forEach(mark => {
        for (let dy = -mark.size; dy <= mark.size; dy++) {
            for (let dx = -mark.size; dx <= mark.size; dx++) {
                if (dx * dx + dy * dy <= (mark.size / 2) * (mark.size / 2)) {
                    const px = Math.round(mark.x + dx);
                    const py = Math.round(mark.y + dy);
                    if (px >= 0 && px < W && py >= 0 && py < H) {
                        keepPixels.add(py * W + px);
                    }
                }
            }
        }
    });

    removeMarks.forEach(mark => {
        for (let dy = -mark.size; dy <= mark.size; dy++) {
            for (let dx = -mark.size; dx <= mark.size; dx++) {
                if (dx * dx + dy * dy <= (mark.size / 2) * (mark.size / 2)) {
                    const px = Math.round(mark.x + dx);
                    const py = Math.round(mark.y + dy);
                    if (px >= 0 && px < W && py >= 0 && py < H) {
                        const pixelIndex = py * W + px;
                        if (!keepPixels.has(pixelIndex)) {
                            const i = pixelIndex * 4;
                            data[i + 3] = 0;
                        }
                    }
                }
            }
        }
    });

    return imageData;
}

function renderRemovalPreview() {
    if (!originalImageData) return;
    editCtx.putImageData(originalImageData, 0, 0);
    if (document.getElementById('removalShowOriginal').checked) return;
    const mask = { alpha: editorMaskCanvas(), feather: Number(document.getElementById('maskFeather').value), choke: Number(document.getElementById('maskChoke').value) };
    editCtx.globalCompositeOperation = 'destination-in'; editCtx.drawImage(maskCanvas(mask), 0, 0);
    editCtx.globalCompositeOperation = 'source-over';
}
document.getElementById('removalShowOriginal').addEventListener('change', renderRemovalPreview);
document.getElementById('autoRemoveBackground').addEventListener('click', () => {
    if (!originalImageData) return;
    document.getElementById('removalShowOriginal').checked = false;
    loadEditorMask(detectUniformMask(originalImageData, Number(tolerance.value)));
    automaticBackgroundPreview = true; saveEditorState();
});

applyRemoval.addEventListener('click', () => trackEdit(applyLayerMask()));
async function applyLayerMask() {
    if (!originalImageData || applyRemoval.disabled || !layers[activeLayerIndex]) return;
    applyRemoval.disabled = true;
    const layer = layers[activeLayerIndex];
    try {
        const alpha = await decodeImage(editorMaskCanvas().toDataURL('image/png'));
        saveToHistory();
        layer.mask = { alpha, feather: Number(document.getElementById('maskFeather').value), choke: Number(document.getElementById('maskChoke').value) };
        await composeLayers();
        transparentBg.checked = imageEdits.transparentBg = true;
        editorModal.classList.remove('active');
        saveToHistory(); setAppStatus('Fondo aplicado. Puedes volver a editar la máscara desde la capa.');
    } catch { setAppStatus('No se pudo aplicar la máscara. Inténtalo de nuevo.', true); }
    finally { applyRemoval.disabled = false; }
}

// ===== PREVIEW =====
function showPreview() {
    if (!currentImage) return;
    const items = document.createDocumentFragment();
    selectedSizes.forEach(size => {
        const canvas = createIconCanvas(size);
        canvas.setAttribute('aria-label', `Icono de ${size} por ${size} píxeles`);
        canvas.style.background = previewBg === 'checker' ? '' : previewBg;
        const container = document.createElement('div');
        container.className = 'preview-item';
        const surface = document.createElement('div');
        surface.className = 'preview-surface';
        surface.appendChild(canvas);
        const label = document.createElement('div');
        label.className = 'preview-label';
        label.textContent = `${size} × ${size}`;
        const detail = document.createElement('span');
        detail.className = 'preview-detail';
        detail.textContent = size <= 256 ? 'Compatible con ICO' : 'PNG / WebP';
        container.append(surface, label, detail);
        items.appendChild(container);
    });
    previewGrid.replaceChildren(items);
    updateWorkspace();
}

function createIconCanvas(size, options = {}) {
    const sourceImage = options.image || currentImage, edits = options.edits || imageEdits;
    const overlay = options.overlay === undefined ? overlayImage : options.overlay;
    const overlayOptions = options.overlaySettings || overlaySettings;
    const background = options.background || document.getElementById('exportBackground').value;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (!edits.transparentBg) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, size, size);
    }

    const paddingPixels = size * (edits.padding / 100);
    const drawSize = size - (paddingPixels * 2);

    const scale = Math.min(drawSize / sourceImage.width, drawSize / sourceImage.height);
    const scaledWidth = sourceImage.width * scale;
    const scaledHeight = sourceImage.height * scale;
    const x = (size - scaledWidth) / 2;
    const y = (size - scaledHeight) / 2;

    if (edits.shadow?.enabled) {
        const shadowScale = size / 256;
        const hexColor = edits.shadow.color || '#000000';
        const r = parseInt(hexColor.substr(1, 2), 16);
        const g = parseInt(hexColor.substr(3, 2), 16);
        const b = parseInt(hexColor.substr(5, 2), 16);

        ctx.shadowColor = `rgba(${r}, ${g}, ${b}, 0.5)`;
        ctx.shadowOffsetX = edits.shadow.x * shadowScale;
        ctx.shadowOffsetY = edits.shadow.y * shadowScale;
        ctx.shadowBlur = edits.shadow.blur * shadowScale;
    }

    if (edits.roundCorners > 0) {
        const radius = size * (edits.roundCorners / 100);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(radius, 0);
        ctx.lineTo(size - radius, 0);
        ctx.quadraticCurveTo(size, 0, size, radius);
        ctx.lineTo(size, size - radius);
        ctx.quadraticCurveTo(size, size, size - radius, size);
        ctx.lineTo(radius, size);
        ctx.quadraticCurveTo(0, size, 0, size - radius);
        ctx.lineTo(0, radius);
        ctx.quadraticCurveTo(0, 0, radius, 0);
        ctx.closePath();
        ctx.clip();
    }

    ctx.drawImage(sourceImage, x, y, scaledWidth, scaledHeight);

    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 0;

    if (overlay) {
        ctx.globalAlpha = overlayOptions.opacity / 100;
        const overlayScaleFactor = overlayOptions.scale / 100;
        const overlayWidth = overlay.width * scale * overlayScaleFactor;
        const overlayHeight = overlay.height * scale * overlayScaleFactor;
        const overlayX = (size - overlayWidth) / 2;
        const overlayY = (size - overlayHeight) / 2;
        ctx.drawImage(overlay, overlayX, overlayY, overlayWidth, overlayHeight);
        ctx.globalAlpha = 1;
    }

    if (edits.roundCorners > 0) {
        ctx.restore();
    }

    // Dibujar borde sólido
    if (edits.border?.enabled) {
        const borderScale = size / 256;
        const scaledBorderWidth = Math.max(1, edits.border.width * borderScale);
        ctx.strokeStyle = edits.border.color;
        ctx.lineWidth = scaledBorderWidth;

        // Configurar estilo de línea
        if (edits.border.style === 'dashed') {
            ctx.setLineDash([scaledBorderWidth * 3, scaledBorderWidth * 2]);
        } else if (edits.border.style === 'dotted') {
            ctx.setLineDash([scaledBorderWidth, scaledBorderWidth]);
        } else {
            ctx.setLineDash([]);
        }

        const borderOffset = scaledBorderWidth / 2;

        if (edits.roundCorners > 0) {
            const radius = size * (edits.roundCorners / 100);
            ctx.beginPath();
            ctx.moveTo(radius, borderOffset);
            ctx.lineTo(size - radius, borderOffset);
            ctx.quadraticCurveTo(size - borderOffset, borderOffset, size - borderOffset, radius);
            ctx.lineTo(size - borderOffset, size - radius);
            ctx.quadraticCurveTo(size - borderOffset, size - borderOffset, size - radius, size - borderOffset);
            ctx.lineTo(radius, size - borderOffset);
            ctx.quadraticCurveTo(borderOffset, size - borderOffset, borderOffset, size - radius);
            ctx.lineTo(borderOffset, radius);
            ctx.quadraticCurveTo(borderOffset, borderOffset, radius, borderOffset);
            ctx.closePath();
            ctx.stroke();
        } else {
            ctx.strokeRect(borderOffset, borderOffset, size - scaledBorderWidth, size - scaledBorderWidth);
        }

        ctx.setLineDash([]);
    }

    return canvas;
}

// ===== DOWNLOAD =====
btnDownload.addEventListener('click', () => exportIcons());

// ===== PRESETS =====
savePreset.addEventListener('click', () => {
    const name = prompt('Nombre del preset:');
    if (!name) return;

    const presets = readStoredJSON('iconPresets', {});
    presets[name] = {
        edits: JSON.parse(JSON.stringify(imageEdits)),
        rotation: currentRotation,
        flipH: currentFlipH,
        flipV: currentFlipV
    };
    if (!writeStoredJSON('iconPresets', presets)) return;
    loadPresetList();
    setAppStatus('Ajustes guardados.');
});

function loadPresetList() {
    const userPresets = readStoredJSON('iconPresets', {});

    // Presets estándar del sistema
    const systemPresets = {
        '🍎 macOS Big Sur': { edits: { brightness: 0, contrast: 10, saturation: 15, opacity: 100, padding: 15, roundCorners: 22 }, rotation: 0 },
        '📱 iOS Standard': { edits: { brightness: 0, contrast: 5, saturation: 10, opacity: 100, padding: 10, roundCorners: 22 }, rotation: 0 },
        '🤖 Android Adaptive': { edits: { brightness: 0, contrast: 0, saturation: 5, opacity: 100, padding: 12, roundCorners: 50 }, rotation: 0 },
        '🎨 Material Design': { edits: { brightness: 0, contrast: 0, saturation: 0, opacity: 100, padding: 8, roundCorners: 4 }, rotation: 0 }
    };

    presetList.innerHTML = '<option value="">-- Cargar Preset --</option>';

    const optGroupSystem = document.createElement('optgroup');
    optGroupSystem.label = 'SISTEMA';
    Object.keys(systemPresets).forEach(name => {
        const option = document.createElement('option');
        option.value = 'SYSTEM:' + name;
        option.textContent = name;
        optGroupSystem.appendChild(option);
    });
    presetList.appendChild(optGroupSystem);

    if (Object.keys(userPresets).length > 0) {
        const optGroupUser = document.createElement('optgroup');
        optGroupUser.label = 'MIS PRESETS';
        Object.keys(userPresets).forEach(name => {
            const option = document.createElement('option');
            option.value = 'USER:' + name;
            option.textContent = name;
            optGroupUser.appendChild(option);
        });
        presetList.appendChild(optGroupUser);
    }
}

presetList.addEventListener('change', (e) => {
    const val = e.target.value;
    if (!val) return;

    let preset;
    if (val.startsWith('SYSTEM:')) {
        const systemPresets = {
            '🍎 macOS Big Sur': { edits: { brightness: 0, contrast: 10, saturation: 15, opacity: 100, padding: 15, roundCorners: 22, transparentBg: true }, rotation: 0 },
            '📱 iOS Standard': { edits: { brightness: 0, contrast: 5, saturation: 10, opacity: 100, padding: 10, roundCorners: 22, transparentBg: false }, rotation: 0 },
            '🤖 Android Adaptive': { edits: { brightness: 0, contrast: 0, saturation: 5, opacity: 100, padding: 12, roundCorners: 50, transparentBg: false }, rotation: 0 },
            '🎨 Material Design': { edits: { brightness: 0, contrast: 0, saturation: 0, opacity: 100, padding: 8, roundCorners: 4, transparentBg: true }, rotation: 0 }
        };
        preset = systemPresets[val.replace('SYSTEM:', '')];
    } else {
        const userPresets = readStoredJSON('iconPresets', {});
        preset = userPresets[val.replace('USER:', '')];
    }

    if (!preset) return;

    const flipX = currentFlipH !== !!preset.flipH, flipY = currentFlipV !== !!preset.flipV;
    imageEdits = { ...imageEdits, ...preset.edits };
    currentRotation = preset.rotation || 0;
    currentFlipH = preset.flipH || false;
    currentFlipV = preset.flipV || false;

    // Sincronizar UI
    brightness.value = imageEdits.brightness;
    brightnessVal.textContent = imageEdits.brightness;
    contrast.value = imageEdits.contrast;
    contrastVal.textContent = imageEdits.contrast;
    saturation.value = imageEdits.saturation;
    saturationVal.textContent = imageEdits.saturation;
    padding.value = imageEdits.padding || 0;
    paddingVal.textContent = imageEdits.padding || 0;
    roundCorners.value = imageEdits.roundCorners || 0;
    roundVal.textContent = imageEdits.roundCorners || 0;
    transparentBg.checked = imageEdits.transparentBg;

    if (flipX || flipY) applyTransformToLayer(0, flipX, flipY);
    applyAllEdits();
});

deletePreset.addEventListener('click', () => {
    if (!presetList.value.startsWith('USER:')) {
        setAppStatus('Selecciona uno de tus presets para eliminarlo.', true);
        return;
    }
    const name = presetList.value.slice(5);

    if (!confirm(`¿Eliminar preset "${name}"?`)) return;

    const presets = readStoredJSON('iconPresets', {});
    if (!Object.hasOwn(presets, name)) return;
    delete presets[name];
    if (!writeStoredJSON('iconPresets', presets)) return;
    loadPresetList();
    setAppStatus('Preset eliminado.');
});


// ===== HISTORIAL DE BÚSQUEDA =====
function getRecentSearches() {
    try {
        return readStoredJSON('recentIconSearches', []);
    } catch (e) {
        return [];
    }
}

function saveRecentSearch(query) {
    if (!query) return;
    let recent = getRecentSearches();
    // Eliminar si ya existe para moverlo al principio
    recent = recent.filter(q => q.toLowerCase() !== query.toLowerCase());
    // Agregar al inicio
    recent.unshift(query);
    // Limitar a 10
    if (recent.length > 10) recent = recent.slice(0, 10);
    writeStoredJSON('recentIconSearches', recent);
}

// Borrar historial
function displayRecentSearches() {
    const recent = getRecentSearches();
    const recentDiv = document.getElementById('recentSearches');

    if (recent.length === 0) {
        recentDiv.style.display = 'none';
        return;
    }

    recentDiv.style.display = 'flex';
    recentDiv.replaceChildren();
    const clear = document.createElement('button');
    clear.id = 'clearSearchHistory'; clear.className = 'recent-search-tag';
    clear.textContent = 'Limpiar'; clear.title = 'Borrar historial';
    recentDiv.appendChild(clear);
    recent.filter(query => typeof query === 'string').forEach(query => {
        const button = document.createElement('button');
        button.className = 'recent-search-tag'; button.textContent = query;
        button.addEventListener('click', () => { aiPrompt.value = query; btnGenerateAI.click(); });
        recentDiv.appendChild(button);
    });

    document.getElementById('clearSearchHistory')?.addEventListener('click', (e) => {
        e.stopPropagation();
        localStorage.removeItem('recentIconSearches');
        recentDiv.style.display = 'none';
        recentDiv.innerHTML = '';
    });
}

async function loadIconToCanvas(result) {
    return new Promise((resolve, reject) => {
        if (result.type === 'svg') {
            fetch(result.url)
                .then(response => response.text())
                .then(svgText => {
                    const canvas = document.createElement('canvas');
                    canvas.width = 512;
                    canvas.height = 512;
                    const ctx = canvas.getContext('2d');


                    const img = new Image();
                    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
                    const url = URL.createObjectURL(svgBlob);

                    img.onload = () => {
                        const scale = Math.min(450 / img.width, 450 / img.height);
                        const x = (512 - img.width * scale) / 2;
                        const y = (512 - img.height * scale) / 2;
                        ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
                        URL.revokeObjectURL(url);
                        resolve(canvas);
                    };
                    img.onerror = reject;
                    img.src = url;
                })
                .catch(reject);
        } else {
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');

            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {

                const scale = Math.min(450 / img.width, 450 / img.height);
                const x = (512 - img.width * scale) / 2;
                const y = (512 - img.height * scale) / 2;
                ctx.drawImage(img, x, y, img.width * scale, img.height * scale);
                resolve(canvas);
            };
            img.onerror = reject;
            img.src = result.url;
        }
    });
}

function isFavorite(iconId) {
    return favorites.some(fav => fav.id === iconId);
}

function toggleFavorite(result) {
    const index = favorites.findIndex(fav => fav.id === result.id);
    if (index >= 0) {
        favorites.splice(index, 1);
    } else {
        favorites.push(result);
    }
    writeStoredJSON('iconFavorites', favorites);
    renderFavorites();
    // Actualizar visualmente el botón de favorito
    resultsGallery.querySelectorAll('.result-item').forEach(item => {
        const button = item.querySelector('.icon-action-btn');
        const favorite = isFavorite(item.dataset.iconId);
        button.classList.toggle('favorite', favorite);
        button.textContent = favorite ? '⭐' : '☆';
    });
}

function addToMixer(result) {
    if (mixerIcons.length >= 4) {
        alert('Máximo 4 iconos en el mezclador');
        return;
    }
    if (!mixerIcons.some(icon => icon.id === result.id)) {
        mixerIcons.push(result);
        renderMixerSlots();
    }
}

function removeFromMixer(index) {
    mixerIcons.splice(index, 1);
    renderMixerSlots();
}

function renderMixerSlots() {
    mixerSlots.innerHTML = '';
    for (let i = 0; i < 4; i++) {
        const slot = document.createElement('div');
        slot.className = 'mixer-slot' + (mixerIcons[i] ? ' filled' : '');

        if (mixerIcons[i]) {
            const img = document.createElement('img');
            img.src = mixerIcons[i].url;
            slot.appendChild(img);

            const removeBtn = document.createElement('button');
            removeBtn.className = 'mixer-slot-remove';
            removeBtn.textContent = '×';
            removeBtn.onclick = () => removeFromMixer(i);
            slot.appendChild(removeBtn);
        } else {
            slot.innerHTML = '<div style="color: #64748b; font-size: 24px;">+</div>';
        }

        mixerSlots.appendChild(slot);
    }
}

function renderFavorites() {
    favoritesGallery.innerHTML = '';
    if (favorites.length === 0) {
        emptyFavorites.style.display = 'block';
        return;
    }
    emptyFavorites.style.display = 'none';
    displayResults(favorites, false, favoritesGallery);
}

function displayResults(results, append = false, container = resultsGallery) {
    if (!append) {
        container.innerHTML = '';
    }

    if (results.length === 0 && !append) {
        container.innerHTML = '<div style="color: #94a3b8; text-align: center; grid-column: 1 / -1; padding: 40px;">No se encontraron resultados</div>';
        return;
    }

    const displayed = new Set(Array.from(container.querySelectorAll('[data-icon-id]'), item => item.dataset.iconId));
    results.forEach((result) => {
        const key = result.id || result.url;
        if (displayed.has(key)) return;
        displayed.add(key);
        const item = document.createElement('div');
        item.className = 'result-item';
        item.dataset.iconId = key;
        item.tabIndex = 0;
        item.setAttribute('role', 'button');
        item.setAttribute('aria-label', `Usar ${result.name}`);
        item.addEventListener('keydown', e => {
            if (e.target === item && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); item.click(); }
        });
        item.style.position = 'relative';

        // Contenedor de imagen
        const imageContainer = document.createElement('div');
        imageContainer.className = 'result-item-image';

        const img = document.createElement('img');
        img.src = result.url;
        img.alt = result.name;
        img.loading = 'lazy';
        img.decoding = 'async';
        imageContainer.appendChild(img);

        // Badges (tipo + fuente)
        const badgeWrap = document.createElement('div');
        badgeWrap.style.cssText = 'position:absolute;top:4px;left:4px;display:flex;gap:3px;flex-wrap:wrap;pointer-events:none;';

        const typeBadge = document.createElement('span');
        const isSvg = result.type === 'svg';
        typeBadge.textContent = isSvg ? 'SVG' : 'PNG';
        typeBadge.style.cssText = `background:${isSvg ? 'rgba(16,185,129,0.85)' : 'rgba(59,130,246,0.85)'};color:white;font-size:8px;font-weight:700;padding:1px 4px;border-radius:3px;letter-spacing:0.5px;`;
        badgeWrap.appendChild(typeBadge);

        const srcBadge = document.createElement('span');
        const srcShort = (result.source || '').replace('Icons8 ','').replace('Iconify','IF');
        srcBadge.textContent = srcShort;
        srcBadge.title = result.source;
        srcBadge.style.cssText = 'background:rgba(102,126,234,0.75);color:white;font-size:8px;font-weight:600;padding:1px 4px;border-radius:3px;max-width:60px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
        badgeWrap.appendChild(srcBadge);

        item.appendChild(badgeWrap);

        // Hover preview
        let previewTimeout;
        item.addEventListener('mouseenter', () => {
            previewTimeout = setTimeout(() => {
                const existing = document.getElementById('iconHoverPreview');
                if (existing) existing.remove();
                const preview = document.createElement('div');
                preview.id = 'iconHoverPreview';
                const rect = item.getBoundingClientRect();
                preview.style.cssText = `position:fixed;z-index:99999;background:rgba(15,23,42,0.98);border:1px solid #667eea;border-radius:10px;padding:10px;box-shadow:0 8px 32px rgba(0,0,0,0.6);pointer-events:none;`;
                // position to the left if near right edge
                const left = rect.left - 130 > 0 ? rect.left - 130 : rect.right + 8;
                preview.style.left = left + 'px';
                preview.style.top = (rect.top - 20) + 'px';
                preview.innerHTML = `<img src="${result.url}" style="width:96px;height:96px;object-fit:contain;display:block;"><div style="color:#94a3b8;font-size:9px;margin-top:6px;text-align:center;max-width:96px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${result.source}</div>`;
                document.body.appendChild(preview);
            }, 400);
        });
        item.addEventListener('mouseleave', () => {
            clearTimeout(previewTimeout);
            const existing = document.getElementById('iconHoverPreview');
            if (existing) existing.remove();
        });

        // Contenedor de info
        const infoContainer = document.createElement('div');
        infoContainer.className = 'result-item-info';

        const name = document.createElement('div');
        name.className = 'result-item-name';
        name.textContent = result.name;
        name.title = result.name;

        const actions = document.createElement('div');
        actions.className = 'result-item-actions';

        // Botón favorito
        const favBtn = document.createElement('button');
        favBtn.className = 'icon-action-btn' + (isFavorite(result.id) ? ' favorite' : '');
        favBtn.textContent = isFavorite(result.id) ? '⭐' : '☆';
        favBtn.title = 'Favorito';
        favBtn.onclick = (e) => {
            e.stopPropagation();
            toggleFavorite(result);
        };
        actions.appendChild(favBtn);

        // Botón mezclador
        const mixBtn = document.createElement('button');
        mixBtn.className = 'icon-action-btn mixer';
        mixBtn.textContent = '🎨';
        mixBtn.title = 'Agregar al mezclador';
        mixBtn.onclick = (e) => {
            e.stopPropagation();
            addToMixer(result);
        };
        actions.appendChild(mixBtn);

        infoContainer.appendChild(name);
        infoContainer.appendChild(actions);

        item.appendChild(imageContainer);
        item.appendChild(infoContainer);

        // Click para usar icono
        item.addEventListener('click', async () => {
            try {
                aiStatus.style.display = 'block';
                aiStatus.textContent = `Cargando ${result.name}...`;

                const canvas = await loadIconToCanvas(result);
                const finalImg = new Image();

                finalImg.onload = () => {
                    startImage(finalImg, result.name || 'Icono');
                    setAiPanelOpen(false);

                    aiStatus.textContent = '✅ Icono cargado';
                    setTimeout(() => { aiStatus.style.display = 'none'; }, 2000);
                };

                finalImg.src = canvas.toDataURL('image/png');
            } catch (error) {
                console.error('Error:', error);
                aiStatus.textContent = `❌ Error al cargar`;
                setTimeout(() => { aiStatus.style.display = 'none'; }, 3000);
            }
        });

        container.appendChild(item);
    });
}

// Paginación local: cada consulta se descarga una sola vez.
const SEARCH_PAGE_SIZE = 60;
let renderedSearchCount = 0;
function showSearchPage(reset = false) {
    if (reset) renderedSearchCount = 0;
    const page = searchResults.slice(renderedSearchCount, renderedSearchCount + SEARCH_PAGE_SIZE);
    displayResults(page, !reset);
    renderedSearchCount += page.length;
    const next = document.getElementById('btnMoreResults');
    next.hidden = renderedSearchCount >= searchResults.length;
    aiStatus.textContent = `${searchResults.length} iconos · ${renderedSearchCount} visibles`;
}
resultsGallery.addEventListener('scroll', () => {
    if (!isLoading && renderedSearchCount < searchResults.length &&
        resultsGallery.scrollHeight - resultsGallery.scrollTop - resultsGallery.clientHeight < 100) showSearchPage();
});

// Control de zoom de iconos (Modificado para usar el CSS de grid directamente)
function updateIconGalleryDisplay() {
    // Ya no usamos el slider, pero mantenemos la función por si se requiere resetear
}

btnGenerateAI.addEventListener('click', async () => {
    const query = aiPrompt.value.trim();
    if (!query) return;

    saveRecentSearch(query);
    displayRecentSearches();

    currentQuery = query;
    searchResults = [];
    isLoading = true;
    document.getElementById('btnMoreResults').hidden = true;
    btnGenerateAI.disabled = true;
    btnGenerateAI.innerHTML = '⏳';
    aiStatus.style.display = 'block';
    aiStatus.textContent   = '🌐 Traduciendo...';
    resultsGallery.innerHTML = '<div style="grid-column: 1/-1; text-align:center; padding:50px; color:#64748b;">🔍 Buscando...</div>';

    try {
        let results = await searchIcons(query);
        if (document.getElementById('filterDuplicates').checked) {
            results = await removeDuplicateIcons(results);
        }
        searchResults = Array.from(new Map(results.map(result => [result.id || result.url, result])).values());
        showSearchPage(true);
        aiStatus.textContent = `✅ Encontrados ${results.length} iconos`;
    } catch (error) {
        aiStatus.textContent = '❌ Error en la búsqueda';
    } finally {
        isLoading = false;
        btnGenerateAI.disabled = false;
        btnGenerateAI.innerHTML = '🔍';
    }
});

// Buscar con Enter
aiPrompt.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !btnGenerateAI.disabled) {
        btnGenerateAI.click();
    }
});

// Mezclador de iconos
let mixerMode = 'overlay';

document.getElementById('mixerOverlay').addEventListener('click', () => mixerMode = 'overlay');
document.getElementById('mixerSideBySide').addEventListener('click', () => mixerMode = 'sideBySide');
document.getElementById('mixerGrid').addEventListener('click', () => mixerMode = 'grid');

btnApplyMix.addEventListener('click', async () => {
    if (mixerIcons.length < 2) {
        alert('Selecciona al menos 2 iconos');
        return;
    }

    btnApplyMix.disabled = true;
    btnApplyMix.textContent = '⏳ Mezclando...';

    try {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');


        const loadedCanvases = await Promise.all(
            mixerIcons.map(icon => loadIconToCanvas(icon))
        );

        if (mixerMode === 'overlay') {
            // Superponer con opacidad
            loadedCanvases.forEach((iconCanvas, i) => {
                ctx.globalAlpha = 1 / (i + 1);
                ctx.drawImage(iconCanvas, 0, 0);
            });
            ctx.globalAlpha = 1;
        } else if (mixerMode === 'sideBySide') {
            // Lado a lado
            const iconWidth = 512 / loadedCanvases.length;
            loadedCanvases.forEach((iconCanvas, i) => {
                ctx.drawImage(iconCanvas, i * iconWidth, 0, iconWidth, 512);
            });
        } else if (mixerMode === 'grid') {
            // Grid 2x2
            const rows = Math.ceil(Math.sqrt(loadedCanvases.length));
            const cols = Math.ceil(loadedCanvases.length / rows);
            const cellWidth = 512 / cols;
            const cellHeight = 512 / rows;

            loadedCanvases.forEach((iconCanvas, i) => {
                const row = Math.floor(i / cols);
                const col = i % cols;
                ctx.drawImage(iconCanvas, col * cellWidth, row * cellHeight, cellWidth, cellHeight);
            });
        }

        const finalImg = new Image();
        finalImg.onload = () => {
            startImage(finalImg, 'Mezcla de iconos');
            setAiPanelOpen(false);

            // Cambiar a tab de búsqueda
            document.querySelector('.panel-tab[data-tab="search"]').click();
        };

        finalImg.src = canvas.toDataURL('image/png');
    } catch (error) {
        console.error('Error:', error);
        alert('Error al mezclar iconos');
    } finally {
        btnApplyMix.disabled = false;
        btnApplyMix.textContent = '✨ Crear Mezcla';
    }
});

// ===== PANEL LATERAL IA TOGGLE =====
const aiPanel = document.getElementById('aiPanel');
const aiPanelToggle = document.getElementById('aiPanelToggle');
const aiPanelClose = document.getElementById('aiPanelClose');

function setAiPanelOpen(open) {
    if (open) setLayersPanelOpen(false);
    if (open) {
        aiPanel.classList.add('open');
        aiPanelToggle.style.right = aiPanel.offsetWidth + 'px';
    } else {
        aiPanel.classList.remove('open');
        aiPanelToggle.style.right = '0';
    }
    aiPanelToggle.setAttribute('aria-expanded', String(open));
    syncZoomPosition();
}

aiPanelToggle.addEventListener('click', () => setAiPanelOpen(!aiPanel.classList.contains('open')));
aiPanelClose.addEventListener('click', () => setAiPanelOpen(false));

// Layers panel close button
// Layers panel close button
document.getElementById('layersPanelClose').addEventListener('click', () => {
    setLayersPanelOpen(false);
});

function setLayersPanelOpen(open) {
    if (open) setAiPanelOpen(false);
    if (open) {
        layersPanel.classList.add('open');
        layersPanelToggle.style.right = layersPanel.offsetWidth + 'px';
    } else {
        layersPanel.classList.remove('open');
        layersPanelToggle.style.right = '0';
    }
    layersPanelToggle.setAttribute('aria-expanded', String(open));
    syncZoomPosition();
}

function syncZoomPosition() {
    const layersW = layersPanel.classList.contains('open') ? layersPanel.offsetWidth : 0;
    const searchW = aiPanel.classList.contains('open') ? aiPanel.offsetWidth : 0;
    const rightOff = Math.max(layersW, searchW);

    // Actualizar posición de AiPanelToggle
    aiPanelToggle.style.right = rightOff + 'px';

    // Actualizar posición de LayersPanelToggle
    layersPanelToggle.style.right = rightOff + 'px';

    zoomControls.style.right = (30 + rightOff) + 'px';
    zoomControls.style.transition = 'right 0.35s ease';
}

// ===== ZOOM CONTROLS =====
function updateZoom(newZoom) {
    currentZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, newZoom));
    previewGrid.style.transform = `scale(${currentZoom})`;
    zoomLevel.value = Math.round(currentZoom * 100) + '%';
}
window.addEventListener('resize', syncZoomPosition);

zoomIn.addEventListener('click', () => {
    updateZoom(currentZoom + ZOOM_STEP);
});

zoomOut.addEventListener('click', () => {
    updateZoom(currentZoom - ZOOM_STEP);
});

zoomReset.addEventListener('click', () => {
    updateZoom(1);
});

// Zoom editable: parse manual input on Enter or blur
zoomLevel.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        const raw = zoomLevel.value.replace('%', '').trim();
        const parsed = parseFloat(raw);
        if (!isNaN(parsed) && parsed > 0) {
            updateZoom(parsed / 100);
        } else {
            zoomLevel.value = Math.round(currentZoom * 100) + '%';
        }
        zoomLevel.blur();
    }
});
zoomLevel.addEventListener('blur', () => {
    const raw = zoomLevel.value.replace('%', '').trim();
    const parsed = parseFloat(raw);
    if (!isNaN(parsed) && parsed > 0) {
        updateZoom(parsed / 100);
    } else {
        zoomLevel.value = Math.round(currentZoom * 100) + '%';
    }
});

// Zoom con rueda del mouse
previewArea.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -ZOOM_STEP * 0.8 : ZOOM_STEP * 0.8;
        updateZoom(currentZoom + delta);
    }
});

// Mostrar controles cuando hay imagen

// ===== SISTEMA DE CAPAS =====
const layersPanel = document.getElementById('layersPanel');
const layersPanelToggle = document.getElementById('layersPanelToggle');
const layersList = document.getElementById('layersList');
const addLayerBtn = document.getElementById('addLayer');
const duplicateLayerBtn = document.getElementById('duplicateLayer');
const deleteLayerBtn = document.getElementById('deleteLayer');

// Toggle panel
// Toggle panel
layersPanelToggle.addEventListener('click', () => {
    setLayersPanelOpen(!layersPanel.classList.contains('open'));
});

// Crear capa desde imagen actual
function makeLayer(img, name) {
    return {
        id: layerIdCounter++,
        name: name || `Capa ${layers.length + 1}`,
        image: img,
        baseImage: img,
        visible: true,
        opacity: 100,
        effects: {
            brightness: 0,
            contrast: 0,
            saturation: 0,
            opacity: 100,
            grayscale: false,
            sepia: false,
            invert: false
        }
    };
}

function createLayerFromImage(img, name = null) {
    const layer = makeLayer(img, name);
    layers.push(layer);
    return layer;
}

async function addCanvasLayer(canvas, name) {
    const version = imageLoadVersion;
    const img = await decodeImage(canvas.toDataURL());
    if (version !== imageLoadVersion) return;
    createLayerFromImage(img, name + ' ' + (layers.length + 1));
    activeLayerIndex = layers.length - 1;
    renderLayers();
    await composeLayers();
}

function commitLayerCanvas(canvas, effectName, isMask = false) {
    const layer = layers[activeLayerIndex];
    debouncedApplyEdits.flush();
    return queueLayerEdit(layer, async () => {
        const img = await decodeImage(canvas.toDataURL('image/png'));
        if (layers.includes(layer)) return updateActiveLayerImage(img, effectName, isMask, layer);
    });
}

function updateActiveLayerImage(img, effectName = null, isMask = false, layer = layers[activeLayerIndex]) {
    if (!layer) return Promise.resolve();
    layer.image = img;
    if (!isMask) layer.baseImage = img;
    if (effectName && !layer.name.includes('Efecto')) layer.name += ' + ' + effectName;
    renderLayers();
    return composeLayers();
}

const layerOpacity = document.getElementById('layerOpacity');
function syncLayerOpacity() {
    const opacity = layers[activeLayerIndex]?.effects.opacity ?? 100;
    layerOpacity.value = opacity;
    document.getElementById('layerOpacityVal').textContent = opacity;
}

layerOpacity.addEventListener('input', () => {
    const layer = layers[activeLayerIndex];
    if (!layer) return;
    layer.opacity = layer.effects.opacity = Number(layerOpacity.value);
    renderLayers();
    composeLayers();
});

// Renderizar lista de capas
function renderLayers() {
    syncLayerOpacity();
    deleteLayerBtn.disabled = layers.length <= 1;
    layersList.innerHTML = '';
    layers.forEach((layer, index) => {
        const item = document.createElement('div');
        item.className = 'layer-item' + (index === activeLayerIndex ? ' active' : '');

        // Botón de visibilidad a la izquierda
        const visBtn = document.createElement('button');
        visBtn.className = 'layer-control-btn layer-visibility';
        visBtn.textContent = layer.visible ? '👁️' : '👁️‍🗨️';
        visBtn.style.marginRight = '8px';
        visBtn.onclick = (e) => {
            e.stopPropagation();
            layer.visible = !layer.visible;
            renderLayers();
            composeLayers();
        };

        const preview = document.createElement('div');
        preview.className = 'layer-preview';
        const img = document.createElement('img');
        img.src = layer.mask ? layerPreviewURL(layer) : layer.image.src;
        preview.appendChild(img);

        const info = document.createElement('div');
        info.className = 'layer-info';

        const nameSpan = document.createElement('span');
        nameSpan.className = 'layer-name';
        nameSpan.textContent = layer.name;

        info.appendChild(nameSpan);

        // Efectos de capa
        const effects = document.createElement('div');
        effects.className = 'layer-effects';

        const createEffectRow = (label, key, min, max, value) => {
            const row = document.createElement('div');
            row.className = 'layer-effect-row';

            const lbl = document.createElement('label');
            lbl.textContent = label;

            const slider = document.createElement('input');
            slider.type = 'range';
            slider.min = min;
            slider.max = max;
            slider.value = value;

            const val = document.createElement('span');
            val.textContent = value;

            slider.oninput = () => {
                val.textContent = slider.value;
                layer.effects[key] = parseInt(slider.value);
                if (key === 'opacity') {
                    layer.opacity = layer.effects.opacity;
                    if (index === activeLayerIndex) syncLayerOpacity();
                }
                composeLayers();
            };

            row.appendChild(lbl);
            row.appendChild(slider);
            row.appendChild(val);
            return row;
        };

        effects.appendChild(createEffectRow('Brillo', 'brightness', -100, 100, layer.effects.brightness));
        effects.appendChild(createEffectRow('Contraste', 'contrast', -100, 100, layer.effects.contrast));
        effects.appendChild(createEffectRow('Saturación', 'saturation', -100, 100, layer.effects.saturation));
        effects.appendChild(createEffectRow('Opacidad', 'opacity', 0, 100, layer.effects.opacity));

        item.appendChild(visBtn);
        item.appendChild(preview);
        item.appendChild(info);
        item.appendChild(effects);

        // Drag and drop para reordenar
        item.draggable = true;
        item.dataset.index = index;

        item.ondragstart = (e) => {
            e.dataTransfer.effectAllowed = 'move';
            e.dataTransfer.setData('text/plain', index);
            e.dataTransfer.setData('application/x-layer-reorder', 'true'); // Identificador de reordenar capas
            item.classList.add('dragging');
        };

        item.ondragend = (e) => {
            item.classList.remove('dragging');
            document.querySelectorAll('.layer-item').forEach(el => el.classList.remove('drag-over'));
        };

        item.ondragover = (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            item.classList.add('drag-over');
        };

        item.ondragleave = (e) => {
            item.classList.remove('drag-over');
        };

        item.ondrop = (e) => {
            e.preventDefault();
            e.stopPropagation();
            item.classList.remove('drag-over');

            const fromIndex = parseInt(e.dataTransfer.getData('text/plain'));
            const toIndex = index;

            if (fromIndex !== toIndex) {
                // Reordenar array de capas
                const movedLayer = layers.splice(fromIndex, 1)[0];
                layers.splice(toIndex, 0, movedLayer);

                // Actualizar índice activo
                if (activeLayerIndex === fromIndex) {
                    activeLayerIndex = toIndex;
                } else if (fromIndex < activeLayerIndex && toIndex >= activeLayerIndex) {
                    activeLayerIndex--;
                } else if (fromIndex > activeLayerIndex && toIndex <= activeLayerIndex) {
                    activeLayerIndex++;
                }

                renderLayers();
                composeLayers();
            }
        };

        item.onclick = (e) => {
            // No activar si se está arrastrando
            if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
                activeLayerIndex = index;
                renderLayers();
            }
        };

        if (layer.mask) { const editMask = document.createElement('button'); editMask.className = 'layer-mask-button'; editMask.textContent = 'Fondo editable'; editMask.dataset.icon = 'wand'; editMask.onclick = event => { event.stopPropagation(); activeLayerIndex = index; btnBgRemoval.click(); }; item.append(editMask); }
        layersList.appendChild(item);
    });
}

function renderLayerStack(stack) {
    const canvas = document.createElement('canvas');
    const baseLayer = layers[0];
    canvas.width = baseLayer.image.width;
    canvas.height = baseLayer.image.height;
    const ctx = canvas.getContext('2d');

    // CRÍTICO: limpiar con transparencia total antes de componer
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    stack.forEach(layer => {
        if (!layer.visible) return;

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvas.width;
        tempCanvas.height = canvas.height;
        const tempCtx = tempCanvas.getContext('2d');

        // Limpiar el canvas temporal con transparencia
        tempCtx.clearRect(0, 0, tempCanvas.width, tempCanvas.height);
        tempCtx.drawImage(layer.mask ? maskedLayerCanvas(layer) : layer.image, 0, 0, canvas.width, canvas.height);

        // Aplicar efectos de la capa
        let imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const data = imageData.data;

        for (let i = 0; i < data.length; i += 4) {
            // Solo procesar píxeles no completamente transparentes
            if (data[i + 3] === 0) continue;

            let r = data[i];
            let g = data[i + 1];
            let b = data[i + 2];

            r += layer.effects.brightness * 2.55;
            g += layer.effects.brightness * 2.55;
            b += layer.effects.brightness * 2.55;

            const factor = (259 * (layer.effects.contrast + 255)) / (255 * (259 - layer.effects.contrast));
            r = factor * (r - 128) + 128;
            g = factor * (g - 128) + 128;
            b = factor * (b - 128) + 128;

            const gray = 0.2989 * r + 0.5870 * g + 0.1140 * b;
            const satFactor = (layer.effects.saturation + 100) / 100;
            r = gray + (r - gray) * satFactor;
            g = gray + (g - gray) * satFactor;
            b = gray + (b - gray) * satFactor;

            data[i] = Math.max(0, Math.min(255, r));
            data[i + 1] = Math.max(0, Math.min(255, g));
            data[i + 2] = Math.max(0, Math.min(255, b));
            // Preservar alpha original de la capa, modulado por opacidad
            data[i + 3] = Math.round(data[i + 3] * (layer.effects.opacity / 100));
        }

        tempCtx.putImageData(imageData, 0, 0);

        // Componer sobre el canvas principal respetando alpha
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.drawImage(tempCanvas, 0, 0);
    });

    return canvas;
}

function composeLayers() {
    const version = ++compositionVersion;
    if (!layers.length) return Promise.resolve();
    const canvas = renderLayerStack(layers);
    layerComposition = decodeImage(canvas.toDataURL()).then(img => {
        if (version !== compositionVersion) return;
        currentImage = img;
        if (!editorModal.classList.contains('active')) setupEditCanvas(img);
        captureHistorySoon();
        showPreview();
    });
    return layerComposition;
}

// Eventos de capas
addLayerBtn.addEventListener('click', () => {
    // Crear un modal para elegir el tipo de capa
    const modalHTML = `
    <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; z-index: 9999;" id="newLayerModal">
        <div style="background: rgba(30, 41, 59, 0.98); padding: 30px; border-radius: 16px; border: 2px solid #475569; min-width: 300px;">
            <h3 style="color: #e2e8f0; margin: 0 0 20px 0; font-size: 18px;">➕ Nueva Capa</h3>
            
            <div style="display: flex; flex-direction: column; gap: 12px;">
                <button id="newLayerFromImage" style="padding: 12px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
                    🖼️ Desde Imagen
                </button>
                <button id="newLayerColor" style="padding: 12px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
                    🎨 Capa de Color
                </button>
                <button id="newLayerTransparent" style="padding: 12px; background: rgba(71, 85, 105, 0.8); color: #cbd5e1; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
                    ⬜ Capa Transparente
                </button>
                <button id="cancelNewLayer" style="padding: 12px; background: rgba(220, 38, 38, 0.8); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">
                    ✕ Cancelar
                </button>
            </div>
        </div>
    </div>
`;

    document.body.insertAdjacentHTML('beforeend', modalHTML);
    const modal = document.getElementById('newLayerModal');

    document.getElementById('newLayerFromImage').onclick = () => {
        modal.remove();
        if (!currentImage) {
            alert('Carga una imagen primero');
            return;
        }
        createLayerFromImage(currentImage, `Capa ${layers.length + 1}`);
        activeLayerIndex = layers.length - 1;
        renderLayers();
        composeLayers();
    };

    document.getElementById('newLayerColor').onclick = () => {
        modal.remove();
        const color = prompt('Color de fondo (hex):', '#667eea');
        if (!color) return;

        // Crear canvas con color
        const size = layers.length > 0 ? layers[0].image.width : 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        trackEdit(addCanvasLayer(canvas, 'Color'));
    };

    document.getElementById('newLayerTransparent').onclick = () => {
        modal.remove();
        const size = layers.length > 0 ? layers[0].image.width : 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        // ── CORRECCIÓN: clearRect explícito garantiza transparencia real (alpha=0) ──
        const tCtx = canvas.getContext('2d');
        tCtx.clearRect(0, 0, size, size);

        trackEdit(addCanvasLayer(canvas, 'Transparente'));
    };

    document.getElementById('cancelNewLayer').onclick = () => {
        modal.remove();
    };
});

duplicateLayerBtn.addEventListener('click', () => {
    if (layers.length === 0 || activeLayerIndex < 0) return;
    const original = layers[activeLayerIndex];
    const duplicate = {
        id: layerIdCounter++,
        name: original.name + ' (copia)',
        image: original.image,
        baseImage: original.baseImage || original.image,
        mask: original.mask ? { ...original.mask } : null,
        visible: true,
        opacity: original.opacity,
        effects: JSON.parse(JSON.stringify(original.effects))
    };
    layers.splice(activeLayerIndex + 1, 0, duplicate);
    activeLayerIndex = activeLayerIndex + 1;
    renderLayers();
    composeLayers();
});

deleteLayerBtn.addEventListener('click', () => {
    if (layers.length <= 1 || !layers[activeLayerIndex]) return;
    saveToHistory();
    layers.splice(activeLayerIndex, 1);
    activeLayerIndex = Math.max(0, activeLayerIndex - 1);
    renderLayers();
    composeLayers();
});

async function mergeLayers(flatten = false) {
    const selected = flatten ? layers.filter(layer => layer.visible) : layers.slice(activeLayerIndex - 1, activeLayerIndex + 1);
    if (!selected.length || (!flatten && selected.length !== 2) || selected.some(layer => !layer.visible)) {
        setAppStatus(flatten ? 'Se necesita una capa visible.' : 'Selecciona una capa visible sobre otra visible.', true);
        return;
    }
    if (!await finishEdits()) return;
    if (!selected.every(layer => layers.includes(layer))) return;
    saveToHistory();
    const version = compositionVersion;
    const img = await decodeImage(renderLayerStack(selected).toDataURL());
    if (version !== compositionVersion) return;
    const first = selected[0];
    const name = flatten ? 'Composición' : selected.map(layer => layer.name).join(' + ');
    layers = layers.filter(layer => layer === first || !selected.includes(layer));
    activeLayerIndex = layers.indexOf(first);
    layers[activeLayerIndex] = makeLayer(img, name);
    originalImage = img;
    renderLayers();
    await composeLayers();
}

document.getElementById('mergeLayer').addEventListener('click', () => trackEdit(mergeLayers()));
document.getElementById('btnMergeLayers').addEventListener('click', () => trackEdit(mergeLayers(true)));
document.getElementById('btnDuplicateLayer').addEventListener('click', () => duplicateLayerBtn.click());

// ===== SELECTOR DE ÁREA PARA EFECTOS =====
// (Variables moved to top)

// Herramientas de selección
areaToolBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        areaToolBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        areaSelectorTool = btn.dataset.tool;
        toleranceControl.style.display = areaSelectorTool === 'magic' ? 'block' : 'none';
    });
});

toleranceSlider.addEventListener('input', (e) => {
    areaTolerance = parseInt(e.target.value);
    toleranceValue.textContent = areaTolerance;
});

// Sincronizar el select de efecto con el slider de valor
// (Variables moved to top)

const effectValueConfig = {
    saturate: { show: true, label: 'Saturación:', min: 50, max: 300, default: 150 },
    hueRotate: { show: true, label: 'Grados:', min: 0, max: 360, default: 180 },
    blur: { show: true, label: 'Intensidad:', min: 1, max: 20, default: 5 },
};

// ── Preview en tiempo real (var para hoisting - disponible desde el inicio del script) ──
var _previewTimeout = null;
function triggerAreaPreview() {
    clearTimeout(_previewTimeout);
    _previewTimeout = setTimeout(renderAreaPreview, 180);
}

function renderAreaPreview() {
    if (!areaSelectionData || !layers[activeLayerIndex]) return;
    const srcImg = layers[activeLayerIndex].image;
    const maxPrev = 200;
    const scale = Math.min(maxPrev / srcImg.width, maxPrev / srcImg.height, 1);

    const prevCanvas = document.getElementById('areaPreviewCanvas');
    if (!prevCanvas) return;
    prevCanvas.width = Math.round(srcImg.width * scale);
    prevCanvas.height = Math.round(srcImg.height * scale);
    const pCtx = prevCanvas.getContext('2d');
    pCtx.clearRect(0, 0, prevCanvas.width, prevCanvas.height);

    // Checkerboard background
    const cs = 8;
    for (let py = 0; py < prevCanvas.height; py += cs)
        for (let px = 0; px < prevCanvas.width; px += cs) {
            pCtx.fillStyle = ((px / cs + py / cs) % 2 === 0) ? '#334155' : '#1e293b';
            pCtx.fillRect(px, py, cs, cs);
        }

    const tmpC = document.createElement('canvas');
    tmpC.width = prevCanvas.width; tmpC.height = prevCanvas.height;
    const tmpCtx = tmpC.getContext('2d');
    tmpCtx.drawImage(srcImg, 0, 0, prevCanvas.width, prevCanvas.height);

    const sW = prevCanvas.width, sH = prevCanvas.height;
    const selScaleX = sW / areaSelectorCanvas.width;
    const selScaleY = sH / areaSelectorCanvas.height;
    const scaledMask = new Uint8Array(sW * sH);

    for (let sy = 0; sy < sH; sy++) {
        for (let sx = 0; sx < sW; sx++) {
            if (areaSelectionData.type === 'all') { scaledMask[sy * sW + sx] = 1; continue; }
            if (areaSelectionData.type === 'rectangle') {
                const mapX = sx / selScaleX, mapY = sy / selScaleY;
                if (mapX >= areaSelectionData.x && mapX <= areaSelectionData.x + areaSelectionData.width &&
                    mapY >= areaSelectionData.y && mapY <= areaSelectionData.y + areaSelectionData.height) scaledMask[sy * sW + sx] = 1;
            } else if (areaSelectionData.type === 'circle') {
                const mapX = sx / selScaleX, mapY = sy / selScaleY;
                if (Math.sqrt((mapX - areaSelectionData.x) ** 2 + (mapY - areaSelectionData.y) ** 2) <= areaSelectionData.radius) scaledMask[sy * sW + sx] = 1;
            } else if (areaSelectionData.type === 'magic' || areaSelectionData.type === 'free') {
                const mx = Math.min(Math.floor(sx / selScaleX), areaSelectorCanvas.width - 1);
                const my = Math.min(Math.floor(sy / selScaleY), areaSelectorCanvas.height - 1);
                if (areaSelectionData.mask[my * areaSelectorCanvas.width + mx]) scaledMask[sy * sW + sx] = 1;
            }
        }
    }

    const effectType = document.getElementById('areaEffectSelect').value;
    const effectValue = parseInt(document.getElementById('areaEffectValueSlider').value);

    const fxC = document.createElement('canvas'); fxC.width = sW; fxC.height = sH;
    const fxCtx2 = fxC.getContext('2d');
    fxCtx2.drawImage(srcImg, 0, 0, sW, sH);

    const filterMap = {
        grayscale: 'grayscale(1)', sepia: 'sepia(1)', invert: 'invert(1)',
        blur: `blur(${Math.round(effectValue / 4)}px)`,
        neon: 'saturate(3) hue-rotate(200deg) brightness(1.4)',
        chrome: 'grayscale(0.7) contrast(1.5) brightness(1.2)'
    };
    if (filterMap[effectType]) {
        fxCtx2.filter = filterMap[effectType];
        fxCtx2.clearRect(0, 0, sW, sH);
        fxCtx2.drawImage(srcImg, 0, 0, sW, sH);
        fxCtx2.filter = 'none';
    } else if (effectType === 'gradient2colors') {
        const g = fxCtx2.createLinearGradient(0, 0, sW, sH);
        g.addColorStop(0, '#667eea'); g.addColorStop(1, '#764ba2');
        fxCtx2.globalCompositeOperation = 'source-atop';
        fxCtx2.fillStyle = g; fxCtx2.fillRect(0, 0, sW, sH);
        fxCtx2.globalCompositeOperation = 'source-over';
    }

    const fxData = fxCtx2.getImageData(0, 0, sW, sH);
    const outData = tmpCtx.getImageData(0, 0, sW, sH);
    for (let pi = 0; pi < sW * sH; pi++) {
        if (scaledMask[pi]) {
            const i = pi * 4;
            outData.data[i] = fxData.data[i]; outData.data[i + 1] = fxData.data[i + 1];
            outData.data[i + 2] = fxData.data[i + 2]; outData.data[i + 3] = fxData.data[i + 3];
        }
    }
    tmpCtx.putImageData(outData, 0, 0);

    if (typeof getAreaExtraOpts === 'function' && typeof applyAreaExtras === 'function') {
        applyAreaExtras(tmpCtx, sW, sH, scaledMask, getAreaExtraOpts());
    }
    pCtx.drawImage(tmpC, 0, 0);
}

function syncEffectValueUI(type) {
    const config = effectValueConfig[type];
    if (config) {
        areaEffectValueRow.style.display = 'flex';
        areaEffectValueLabel.textContent = config.label;
        areaEffectValueSlider.min = config.min;
        areaEffectValueSlider.max = config.max;
        areaEffectValueSlider.value = config.default;
        areaEffectValueNum.textContent = config.default;
    } else {
        areaEffectValueRow.style.display = 'none';
    }
}

areaEffectSelect.addEventListener('change', () => {
    syncEffectValueUI(areaEffectSelect.value);
});

areaEffectValueSlider.addEventListener('input', () => {
    areaEffectValueNum.textContent = areaEffectValueSlider.value;
});

// Abrir selector de área
function openAreaSelector(effectType, effectValue) {
    // Si no hay capas, primero cargamos la imagen original en una capa
    if (layers.length === 0 && currentImage) {
        createLayerFromImage(currentImage, 'Capa 1');
        activeLayerIndex = 0;
        renderLayers();
        composeLayers();
    }

    if (layers.length === 0 || !layers[activeLayerIndex]) {
        alert('Por favor carga una imagen primero');
        return;
    }

    // Usar la imagen de la capa activa
    const activeLayerImage = layers[activeLayerIndex].image;

    // Sincronizar el select con el efecto enviado (desde botones ribbon)
    if (effectType && effectType !== 'manual') {
        areaEffectSelect.value = effectType;
    }
    syncEffectValueUI(areaEffectSelect.value);

    // No predefinir el efecto pendiente aquí; se lee al aplicar
    pendingEffect = null;
    areaSelectorOverlay.classList.add('active');
    zoomModalCanvas('areaSelectorOverlay', 0);

    // Configurar canvas
    const maxSize = 500;
    const scale = Math.min(maxSize / activeLayerImage.width, maxSize / activeLayerImage.height, 1);
    areaSelectorCanvas.width = activeLayerImage.width * scale;
    areaSelectorCanvas.height = activeLayerImage.height * scale;

    areaCtx = areaSelectorCanvas.getContext('2d');
    areaCtx.drawImage(activeLayerImage, 0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);

    areaSelectionData = null;
    setupAreaCanvasEvents();
}

// Eventos del canvas
function setupAreaCanvasEvents() {
    let freeDrawing = false;
    let freePoints = [];
    // Capturar la imagen de la capa activa al momento de abrir el selector
    const selectorLayerImage = (layers.length > 0 && layers[activeLayerIndex])
        ? layers[activeLayerIndex].image
        : currentImage;

    areaSelectorCanvas.onmousedown = (e) => {
        const rect = areaSelectorCanvas.getBoundingClientRect();
        const z = _modalZoom['areaSelectorOverlay'] || 1;
        const x = (e.clientX - rect.left) / z;
        const y = (e.clientY - rect.top) / z;

        if (areaSelectorTool === 'magic') {
            performMagicSelection(x, y);
        } else if (areaSelectorTool === 'all') {
            selectAllArea();
        } else if (areaSelectorTool === 'free') {
            freeDrawing = true;
            freePoints = [{ x, y }];
            // Redibujar imagen base de la capa activa
            areaCtx.drawImage(selectorLayerImage, 0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);
        } else {
            areaDrawStart = { x, y };
        }
    };

    areaSelectorCanvas.onmousemove = (e) => {
        const rect = areaSelectorCanvas.getBoundingClientRect();
        const z = _modalZoom['areaSelectorOverlay'] || 1;
        const x = (e.clientX - rect.left) / z;
        const y = (e.clientY - rect.top) / z;

        if (areaSelectorTool === 'free' && freeDrawing) {
            freePoints.push({ x, y });

            // Dibujar línea en tiempo real
            areaCtx.strokeStyle = '#667eea';
            areaCtx.lineWidth = 2;
            areaCtx.lineCap = 'round';
            areaCtx.lineJoin = 'round';

            if (freePoints.length > 1) {
                 const prev = freePoints[freePoints.length - 2];
                 areaCtx.beginPath();
                 areaCtx.moveTo(prev.x, prev.y);
                 areaCtx.lineTo(x, y);
                 areaCtx.stroke();
            }
            return;
        }

        if (!areaDrawStart) return;

        // Redibujar imagen de la capa activa (NO currentImage)
        areaCtx.drawImage(selectorLayerImage, 0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);

        // Dibujar selección
        areaCtx.strokeStyle = '#667eea';
        areaCtx.lineWidth = 2;
        areaCtx.setLineDash([5, 5]);

        if (areaSelectorTool === 'rectangle') {
            areaCtx.strokeRect(areaDrawStart.x, areaDrawStart.y, x - areaDrawStart.x, y - areaDrawStart.y);
        } else if (areaSelectorTool === 'circle') {
            const radius = Math.sqrt(Math.pow(x - areaDrawStart.x, 2) + Math.pow(y - areaDrawStart.y, 2));
            areaCtx.beginPath();
            areaCtx.arc(areaDrawStart.x, areaDrawStart.y, radius, 0, Math.PI * 2);
            areaCtx.stroke();
        }

        areaCtx.setLineDash([]);
    };

    areaSelectorCanvas.onmouseup = (e) => {
        if (areaSelectorTool === 'free' && freeDrawing) {
            freeDrawing = false;

            if (freePoints.length < 3) {
                freePoints = [];
                return;
            }

            // Cerrar el path y crear máscara
            const w = areaSelectorCanvas.width;
            const h = areaSelectorCanvas.height;
            const mask = new Array(w * h).fill(false);

            // Crear un canvas temporal para la máscara
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = w;
            tempCanvas.height = h;
            const tempCtx = tempCanvas.getContext('2d');

            // Dibujar el polígono cerrado
            tempCtx.fillStyle = 'white';
            tempCtx.beginPath();
            tempCtx.moveTo(freePoints[0].x, freePoints[0].y);
            for (let i = 1; i < freePoints.length; i++) {
                tempCtx.lineTo(freePoints[i].x, freePoints[i].y);
            }
            tempCtx.closePath();
            tempCtx.fill();

            // Extraer la máscara
            const imageData = tempCtx.getImageData(0, 0, w, h);
            const data = imageData.data;
            for (let i = 0; i < w * h; i++) {
                mask[i] = data[i * 4] > 0;
            }

            areaSelectionData = { type: 'free', mask: mask };
            triggerAreaPreview();

            // Redibujar con línea cerrada sobre imagen de la capa activa
            areaCtx.drawImage(selectorLayerImage, 0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);
            areaCtx.strokeStyle = '#667eea';
            areaCtx.lineWidth = 2;
            areaCtx.setLineDash([5, 5]);
            areaCtx.beginPath();
            areaCtx.moveTo(freePoints[0].x, freePoints[0].y);
            for (let i = 1; i < freePoints.length; i++) {
                areaCtx.lineTo(freePoints[i].x, freePoints[i].y);
            }
            areaCtx.closePath();
            areaCtx.stroke();
            areaCtx.setLineDash([]);

            freePoints = [];
            return;
        }

        if (!areaDrawStart) return;

        const rect = areaSelectorCanvas.getBoundingClientRect();
        const z = _modalZoom['areaSelectorOverlay'] || 1;
        const x = (e.clientX - rect.left) / z;
        const y = (e.clientY - rect.top) / z;

        if (areaSelectorTool === 'rectangle') {
            areaSelectionData = {
                type: 'rectangle',
                x: Math.min(areaDrawStart.x, x),
                y: Math.min(areaDrawStart.y, y),
                width: Math.abs(x - areaDrawStart.x),
                height: Math.abs(y - areaDrawStart.y)
            };
        } else if (areaSelectorTool === 'circle') {
            const radius = Math.sqrt(Math.pow(x - areaDrawStart.x, 2) + Math.pow(y - areaDrawStart.y, 2));
            areaSelectionData = {
                type: 'circle',
                x: areaDrawStart.x,
                y: areaDrawStart.y,
                radius: radius
            };
        }

        areaDrawStart = null;
        triggerAreaPreview();
    };
}

// Magic selection (similar a varita mágica)
function performMagicSelection(x, y) {
    const imageData = areaCtx.getImageData(0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);
    const data = imageData.data;
    const w = areaSelectorCanvas.width;
    const h = areaSelectorCanvas.height;

    const startX = Math.floor(x);
    const startY = Math.floor(y);
    const pixelIndex = (startY * w + startX) * 4;

    const targetR = data[pixelIndex];
    const targetG = data[pixelIndex + 1];
    const targetB = data[pixelIndex + 2];
    const targetA = data[pixelIndex + 3];

    // Umbral de color: más generoso para fondos claros/blancos
    const thresh = areaTolerance * 7;

    // Detectar si el pixel clickeado es parte de un fondo claro/blanco/transparente
    const brightness = (targetR * 0.299 + targetG * 0.587 + targetB * 0.114);
    const isLightBg = (brightness > 200 && targetA > 10) || targetA < 30;

    const mask = new Uint8Array(w * h); // 0=fuera, 1=dentro

    function colorDiff(i) {
        const dr = data[i] - targetR;
        const dg = data[i + 1] - targetG;
        const db = data[i + 2] - targetB;
        const da = data[i + 3] - targetA;
        return Math.abs(dr) + Math.abs(dg) + Math.abs(db) + Math.abs(da) * 0.5;
    }

    if (isLightBg) {
        // ── MODO FONDO GLOBAL ──────────────────────────────────────────
        // Para fondos claros/blancos/transparentes: selección global
        // Selecciona TODOS los píxeles similares al color clickeado,
        // sin importar si están conectados (cubre fondos separados por el ícono).
        // También incluye píxeles muy transparentes (alpha < 30).
        for (let idx = 0; idx < w * h; idx++) {
            const i = idx * 4;
            const a = data[i + 3];
            if (a < 30) {
                // Píxel casi transparente → siempre es "fondo"
                mask[idx] = 1;
            } else {
                const bright = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
                if (colorDiff(i) <= thresh || (isLightBg && bright > 220 - areaTolerance)) {
                    mask[idx] = 1;
                }
            }
        }
    } else {
        // ── MODO CONECTADO (BFS) ─────────────────────────────────────
        // Para colores del ícono: flood fill conectado estándar.
        // Más preciso para seleccionar zonas de color específicas.
        const visited = new Uint8Array(w * h);
        const queue = [startY * w + startX];
        visited[startY * w + startX] = 1;

        while (queue.length > 0) {
            const idx = queue.pop();
            const i = idx * 4;

            if (colorDiff(i) > thresh) continue;

            mask[idx] = 1;
            const px = idx % w;
            const py = Math.floor(idx / w);

            const neighbors = [
                py > 0 ? idx - w : -1,
                py < h - 1 ? idx + w : -1,
                px > 0 ? idx - 1 : -1,
                px < w - 1 ? idx + 1 : -1,
            ];
            for (const n of neighbors) {
                if (n >= 0 && !visited[n]) {
                    visited[n] = 1;
                    queue.push(n);
                }
            }
        }
    }

    // Convertir Uint8Array a Array booleano para compatibilidad con el resto del código
    const maskBool = new Array(w * h);
    for (let i = 0; i < mask.length; i++) maskBool[i] = mask[i] === 1;

    areaSelectionData = { type: 'magic', mask: maskBool };
    triggerAreaPreview();

    // Restaurar imagen original y dibujar visualización de la selección encima
    const _srcImg = (layers.length > 0 && layers[activeLayerIndex]) ? layers[activeLayerIndex].image : null;
    if (_srcImg) {
        areaCtx.drawImage(_srcImg, 0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);
    }
    const freshData = areaCtx.getImageData(0, 0, w, h);
    const fd = freshData.data;
    for (let idx = 0; idx < w * h; idx++) {
        if (maskBool[idx]) {
            const i = idx * 4;
            // Overlay azul semitransparente sobre el área seleccionada
            fd[i] = Math.min(255, fd[i] * 0.5 + 100);
            fd[i + 1] = Math.min(255, fd[i + 1] * 0.5 + 120);
            fd[i + 2] = Math.min(255, fd[i + 2] * 0.5 + 220);
            fd[i + 3] = Math.max(80, fd[i + 3]); // mínimo alpha para ver el overlay
        }
    }
    areaCtx.putImageData(freshData, 0, 0);

    // Borde punteado alrededor del canvas como indicador
    areaCtx.strokeStyle = '#667eea';
    areaCtx.lineWidth = 2;
    areaCtx.setLineDash([4, 4]);
    areaCtx.strokeRect(1, 1, w - 2, h - 2);
    areaCtx.setLineDash([]);
}

// Seleccionar todo
function selectAllArea() {
    areaSelectionData = { type: 'all' };
    triggerAreaPreview();
    areaCtx.strokeStyle = '#667eea';
    areaCtx.lineWidth = 3;
    areaCtx.setLineDash([5, 5]);
    areaCtx.strokeRect(0, 0, areaSelectorCanvas.width, areaSelectorCanvas.height);
    areaCtx.setLineDash([]);
}

// Aplicar efecto al área seleccionada
applyAreaSelector.addEventListener('click', () => {
    if (!areaSelectionData) {
        alert('Selecciona un área primero');
        return;
    }

    if (layers.length === 0 || !layers[activeLayerIndex]) {
        alert('No hay capa activa');
        return;
    }

    // Leer el efecto del select en el momento de aplicar
    const effectType = areaEffectSelect.value;
    const effectValue = parseInt(areaEffectValueSlider.value);
    pendingEffect = { type: effectType, value: effectValue };

    saveToHistory(); // Guardar estado antes de aplicar

    const activeLayerImage = layers[activeLayerIndex].image;

    // Canvas de trabajo con la imagen original de la capa
    const canvas = document.createElement('canvas');
    canvas.width = activeLayerImage.width;
    canvas.height = activeLayerImage.height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(activeLayerImage, 0, 0);

    // Factores de escala entre canvas del selector y canvas real
    const scaleX = canvas.width / areaSelectorCanvas.width;
    const scaleY = canvas.height / areaSelectorCanvas.height;

    // Función que determina si un píxel (x,y) está en la selección
    function isInSelection(x, y) {
        if (areaSelectionData.type === 'all') {
            return true;
        } else if (areaSelectionData.type === 'magic' || areaSelectionData.type === 'free') {
            const mx = Math.min(Math.floor(x / scaleX), areaSelectorCanvas.width - 1);
            const my = Math.min(Math.floor(y / scaleY), areaSelectorCanvas.height - 1);
            const mi = my * areaSelectorCanvas.width + mx;
            return areaSelectionData.mask[mi] === true;
        } else if (areaSelectionData.type === 'rectangle') {
            const sx = x / scaleX;
            const sy = y / scaleY;
            return sx >= areaSelectionData.x && sx <= areaSelectionData.x + areaSelectionData.width &&
                sy >= areaSelectionData.y && sy <= areaSelectionData.y + areaSelectionData.height;
        } else if (areaSelectionData.type === 'circle') {
            const sx = x / scaleX;
            const sy = y / scaleY;
            const dist = Math.sqrt(Math.pow(sx - areaSelectionData.x, 2) + Math.pow(sy - areaSelectionData.y, 2));
            return dist <= areaSelectionData.radius;
        }
        return false;
    }

    // ── Efectos simples (pixel-a-pixel) ──
    const simpleEffects = ['brightness', 'grayscale', 'sepia', 'invert', 'saturate', 'hueRotate', 'manual'];
    const convolutionEffects = ['blur', 'sharpen', 'edgeDetect'];
    const complexEffects = ['gradient2colors', 'gradientRadial', 'glass', 'neon', 'glitch', 'pixelate', 'chrome', 'outline', 'extrude3d', 'isometric3d', 'shadow3d'];

    if (simpleEffects.includes(pendingEffect.type)) {
        let imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                const i = (y * canvas.width + x) * 4;
                const inSel = isInSelection(x, y);

                if (inSel) {
                    let r = data[i];
                    let g = data[i + 1];
                    let b = data[i + 2];

                    if (pendingEffect.type === 'brightness') {
                        r += pendingEffect.value * 2.55;
                        g += pendingEffect.value * 2.55;
                        b += pendingEffect.value * 2.55;
                    } else if (pendingEffect.type === 'grayscale') {
                        const gray = 0.2989 * r + 0.5870 * g + 0.1140 * b;
                        r = g = b = gray;
                    } else if (pendingEffect.type === 'sepia') {
                        const tr = 0.393 * r + 0.769 * g + 0.189 * b;
                        const tg = 0.349 * r + 0.686 * g + 0.168 * b;
                        const tb = 0.272 * r + 0.534 * g + 0.131 * b;
                        r = tr; g = tg; b = tb;
                    } else if (pendingEffect.type === 'invert') {
                        r = 255 - r;
                        g = 255 - g;
                        b = 255 - b;
                    } else if (pendingEffect.type === 'saturate') {
                        const gray = 0.2989 * r + 0.5870 * g + 0.1140 * b;
                        const satFactor = pendingEffect.value / 100;
                        r = gray + (r - gray) * satFactor;
                        g = gray + (g - gray) * satFactor;
                        b = gray + (b - gray) * satFactor;
                    } else if (pendingEffect.type === 'hueRotate') {
                        const [h, s, l] = rgbToHsl(r, g, b);
                        const newH = (h + pendingEffect.value) % 360;
                        const [nr, ng, nb] = hslToRgb(newH, s, l);
                        r = nr; g = ng; b = nb;
                    }
                    // 'manual': mantener píxel tal cual, solo hacer transparente lo que NO está seleccionado

                    data[i] = Math.max(0, Math.min(255, r));
                    data[i + 1] = Math.max(0, Math.min(255, g));
                    data[i + 2] = Math.max(0, Math.min(255, b));
                } else if (pendingEffect.type === 'manual') {
                    data[i + 3] = 0; // Transparente fuera de la selección
                }
            }
        }
        ctx.putImageData(imageData, 0, 0);

    } else if (convolutionEffects.includes(pendingEffect.type)) {
        // Para efectos de convolución: calcular sobre una copia original y
        // pegar solo los píxeles seleccionados al resultado final
        const originalData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const srcData = new Uint8ClampedArray(originalData.data); // copia inmutable
        const outData = originalData.data; // se modifica in-place

        let kernel, kernelWeight;
        if (pendingEffect.type === 'blur') {
            const size = Math.max(3, pendingEffect.value || 5);
            kernel = new Array(size * size).fill(1);
            kernelWeight = size * size;
        } else if (pendingEffect.type === 'sharpen') {
            kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
            kernelWeight = 1;
        } else if (pendingEffect.type === 'edgeDetect') {
            kernel = [-1, -1, -1, -1, 8, -1, -1, -1, -1];
            kernelWeight = 1;
        }

        const kSize = Math.round(Math.sqrt(kernel.length));
        const kHalf = Math.floor(kSize / 2);

        for (let y = 0; y < canvas.height; y++) {
            for (let x = 0; x < canvas.width; x++) {
                if (!isInSelection(x, y)) continue; // Solo procesar píxeles en la selección

                const i = (y * canvas.width + x) * 4;
                let r = 0, g = 0, b = 0;

                for (let ky = 0; ky < kSize; ky++) {
                    for (let kx = 0; kx < kSize; kx++) {
                        const py = y + ky - kHalf;
                        const px = x + kx - kHalf;
                        if (py >= 0 && py < canvas.height && px >= 0 && px < canvas.width) {
                            const pi = (py * canvas.width + px) * 4;
                            const ki = ky * kSize + kx;
                            r += srcData[pi] * kernel[ki];
                            g += srcData[pi + 1] * kernel[ki];
                            b += srcData[pi + 2] * kernel[ki];
                        }
                    }
                }

                outData[i] = Math.max(0, Math.min(255, r / kernelWeight));
                outData[i + 1] = Math.max(0, Math.min(255, g / kernelWeight));
                outData[i + 2] = Math.max(0, Math.min(255, b / kernelWeight));
                // alpha se mantiene igual
            }
        }
        ctx.putImageData(originalData, 0, 0);

    } else if (complexEffects.includes(pendingEffect.type)) {
        // ══════════════════════════════════════════════════════════════════
        // ENFOQUE DEFINITIVO PARA EFECTOS COMPLEJOS EN ÁREA SELECCIONADA
        // 
        // Estrategia de 3 canvases:
        //   1. fxCanvas  → efecto aplicado sobre la imagen COMPLETA
        //   2. maskCanvas → máscara en blanco (área) / negro (fuera)
        //   3. resultado → composición pixel-a-pixel en ctx:
        //                  dentro del área  → píxel de fxCanvas
        //                  fuera del área   → píxel original (ctx ya lo tiene)
        // ══════════════════════════════════════════════════════════════════

        // --- Paso 1: Construir máscara booleana en memoria ---
        // selMask[i] = true si el píxel i (en coordenadas de canvas real) está seleccionado
        const selW = canvas.width;
        const selH = canvas.height;
        const selMask = new Uint8Array(selW * selH); // 0=fuera, 1=dentro

        if (areaSelectionData.type === 'all') {
            selMask.fill(1);
        } else if (areaSelectionData.type === 'rectangle') {
            const rx1 = Math.round(areaSelectionData.x * scaleX);
            const ry1 = Math.round(areaSelectionData.y * scaleY);
            const rx2 = Math.round((areaSelectionData.x + areaSelectionData.width) * scaleX);
            const ry2 = Math.round((areaSelectionData.y + areaSelectionData.height) * scaleY);
            for (let sy = 0; sy < selH; sy++) {
                for (let sx = 0; sx < selW; sx++) {
                    if (sx >= rx1 && sx <= rx2 && sy >= ry1 && sy <= ry2) {
                        selMask[sy * selW + sx] = 1;
                    }
                }
            }
        } else if (areaSelectionData.type === 'circle') {
            const cxR = areaSelectionData.x * scaleX;
            const cyR = areaSelectionData.y * scaleY;
            const rR = areaSelectionData.radius * scaleX;
            for (let sy = 0; sy < selH; sy++) {
                for (let sx = 0; sx < selW; sx++) {
                    const dist = Math.sqrt((sx - cxR) ** 2 + (sy - cyR) ** 2);
                    if (dist <= rR) selMask[sy * selW + sx] = 1;
                }
            }
        } else if (areaSelectionData.type === 'magic' || areaSelectionData.type === 'free') {
            for (let sy = 0; sy < selH; sy++) {
                for (let sx = 0; sx < selW; sx++) {
                    const mx = Math.min(Math.floor(sx / scaleX), areaSelectorCanvas.width - 1);
                    const my = Math.min(Math.floor(sy / scaleY), areaSelectorCanvas.height - 1);
                    if (areaSelectionData.mask[my * areaSelectorCanvas.width + mx]) {
                        selMask[sy * selW + sx] = 1;
                    }
                }
            }
        }

        // --- Paso 2: Generar el efecto completo sobre toda la imagen en fxCanvas ---
        const fxCanvas = document.createElement('canvas');
        fxCanvas.width = canvas.width;
        fxCanvas.height = canvas.height;
        const fxCtx = fxCanvas.getContext('2d');
        fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
        fxCtx.drawImage(activeLayerImage, 0, 0);

        const type = pendingEffect.type;
        if (type === 'gradient2colors') {
            const g = fxCtx.createLinearGradient(0, 0, fxCanvas.width, fxCanvas.height);
            g.addColorStop(0, '#667eea'); g.addColorStop(1, '#764ba2');
            fxCtx.globalCompositeOperation = 'source-atop';
            fxCtx.fillStyle = g; fxCtx.fillRect(0, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'gradientRadial') {
            const cx = fxCanvas.width / 2, cy = fxCanvas.height / 2;
            const g = fxCtx.createRadialGradient(cx, cy, 0, cx, cy, Math.min(cx, cy));
            g.addColorStop(0, '#f093fb'); g.addColorStop(1, '#4facfe');
            fxCtx.globalCompositeOperation = 'source-atop';
            fxCtx.fillStyle = g; fxCtx.fillRect(0, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'glass') {
            fxCtx.globalCompositeOperation = 'source-atop';
            const g = fxCtx.createLinearGradient(0, 0, fxCanvas.width, fxCanvas.height);
            g.addColorStop(0, 'rgba(255,255,255,0.35)'); g.addColorStop(0.5, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0.05)');
            fxCtx.fillStyle = g; fxCtx.fillRect(0, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'neon') {
            fxCtx.globalCompositeOperation = 'source-atop';
            fxCtx.shadowColor = '#00ffff'; fxCtx.shadowBlur = 20;
            const g = fxCtx.createLinearGradient(0, 0, fxCanvas.width, 0);
            g.addColorStop(0, '#ff00ff'); g.addColorStop(0.5, '#00ffff'); g.addColorStop(1, '#ff00ff');
            fxCtx.fillStyle = g; fxCtx.fillRect(0, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'glitch') {
            for (let gi = 0; gi < 8; gi++) {
                const gy = Math.random() * fxCanvas.height, gh = Math.random() * 20 + 2, gx = (Math.random() - 0.5) * 20;
                fxCtx.drawImage(activeLayerImage, 0, gy, fxCanvas.width, gh, gx, gy, fxCanvas.width, gh);
            }
            fxCtx.globalCompositeOperation = 'screen';
            fxCtx.fillStyle = 'rgba(255,0,0,0.15)'; fxCtx.fillRect(-4, 0, fxCanvas.width, fxCanvas.height);
            fxCtx.fillStyle = 'rgba(0,255,255,0.15)'; fxCtx.fillRect(4, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'pixelate') {
            const ps = Math.max(4, Math.floor(fxCanvas.width / 40));
            const sm = document.createElement('canvas');
            sm.width = Math.ceil(fxCanvas.width / ps); sm.height = Math.ceil(fxCanvas.height / ps);
            sm.getContext('2d').drawImage(activeLayerImage, 0, 0, sm.width, sm.height);
            fxCtx.imageSmoothingEnabled = false;
            fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
            fxCtx.drawImage(sm, 0, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'chrome') {
            fxCtx.globalCompositeOperation = 'source-atop';
            const g = fxCtx.createLinearGradient(0, 0, 0, fxCanvas.height);
            g.addColorStop(0, '#e8e8e8'); g.addColorStop(0.25, '#a0a0a0'); g.addColorStop(0.5, '#f0f0f0'); g.addColorStop(0.75, '#808080'); g.addColorStop(1, '#d0d0d0');
            fxCtx.fillStyle = g; fxCtx.fillRect(0, 0, fxCanvas.width, fxCanvas.height);
        } else if (type === 'outline') {
            const dirs = [[3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, 3], [3, -3], [-3, -3]];
            fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
            dirs.forEach(([dx, dy]) => { fxCtx.drawImage(activeLayerImage, dx, dy); });
            fxCtx.globalCompositeOperation = 'source-in';
            fxCtx.fillStyle = '#000'; fxCtx.fillRect(0, 0, fxCanvas.width, fxCanvas.height);
            fxCtx.globalCompositeOperation = 'source-over';
            fxCtx.drawImage(activeLayerImage, 0, 0);
        } else if (type === 'extrude3d') {
            fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
            for (let d = 8; d > 0; d--) { fxCtx.globalAlpha = 0.2; fxCtx.drawImage(activeLayerImage, -d * 2, -d * 2); }
            fxCtx.globalAlpha = 1; fxCtx.drawImage(activeLayerImage, 0, 0);
        } else if (type === 'isometric3d') {
            fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
            fxCtx.save();
            fxCtx.translate(fxCanvas.width / 2, fxCanvas.height / 2);
            fxCtx.scale(1, 0.5); fxCtx.rotate(Math.PI / 4);
            fxCtx.drawImage(activeLayerImage, -activeLayerImage.width / 2, -activeLayerImage.height / 2);
            fxCtx.restore();
        } else if (type === 'shadow3d') {
            fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
            fxCtx.shadowColor = 'rgba(0,0,0,0.6)'; fxCtx.shadowBlur = 20; fxCtx.shadowOffsetX = 8; fxCtx.shadowOffsetY = 8;
            fxCtx.drawImage(activeLayerImage, 0, 0); fxCtx.shadowColor = 'transparent';
        }
        fxCtx.globalCompositeOperation = 'source-over';
        fxCtx.globalAlpha = 1;

        // --- Paso 3: Mezcla píxel a píxel usando selMask ---
        // origData = imagen original, fxData = imagen con efecto
        // Para cada píxel: si selMask=1 → usar fxData, si selMask=0 → mantener origData
        const origData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const fxData = fxCtx.getImageData(0, 0, fxCanvas.width, fxCanvas.height);
        const outData = origData; // modificamos in-place

        for (let pi = 0; pi < selW * selH; pi++) {
            if (selMask[pi] === 1) {
                const i = pi * 4;
                outData.data[i] = fxData.data[i];
                outData.data[i + 1] = fxData.data[i + 1];
                outData.data[i + 2] = fxData.data[i + 2];
                outData.data[i + 3] = fxData.data[i + 3];
            }
            // selMask=0 → los datos de origData ya están correctos, no tocamos
        }
        ctx.putImageData(outData, 0, 0);

        // ── Aplicar extras (sombra y borde) ──
        const extraOpts = getAreaExtraOpts();
        applyAreaExtras(ctx, canvas.width, canvas.height, selMask, extraOpts);
    }

    commitLayerCanvas(canvas);
    layersPanel.classList.add('open');
    areaSelectorOverlay.classList.remove('active');
    pendingEffect = null;
    areaSelectionData = null;
});

cancelAreaSelector.addEventListener('click', () => {
    areaSelectorOverlay.classList.remove('active');
    pendingEffect = null;
    areaSelectionData = null;
});

// ── Controles de Sombra y Borde en el área selector ──────────────────

// Toggle collapsed sections
function initAreaOptToggle(checkboxId, sectionId) {
    const cb = document.getElementById(checkboxId);
    const sec = document.getElementById(sectionId);
    function refresh() { sec.classList.toggle('collapsed', !cb.checked); triggerAreaPreview(); }
    cb.addEventListener('change', refresh);
    refresh();
}
initAreaOptToggle('areaShadowEnabled', 'areaShadowSection');
initAreaOptToggle('areaBorderEnabled', 'areaBorderSection');

// Live-update number labels
function linkSliderLabel(sliderId, labelId, suffix) {
    const sl = document.getElementById(sliderId);
    const lb = document.getElementById(labelId);
    sl.addEventListener('input', () => { lb.textContent = sl.value + (suffix || ''); triggerAreaPreview(); });
}
linkSliderLabel('areaShadowOpacity', 'areaShadowOpacityVal', '%');
linkSliderLabel('areaShadowBlur', 'areaShadowBlurVal', '');
linkSliderLabel('areaShadowX', 'areaShadowXVal', '');
linkSliderLabel('areaShadowY', 'areaShadowYVal', '');
linkSliderLabel('areaShadowSpread', 'areaShadowSpreadVal', '');
linkSliderLabel('areaBorderWidth', 'areaBorderWidthVal', '');
linkSliderLabel('areaBorderOpacity', 'areaBorderOpacityVal', '%');
document.getElementById('areaShadowColor').addEventListener('input', triggerAreaPreview);
document.getElementById('areaBorderColor').addEventListener('input', triggerAreaPreview);
document.getElementById('areaBorderStyle').addEventListener('change', triggerAreaPreview);
document.getElementById('areaBorderPosition').addEventListener('change', triggerAreaPreview);
document.getElementById('areaEffectSelect').addEventListener('change', triggerAreaPreview);
document.getElementById('areaEffectValueSlider').addEventListener('input', triggerAreaPreview);

// Helper: reads all shadow/border options
function getAreaExtraOpts() {
    return {
        shadow: {
            enabled: document.getElementById('areaShadowEnabled').checked,
            color: document.getElementById('areaShadowColor').value,
            opacity: parseInt(document.getElementById('areaShadowOpacity').value),
            blur: parseInt(document.getElementById('areaShadowBlur').value),
            x: parseInt(document.getElementById('areaShadowX').value),
            y: parseInt(document.getElementById('areaShadowY').value),
            spread: parseInt(document.getElementById('areaShadowSpread').value),
        },
        border: {
            enabled: document.getElementById('areaBorderEnabled').checked,
            color: document.getElementById('areaBorderColor').value,
            width: parseInt(document.getElementById('areaBorderWidth').value),
            style: document.getElementById('areaBorderStyle').value,
            position: document.getElementById('areaBorderPosition').value,
            opacity: parseInt(document.getElementById('areaBorderOpacity').value),
        }
    };
}

// Apply shadow + border extras onto a canvas ctx using a selMask
function applyAreaExtras(ctx, canvasW, canvasH, selMask, opts) {
    if (opts.shadow.enabled) {
        const hex = opts.shadow.color;
        const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
        const alpha = opts.shadow.opacity / 100;
        // Create a shape canvas from the mask for the shadow
        const shapeC = document.createElement('canvas');
        shapeC.width = canvasW; shapeC.height = canvasH;
        const shapeCtx = shapeC.getContext('2d');
        const sId = shapeCtx.getImageData(0, 0, canvasW, canvasH);
        for (let pi = 0; pi < selMask.length; pi++) {
            if (selMask[pi]) { sId.data[pi * 4] = 255; sId.data[pi * 4 + 1] = 255; sId.data[pi * 4 + 2] = 255; sId.data[pi * 4 + 3] = 255; }
        }
        shapeCtx.putImageData(sId, 0, 0);
        // Spread: dilate via shadow on itself
        const spread = opts.shadow.spread;
        const tmp = document.createElement('canvas'); tmp.width = canvasW; tmp.height = canvasH;
        const tCtx = tmp.getContext('2d');
        tCtx.shadowColor = `rgba(${r},${g},${b},${alpha})`;
        tCtx.shadowBlur = opts.shadow.blur + spread * 2;
        tCtx.shadowOffsetX = opts.shadow.x;
        tCtx.shadowOffsetY = opts.shadow.y;
        tCtx.drawImage(shapeC, 0, 0);
        // Draw shadow under
        const savedGCO = ctx.globalCompositeOperation;
        ctx.globalCompositeOperation = 'destination-over';
        ctx.drawImage(tmp, 0, 0);
        ctx.globalCompositeOperation = savedGCO;
    }

    if (opts.border.enabled) {
        const hex = opts.border.color;
        const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
        const alpha = opts.border.opacity / 100;
        const bw = opts.border.width;
        const pos = opts.border.position;
        const style = opts.border.style;

        // Build the border by rendering the mask outline
        const shapeC = document.createElement('canvas');
        shapeC.width = canvasW; shapeC.height = canvasH;
        const shapeCtx = shapeC.getContext('2d');
        // Draw mask as filled shape
        const sId = shapeCtx.getImageData(0, 0, canvasW, canvasH);
        for (let pi = 0; pi < selMask.length; pi++) {
            if (selMask[pi]) { sId.data[pi * 4 + 3] = 255; }
        }
        shapeCtx.putImageData(sId, 0, 0);

        // Use shadow trick to create border outline
        const borderC = document.createElement('canvas');
        borderC.width = canvasW; borderC.height = canvasH;
        const bCtx = borderC.getContext('2d');
        const drawW = pos === 'inside' ? bw * 2 : pos === 'outside' ? bw * 2 : bw;
        // Draw offset copies to simulate dashed/dotted border
        if (style === 'solid' || style === 'double') {
            bCtx.shadowColor = `rgba(${r},${g},${b},${alpha})`;
            bCtx.shadowBlur = 0;
            const offsets = generateBorderOffsets(bw, style === 'double');
            offsets.forEach(([dx, dy]) => { bCtx.shadowOffsetX = dx; bCtx.shadowOffsetY = dy; bCtx.drawImage(shapeC, 0, 0); });
        } else {
            // dashed / dotted: render as a continuous thick border then add gaps
            bCtx.shadowColor = `rgba(${r},${g},${b},${alpha})`;
            bCtx.shadowBlur = 0;
            generateBorderOffsets(bw, false).forEach(([dx, dy]) => { bCtx.shadowOffsetX = dx; bCtx.shadowOffsetY = dy; bCtx.drawImage(shapeC, 0, 0); });
        }
        // Clip to appropriate region
        if (pos === 'inside') {
            bCtx.globalCompositeOperation = 'destination-in';
            bCtx.drawImage(shapeC, 0, 0);
        } else if (pos === 'outside') {
            bCtx.globalCompositeOperation = 'destination-out';
            bCtx.drawImage(shapeC, 0, 0);
        }
        bCtx.globalCompositeOperation = 'source-over';
        ctx.drawImage(borderC, 0, 0);
    }
}

function generateBorderOffsets(bw, doubled) {
    const offsets = [];
    const steps = Math.max(8, bw * 4);
    for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        offsets.push([Math.round(Math.cos(a) * bw), Math.round(Math.sin(a) * bw)]);
        if (doubled) offsets.push([Math.round(Math.cos(a) * bw * 1.8), Math.round(Math.sin(a) * bw * 1.8)]);
    }
    return offsets;
}

document.getElementById('areaPreviewBtn').addEventListener('click', renderAreaPreview);

// Botón para abrir el selector de área manualmente
const btnAreaSelector = document.getElementById('btnAreaSelector');
if (btnAreaSelector) {
    btnAreaSelector.addEventListener('click', () => {
        if (!currentImage) {
            alert('Por favor carga una imagen primero');
            return;
        }
        openAreaSelector('manual', null);
    });
}

// Modificar los botones de efectos para usar el selector de área
grayscale.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }
    openAreaSelector('grayscale', null);
});

sepia.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }
    openAreaSelector('sepia', null);
});

invert.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }
    openAreaSelector('invert', null);
});

// Nuevos efectos de filtros de color
document.getElementById('effectSaturate')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) { alert('Por favor carga una imagen primero'); return; }
    openAreaSelector('saturate', null);
});

document.getElementById('effectHueRotate')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) { alert('Por favor carga una imagen primero'); return; }
    openAreaSelector('hueRotate', null);
});

// Nuevos efectos de desenfoque
document.getElementById('effectBlur')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) { alert('Por favor carga una imagen primero'); return; }
    openAreaSelector('blur', null);
});

document.getElementById('effectSharpen')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) { alert('Por favor carga una imagen primero'); return; }
    openAreaSelector('sharpen', null);
});

document.getElementById('effectEdgeDetect')?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!currentImage) { alert('Por favor carga una imagen primero'); return; }
    openAreaSelector('edgeDetect', null);
});


// ===== FILTROS COLAPSABLES =====
let _filtersOpen = true;

function updateFiltersSummary() {
    const summary = document.getElementById('filtersSummary');
    if (!summary) return;
    const chips = [];
    const style = document.getElementById('filterStyle')?.value;
    const col   = document.getElementById('filterCollection')?.value;
    const fmt   = document.getElementById('filterFormat')?.value;
    const multi = document.getElementById('filterColorEnabled')?.checked;
    if (style && style !== 'all') chips.push(style);
    if (fmt   && fmt   !== 'all') chips.push(fmt.toUpperCase());
    if (col   && col   !== 'all') {
        const sel = document.getElementById('filterCollection');
        const opt = sel?.options[sel.selectedIndex];
        chips.push(opt?.text?.replace(/🎨|🐧|💻|⚡|🏷|🍎|🎨\s*/g,'').trim() || col);
    }
    if (multi) chips.push('Multicolor');
    summary.innerHTML = chips.map(c =>
        `<span style="background:rgba(102,126,234,0.18); color:#a5b4fc; border:1px solid rgba(102,126,234,0.3); border-radius:3px; padding:1px 5px; font-size:9.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:70px;">${c}</span>`
    ).join('');
}

function toggleSearchFilters() {
    const filters = document.getElementById('searchFilters');
    const icon    = document.getElementById('filtersToggleIcon');
    _filtersOpen = !_filtersOpen;
    if (_filtersOpen) {
        filters.style.maxHeight = '300px';
        filters.style.opacity   = '1';
        icon.style.transform    = 'rotate(0deg)';
    } else {
        filters.style.maxHeight = '0px';
        filters.style.opacity   = '0';
        icon.style.transform    = 'rotate(-90deg)';
        updateFiltersSummary();
    }
}

// Actualizar chips cuando cambian los filtros
['filterStyle','filterCollection','filterFormat','filterColorEnabled'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', updateFiltersSummary);
});




// ===== SIDEBAR RESIZE =====
(function() {
    const handle = document.getElementById('sidebarResizeHandle');
    const sidebar = document.getElementById('leftSidebar');
    if (!handle || !sidebar) return;

    let dragging = false;
    let startX = 0;
    let startWidth = 0;
    const MIN_W = 240;
    const MAX_W = 520;

    handle.addEventListener('mousedown', (e) => {
        dragging = true;
        startX = e.clientX;
        startWidth = sidebar.offsetWidth;
        sidebar.style.transition = 'none';
        document.body.style.cursor = 'col-resize';
        document.body.style.userSelect = 'none';
        e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        const delta = e.clientX - startX;
        const newW = Math.min(MAX_W, window.innerWidth * 0.6, Math.max(MIN_W, startWidth + delta));
        sidebar.style.width = newW + 'px';
        sidebar.style.maxWidth = newW + 'px';
    });

    document.addEventListener('mouseup', () => {
        if (!dragging) return;
        dragging = false;
        sidebar.style.transition = '';
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
    });
})();

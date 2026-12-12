// ===== DOM REFERENCES =====
const fileInput = document.getElementById('fileInput');
const dropzoneFullscreen = document.getElementById('dropzoneFullscreen');
const dropzoneBox = document.getElementById('dropzoneBox');
const dropzoneOverlay = document.getElementById('dropzoneOverlay');
const previewArea = document.getElementById('previewArea');
const previewGrid = document.getElementById('previewGrid');
const btnDownload = document.getElementById('btnDownload');
const btnClose = document.getElementById('btnClose');
const bgSelector = document.getElementById('bgSelector');
const editorModal = document.getElementById('editorModal');
const textModal = document.getElementById('textModal');
const cropModal = document.getElementById('cropModal');
const editCanvas = document.getElementById('editCanvas');
const cropCanvas = document.getElementById('cropCanvas');
const cropOverlay = document.getElementById('cropOverlay');


// ===== AREA SELECTOR DOM REFERENCES (Moved Up) =====
const areaSelectorOverlay = document.getElementById('areaSelectorOverlay');
const areaSelectorCanvas = document.getElementById('areaSelectorCanvas');
const areaToolBtns = document.querySelectorAll('.area-tool-btn');
const toleranceSlider = document.getElementById('toleranceSlider');
const toleranceValue = document.getElementById('toleranceValue');
const cancelAreaSelector = document.getElementById('cancelAreaSelector');
const applyAreaSelector = document.getElementById('applyAreaSelector');
const toleranceControl = document.getElementById('toleranceControl');

const areaEffectSelect = document.getElementById('areaEffectSelect');
const areaEffectValueRow = document.getElementById('areaEffectValueRow');
const areaEffectValueSlider = document.getElementById('areaEffectValueSlider');
const areaEffectValueNum = document.getElementById('areaEffectValueNum');
const areaEffectValueLabel = document.getElementById('areaEffectValueLabel');

let areaCtx = null;
let areaSelectionData = null;
let areaDrawStart = null;

// Zoom controls
const zoomControls = document.getElementById('zoomControls');
const zoomIn = document.getElementById('zoomIn');
const zoomOut = document.getElementById('zoomOut');
const zoomReset = document.getElementById('zoomReset');
const zoomLevel = document.getElementById('zoomLevel');
let currentZoom = 1;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

// Controls
const transparentBg = document.getElementById('transparentBg');
const brightness = document.getElementById('brightness');
const brightnessVal = document.getElementById('brightnessVal');
const contrast = document.getElementById('contrast');
const contrastVal = document.getElementById('contrastVal');
const saturation = document.getElementById('saturation');
const saturationVal = document.getElementById('saturationVal');
const effectOpacity = document.getElementById('effectOpacity');
const effectOpacityVal = document.getElementById('effectOpacityVal');
const rotateLeft = document.getElementById('rotateLeft');
const rotateRight = document.getElementById('rotateRight');
const flipH = document.getElementById('flipH');
const flipV = document.getElementById('flipV');
const grayscale = document.getElementById('grayscale');
const sepia = document.getElementById('sepia');
const invert = document.getElementById('invert');
const padding = document.getElementById('padding');
const paddingVal = document.getElementById('paddingVal');
const roundCorners = document.getElementById('roundCorners');
const roundVal = document.getElementById('roundVal');
const enableShadow = document.getElementById('enableShadow');
const shadowX = document.getElementById('shadowX');
const shadowXVal = document.getElementById('shadowXVal');
const shadowY = document.getElementById('shadowY');
const shadowYVal = document.getElementById('shadowYVal');
const shadowBlur = document.getElementById('shadowBlur');
const shadowBlurVal = document.getElementById('shadowBlurVal');
const shadowColor = document.getElementById('shadowColor');
const overlayInput = document.getElementById('overlayInput');
const removeOverlay = document.getElementById('removeOverlay');
const checkboxContainer = document.getElementById('checkboxContainer');
const selectAll = document.getElementById('selectAll');
const selectHD = document.getElementById('selectHD');
const select1024 = document.getElementById('select1024');
const exportICO = document.getElementById('exportICO');
const exportPNG = document.getElementById('exportPNG');
const exportWebP = document.getElementById('exportWebP');
const savePreset = document.getElementById('savePreset');
const presetList = document.getElementById('presetList');
const deletePreset = document.getElementById('deletePreset');

// BG buttons
const bgWhite = document.getElementById('bgWhite');
const bgGray = document.getElementById('bgGray');
const bgBlack = document.getElementById('bgBlack');
const bgChecker = document.getElementById('bgChecker');

// Editor
const btnBgRemoval = document.getElementById('btnBgRemoval');
const magicWand = document.getElementById('magicWand');
const markRemove = document.getElementById('markRemove');
const markKeep = document.getElementById('markKeep');
const clearMarks = document.getElementById('clearMarks');
const brushSize = document.getElementById('brushSize');
const brushSizeLabel = document.getElementById('brushSizeLabel');
const tolerance = document.getElementById('tolerance');
const toleranceLabel = document.getElementById('toleranceLabel');
const applyRemoval = document.getElementById('applyRemoval');
const closeEditor = document.getElementById('closeEditor');
const magicContiguous = document.getElementById('magicContiguous');
const magicModeNew = document.getElementById('magicModeNew');
const magicModeAdd = document.getElementById('magicModeAdd');
const magicModeSub = document.getElementById('magicModeSub');
const btnUndoEditor = document.getElementById('btnUndoEditor');
const btnRedoEditor = document.getElementById('btnRedoEditor');
const brushSizeLabelGroup = document.getElementById('brushSizeLabelGroup');

// Text tool
const btnAddText = document.getElementById('btnAddText');
const textContent = document.getElementById('textContent');
const textFont = document.getElementById('textFont');
const textSize = document.getElementById('textSize');
const textColor = document.getElementById('textColor');
const textOpacity = document.getElementById('textOpacity');
const textStrokeWidth = document.getElementById('textStrokeWidth');
const textStrokeColor = document.getElementById('textStrokeColor');
const textBold = document.getElementById('textBold');
const textItalic = document.getElementById('textItalic');
const applyText = document.getElementById('applyText');
const closeTextModal = document.getElementById('closeTextModal');
const textInteractionCanvas = document.getElementById('textInteractionCanvas');

// Crop tool
const btnCrop = document.getElementById('btnCrop');
const cropFree = document.getElementById('cropFree');
const cropSquare = document.getElementById('cropSquare');
const crop16_9 = document.getElementById('crop16_9');
const crop4_3 = document.getElementById('crop4_3');
const applyCrop = document.getElementById('applyCrop');
const closeCrop = document.getElementById('closeCrop');

// Border
const enableBorder = document.getElementById('enableBorder');
const borderWidth = document.getElementById('borderWidth');
const borderWidthVal = document.getElementById('borderWidthVal');
const borderColor = document.getElementById('borderColor');
const borderStyle = document.getElementById('borderStyle');

// ===== STATE =====
const sizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256, 512, 768, 1024];
let currentImage = null;
let originalImage = null;
let selectedSizes = [16, 24, 32, 48, 64, 128, 256];
let editCtx = null;
let isDrawing = false;
let currentTool = 'magic';
let removeMarks = [];
let keepMarks = [];
let magicMarks = new Set();
let editorHistory = [];
let editorHistoryIndex = -1;
let magicWandMode = 'new'; // 'new', 'add', 'sub'
let originalImageData = null;
let currentRotation = 0;
let currentFlipH = false;
let currentFlipV = false;
let previewBg = 'checker';
let overlayImage = null;
let textSettings = {
    content: '',
    font: 'Arial',
    size: 48,
    color: '#000000',
    opacity: 100,
    strokeWidth: 0,
    strokeColor: '#ffffff',
    x: 0,
    y: 0,
    bold: false,
    italic: false
};
let imageEdits = {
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
let overlaySettings = {
    opacity: 100,
    scale: 100,
    x: 0,
    y: 0
};

// Sistema de historial para deshacer
let imageHistory = [];
let historyIndex = -1;
const MAX_HISTORY = 20;

// Sistema de capas
let layers = [];
let activeLayerIndex = 0;
let layerIdCounter = 0;
let layerComposition = Promise.resolve();
let compositionVersion = 0;
let editRenderVersion = 0;
let editRender = Promise.resolve();
const pendingEdits = new Set();

function trackEdit(task) {
    pendingEdits.add(task);
    task.then(() => pendingEdits.delete(task), error => {
        pendingEdits.delete(task);
        setAppStatus(error.message || 'No se pudo aplicar el cambio.', true);
    });
    return task;
}

function queueLayerEdit(layer, apply) {
    const task = editRender.then(() => layers.includes(layer) && apply());
    editRender = task.catch(() => {});
    return trackEdit(task);
}

async function finishEdits() {
    const version = imageLoadVersion;
    await Promise.all([debouncedApplyEdits.flush(), ...pendingEdits]);
    await layerComposition;
    return version === imageLoadVersion && !!currentImage;
}

// Selector de área para efectos
let areaSelectionMode = null;
let selectedArea = null;
let areaSelectorTool = 'magic';
let areaTolerance = 30;
let pendingEffect = null;

let historyRestoring = false;
let historyCaptureTimer;

function saveToHistory() {
    if (!currentImage || historyRestoring || typeof serializeProject !== 'function') return;
    const state = packProject(validateProject(serializeProject()));
    if (imageHistory[historyIndex] && JSON.stringify(state) === JSON.stringify(imageHistory[historyIndex])) return;
    imageHistory = imageHistory.slice(0, historyIndex + 1);
    imageHistory.push(state);
    if (imageHistory.length > MAX_HISTORY) imageHistory.shift();
    historyIndex = imageHistory.length - 1;
    updateHistoryButtons();
}

function captureHistorySoon() {
    clearTimeout(historyCaptureTimer);
    if (historyRestoring) return;
    historyCaptureTimer = setTimeout(async () => {
        if (await finishEdits().catch(() => false)) saveToHistory();
    }, 120);
}

async function restoreStateFromHistory(state) {
    historyRestoring = true;
    clearTimeout(historyCaptureTimer);
    try { return await restoreProjectSnapshot(state); }
    catch { setAppStatus('No se pudo restaurar este cambio. El documento se conserva.', true); return false; }
    finally { historyRestoring = false; updateHistoryButtons(); }
}

let historyNavigating = false;
async function navigateHistory(offset) {
    if (historyRestoring || historyNavigating || !currentImage) return;
    historyNavigating = true;
    try {
        if (!await finishEdits()) return;
        saveToHistory();
        const target = historyIndex + offset;
        if (target < 0 || target >= imageHistory.length) return;
        const previous = historyIndex, timeline = imageHistory;
        historyIndex = target;
        if (!await restoreStateFromHistory(imageHistory[target]) && timeline === imageHistory) historyIndex = previous;
    } finally { historyNavigating = false; updateHistoryButtons(); }
}
async function undo() { return navigateHistory(-1); }
async function redo() { return navigateHistory(1); }

function updateHistoryButtons() {
    const btnUndoMain = document.getElementById('btnUndoMain');
    const btnRedoMain = document.getElementById('btnRedoMain');

    const canUndo = historyIndex > 0;
    const canRedo = historyIndex < imageHistory.length - 1;

    if (btnUndoMain) {
        btnUndoMain.disabled = !canUndo;
    }
    if (btnRedoMain) {
        btnRedoMain.disabled = !canRedo;
    }
}

let cropState = {
    active: false,
    startX: 0,
    startY: 0,
    endX: 0,
    endY: 0,
    ratio: null,
    isDragging: false
};


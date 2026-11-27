// ===== FUNCIONES DE EFECTOS 3D =====
function apply3DExtrude() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    // Fondo transparente
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Crear efecto de extrusión dibujando capas desplazadas
    const numLayers = 8;
    ctx.globalAlpha = 0.3;
    for (let i = numLayers; i > 0; i--) {
        ctx.drawImage(currentImage, -i * 2, -i * 2, canvas.width, canvas.height);
    }

    // Dibujar imagen principal
    ctx.globalAlpha = 1;
    ctx.drawImage(currentImage, 0, 0);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

function apply3DIsometric() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width * 1.2;
    canvas.height = currentImage.height * 1.2;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Transformación isométrica
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(1, 0.5);
    ctx.rotate(Math.PI / 4);
    ctx.drawImage(currentImage, -currentImage.width / 2, -currentImage.height / 2);
    ctx.restore();

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

function apply3DShadow() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width + 20;
    canvas.height = currentImage.height + 20;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Sombra 3D profunda
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 15;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 10;

    ctx.drawImage(currentImage, 5, 5);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

// ===== FUNCIONES DE FONDOS ELEGANTES =====
function applyGradient2Colors() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    // Crear modal de configuración
    const modalHTML = `
    <div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); display: flex; align-items: center; justify-content: center; z-index: 9999;" id="gradientModal">
        <div style="background: rgba(30, 41, 59, 0.98); padding: 30px; border-radius: 16px; border: 2px solid #475569; min-width: 350px;">
            <h3 style="color: #e2e8f0; margin: 0 0 20px 0; font-size: 18px;">🌈 Degradado 2 Colores</h3>
            
            <div style="display: flex; flex-direction: column; gap: 15px;">
                <div style="display: flex; gap: 20px; align-items: center;">
                    <label style="color: #cbd5e1; font-size: 13px;">Color 1:</label>
                    <input type="color" id="gradColor1" value="#667eea" style="width: 60px; height: 40px; border: 2px solid #475569; border-radius: 8px; cursor: pointer;">
                </div>
                
                <div style="display: flex; gap: 20px; align-items: center;">
                    <label style="color: #cbd5e1; font-size: 13px;">Color 2:</label>
                    <input type="color" id="gradColor2" value="#764ba2" style="width: 60px; height: 40px; border: 2px solid #475569; border-radius: 8px; cursor: pointer;">
                </div>
                
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    <label style="color: #cbd5e1; font-size: 13px;">Dirección:</label>
                    <select id="gradDirection" style="padding: 8px 12px; background: rgba(51, 65, 85, 0.9); color: #cbd5e1; border: 2px solid #475569; border-radius: 8px; font-size: 13px;">
                        <option value="diagonal">↘ Diagonal (izq-der)</option>
                        <option value="horizontal">→ Horizontal</option>
                        <option value="vertical">↓ Vertical</option>
                        <option value="diagonal-reverse">↙ Diagonal invertida</option>
                    </select>
                </div>
                
                <div style="display: flex; gap: 10px; margin-top: 10px;">
                    <button id="applyGradBtn" style="flex: 1; padding: 12px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">✓ Aplicar</button>
                    <button id="cancelGradBtn" style="flex: 1; padding: 12px; background: rgba(71, 85, 105, 0.8); color: #cbd5e1; border: none; border-radius: 8px; font-weight: 600; cursor: pointer;">✕ Cancelar</button>
                </div>
            </div>
        </div>
    </div>
`;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    const modal = document.getElementById('gradientModal');
    const applyBtn = document.getElementById('applyGradBtn');
    const cancelBtn = document.getElementById('cancelGradBtn');

    applyBtn.onclick = () => {
        const color1 = document.getElementById('gradColor1').value;
        const color2 = document.getElementById('gradColor2').value;
        const direction = document.getElementById('gradDirection').value;

        saveToHistory();

        const canvas = document.createElement('canvas');
        canvas.width = currentImage.width;
        canvas.height = currentImage.height;
        const ctx = canvas.getContext('2d');

        // Crear degradado según dirección
        let gradient;
        switch (direction) {
            case 'horizontal':
                gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
                break;
            case 'vertical':
                gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
                break;
            case 'diagonal':
                gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
                break;
            case 'diagonal-reverse':
                gradient = ctx.createLinearGradient(canvas.width, 0, 0, canvas.height);
                break;
        }

        gradient.addColorStop(0, color1);
        gradient.addColorStop(1, color2);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(currentImage, 0, 0);

        const img = new Image();
        img.onload = () => {
            // Crear nueva capa con el efecto
            updateActiveLayerImage(img, "2 Colores");
            modal.remove();
        };
        img.src = canvas.toDataURL('image/png');
    };

    cancelBtn.onclick = () => {
        modal.remove();
    };
}

function applyGradientRadial() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory();

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    // Degradado radial
    const gradient = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, 0,
        canvas.width / 2, canvas.height / 2, canvas.width / 2
    );
    gradient.addColorStop(0, '#fbbf24');
    gradient.addColorStop(0.5, '#f59e0b');
    gradient.addColorStop(1, '#dc2626');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(currentImage, 0, 0);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Radial");
    };
    img.src = canvas.toDataURL('image/png');
}

function applyGlassEffect() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Fondo con efecto cristal
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Brillo superior
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height / 2);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height / 2);

    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(currentImage, 0, 0);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

function applyNeonEffect() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width + 40;
    canvas.height = currentImage.height + 40;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Efecto neón con múltiples sombras
    ctx.shadowColor = '#00ffff';
    ctx.shadowBlur = 20;
    ctx.drawImage(currentImage, 20, 20);

    ctx.shadowColor = '#ff00ff';
    ctx.shadowBlur = 15;
    ctx.drawImage(currentImage, 20, 20);

    ctx.shadowColor = '#ffff00';
    ctx.shadowBlur = 10;
    ctx.drawImage(currentImage, 20, 20);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

// ===== FUNCIONES DE FORMAS =====
function applyIconShape(shape) {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const sourceImage = (layers.length > 0 && layers[activeLayerIndex] && layers[activeLayerIndex].baseImage)
        ? layers[activeLayerIndex].baseImage
        : currentImage;

    const canvas = document.createElement('canvas');
    canvas.width = sourceImage.width;
    canvas.height = sourceImage.height;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dibujar forma como máscara
    ctx.beginPath();
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = Math.min(canvas.width, canvas.height) / 2 - 10;

    switch (shape) {
        case 'circle':
            ctx.arc(cx, cy, radius, 0, Math.PI * 2);
            break;
        case 'roundSquare':
            roundRect(ctx, 10, 10, canvas.width - 20, canvas.height - 20, 30);
            break;
        case 'hexagon':
            drawHexagon(ctx, cx, cy, radius);
            break;
        case 'shield':
            drawShield(ctx, cx, cy, radius);
            break;
    }

    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(sourceImage, 0, 0);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto (isMask=true: no pisar baseImage)
        updateActiveLayerImage(img, "Efecto", true);
    };
    img.src = canvas.toDataURL('image/png');
}

function roundRect(ctx, x, y, width, height, radius) {
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    ctx.lineTo(x + radius, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
}

function drawHexagon(ctx, x, y, radius) {
    for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const px = x + radius * Math.cos(angle);
        const py = y + radius * Math.sin(angle);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
    }
}

function drawShield(ctx, x, y, radius) {
    ctx.moveTo(x, y - radius);
    ctx.lineTo(x + radius * 0.8, y - radius * 0.5);
    ctx.lineTo(x + radius * 0.8, y + radius * 0.5);
    ctx.quadraticCurveTo(x + radius * 0.8, y + radius, x, y + radius * 1.2);
    ctx.quadraticCurveTo(x - radius * 0.8, y + radius, x - radius * 0.8, y + radius * 0.5);
    ctx.lineTo(x - radius * 0.8, y - radius * 0.5);
}

// ===== FUNCIONES DE ESTILOS AVANZADOS =====
function applyGlitchEffect() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(currentImage, 0, 0);

    // Efecto glitch con desplazamientos RGB
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Canal rojo desplazado
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ff0000';
    ctx.globalAlpha = 0.5;
    ctx.drawImage(currentImage, -5, 0);

    // Canal verde
    ctx.fillStyle = '#00ff00';
    ctx.drawImage(currentImage, 0, 0);

    // Canal azul desplazado
    ctx.fillStyle = '#0000ff';
    ctx.drawImage(currentImage, 5, 0);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

function applyPixelateEffect() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    const size = 10; // Tamaño del pixel
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(currentImage, 0, 0, canvas.width / size, canvas.height / size);
    ctx.drawImage(canvas, 0, 0, canvas.width / size, canvas.height / size, 0, 0, canvas.width, canvas.height);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

function applyChromeEffect() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    // Efecto cromado con degradado metálico
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, '#c0c0c0');
    gradient.addColorStop(0.3, '#ffffff');
    gradient.addColorStop(0.5, '#808080');
    gradient.addColorStop(0.7, '#ffffff');
    gradient.addColorStop(1, '#a0a0a0');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(currentImage, 0, 0);

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

function applyOutlineEffect() {
    if (!currentImage) {
        alert('Por favor carga una imagen primero');
        return;
    }

    saveToHistory(); // Guardar antes de aplicar efecto

    const canvas = document.createElement('canvas');
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dibujar outline
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 8;
    ctx.drawImage(currentImage, 0, 0);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(currentImage, 0, 0);

    ctx.globalCompositeOperation = 'destination-over';
    for (let i = 0; i < 8; i++) {
        ctx.drawImage(currentImage,
            Math.cos(i * Math.PI / 4) * 4,
            Math.sin(i * Math.PI / 4) * 4
        );
    }

    const img = new Image();
    img.onload = () => {
        // Crear nueva capa con el efecto
        updateActiveLayerImage(img, "Efecto");
    };
    img.src = canvas.toDataURL('image/png');
}

transparentBg.addEventListener('change', (e) => {
    imageEdits.transparentBg = e.target.checked;
    showPreview();
});

padding.addEventListener('input', (e) => {
    paddingVal.textContent = e.target.value;
    imageEdits.padding = parseInt(e.target.value);
    showPreview();
});

roundCorners.addEventListener('input', (e) => {
    roundVal.textContent = e.target.value;
    imageEdits.roundCorners = parseInt(e.target.value);
    showPreview();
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
    canvas.width = currentImage.width;
    canvas.height = currentImage.height;
    const ctx = canvas.getContext('2d');

    ctx.drawImage(currentImage, 0, 0);
    ctx.globalAlpha = parseInt(textOpacity.value) / 100;

    const centerX = canvas.width / 2 + (canvas.width * textSettings.x / 100);
    const centerY = canvas.height / 2 + (canvas.height * textSettings.y / 100);

    drawRichText(ctx, textContent, centerX, centerY, 1);

    ctx.globalAlpha = 1;

    const newImg = new Image();
    newImg.onload = () => {
        currentImage = newImg;
        if (layers.length > 0 && layers[activeLayerIndex]) {
            layers[activeLayerIndex].image = newImg;
            renderLayers();
            composeLayers();
        } else {
            showPreview();
        }
        textModal.classList.remove('active');
    };
    newImg.src = canvas.toDataURL('image/png');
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


// ===== APPLY ALL EDITS =====
function applyAllEdits() {
    if (!originalImage) return Promise.resolve();
    const renderVersion = ++editRenderVersion;

    const tempCanvas = document.createElement('canvas');
    let w = originalImage.width;
    let h = originalImage.height;

    if (currentRotation === 90 || currentRotation === 270 || currentRotation === -90 || currentRotation === -270) {
        tempCanvas.width = h;
        tempCanvas.height = w;
    } else {
        tempCanvas.width = w;
        tempCanvas.height = h;
    }

    const ctx = tempCanvas.getContext('2d');
    ctx.translate(tempCanvas.width / 2, tempCanvas.height / 2);
    ctx.rotate(currentRotation * Math.PI / 180);
    if (currentFlipH) ctx.scale(-1, 1);
    if (currentFlipV) ctx.scale(1, -1);
    ctx.drawImage(originalImage, -w / 2, -h / 2, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    let imageData = ctx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
        let r = data[i];
        let g = data[i + 1];
        let b = data[i + 2];

        r += imageEdits.brightness * 2.55;
        g += imageEdits.brightness * 2.55;
        b += imageEdits.brightness * 2.55;

        const factor = (259 * (imageEdits.contrast + 255)) / (255 * (259 - imageEdits.contrast));
        r = factor * (r - 128) + 128;
        g = factor * (g - 128) + 128;
        b = factor * (b - 128) + 128;

        const gray = 0.2989 * r + 0.5870 * g + 0.1140 * b;
        const satFactor = (imageEdits.saturation + 100) / 100;
        r = gray + (r - gray) * satFactor;
        g = gray + (g - gray) * satFactor;
        b = gray + (b - gray) * satFactor;

        if (imageEdits.grayscale) {
            r = g = b = gray;
        }

        if (imageEdits.sepia) {
            const tr = 0.393 * r + 0.769 * g + 0.189 * b;
            const tg = 0.349 * r + 0.686 * g + 0.168 * b;
            const tb = 0.272 * r + 0.534 * g + 0.131 * b;
            r = tr; g = tg; b = tb;
        }

        if (imageEdits.invert) {
            r = 255 - r;
            g = 255 - g;
            b = 255 - b;
        }

        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));

        // Aplicar opacidad
        data[i + 3] = Math.round(data[i + 3] * (imageEdits.opacity / 100));
    }

    ctx.putImageData(imageData, 0, 0);

    const newImg = new Image();
    editRender = new Promise((resolve, reject) => {
        newImg.onload = () => {
            if (renderVersion !== editRenderVersion) return resolve();
            try {
                currentImage = newImg;
                if (layers.length > 0 && layers[activeLayerIndex]) {
                    layers[activeLayerIndex].image = newImg;
                    renderLayers();
                    composeLayers().then(() => { captureHistorySoon(); resolve(); }, reject);
                } else { setupEditCanvas(newImg); showPreview(); captureHistorySoon(); resolve(); }
            } catch (error) { reject(error); }
        };
        newImg.onerror = () => reject(new Error('No se pudieron aplicar los ajustes.'));
        newImg.src = tempCanvas.toDataURL();
    });
    return editRender;
}


// ===== NUEVAS FUNCIONES v2.0 =====

// --- MÁSCARAS PLATFORM-SPECIFIC ---
document.getElementById('shapeIOS')?.addEventListener('click', (e) => {
    openEffectPanel(e.currentTarget, 'ios');
});

document.getElementById('shapeAndroid')?.addEventListener('click', (e) => {
    openEffectPanel(e.currentTarget, 'android');
});

document.getElementById('shapeWinTile')?.addEventListener('click', (e) => {
    openEffectPanel(e.currentTarget, 'wintile');
});

// --- ESTILO macOS BIG SUR ---
document.getElementById('macBigSur')?.addEventListener('click', (e) => {
    openEffectPanel(e.currentTarget, 'bigsur');
});

// --- EFECTO macOS FOLDER ---
document.getElementById('macFolder')?.addEventListener('click', (e) => {
    openEffectPanel(e.currentTarget, 'folder');
});

// --- ESTILO macOS DOCK ---
document.getElementById('macDock')?.addEventListener('click', () => {
    if (!currentImage) return;
    saveToHistory();
    const srcW = currentImage.width, srcH = currentImage.height;
    const size = Math.max(srcW, srcH);
    const totalH = Math.round(size * 1.35); // espacio extra para reflejo
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = totalH;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, totalH);

    // 1. Sombra flotante debajo del icono
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = size * 0.08;
    ctx.shadowOffsetY = size * 0.04;
    const iconY = 0;
    ctx.drawImage(currentImage, 0, iconY, size, size);
    ctx.shadowColor = 'transparent';

    // 2. Reflejo
    ctx.save();
    ctx.translate(0, size * 2 + size * 0.05);
    ctx.scale(1, -1);
    ctx.globalAlpha = 0.3;
    ctx.drawImage(currentImage, 0, 0, size, size);
    ctx.restore();

    // 3. Fade del reflejo
    ctx.globalCompositeOperation = 'destination-out';
    const fadeGrad = ctx.createLinearGradient(0, size + size * 0.05, 0, totalH);
    fadeGrad.addColorStop(0, 'rgba(0,0,0,0)');
    fadeGrad.addColorStop(0.6, 'rgba(0,0,0,1)');
    ctx.fillStyle = fadeGrad;
    ctx.fillRect(0, size, size, totalH - size);
    ctx.globalCompositeOperation = 'source-over';

    const img = new Image();
    img.onload = () => updateActiveLayerImage(img, 'macOS Dock');
    img.src = canvas.toDataURL('image/png');
});

// --- ESTILO macOS SONOMA (cristal) ---
document.getElementById('macSonoma')?.addEventListener('click', () => {
    if (!currentImage) return;
    saveToHistory();
    const canvas = document.createElement('canvas');
    const size = Math.max(currentImage.width, currentImage.height);
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // 1. Squircle de fondo con gradiente Sonoma (colores warm)
    const n = 5;
    function drawSquircle(ctx, sz, shrink) {
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 2; a += 0.01) {
            const cos = Math.cos(a), sin = Math.sin(a);
            const x = sz / 2 + (sz / 2 - shrink) * Math.sign(cos) * Math.pow(Math.abs(cos), 2 / n);
            const y = sz / 2 + (sz / 2 - shrink) * Math.sign(sin) * Math.pow(Math.abs(sin), 2 / n);
            a === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.closePath();
    }

    // Fondo gradiente Sonoma (rosa-naranja-azul)
    drawSquircle(ctx, size, 4);
    const sonomaGrad = ctx.createLinearGradient(0, 0, size, size);
    sonomaGrad.addColorStop(0, '#FF6B9D');
    sonomaGrad.addColorStop(0.3, '#C44FE2');
    sonomaGrad.addColorStop(0.6, '#6C5CE7');
    sonomaGrad.addColorStop(1, '#0984E3');
    ctx.fillStyle = sonomaGrad;
    ctx.fill();

    // 2. Capa de cristal/vidrio semi-transparente
    ctx.save();
    drawSquircle(ctx, size, 4);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, size, size);

    // Efecto "noise" simulado con puntos aleatorios
    ctx.globalAlpha = 0.04;
    for (let i = 0; i < 2000; i++) {
        const px = Math.random() * size;
        const py = Math.random() * size;
        ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
        ctx.fillRect(px, py, 1, 1);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // 3. Icono centrado
    const iconPad = size * 0.18;
    ctx.drawImage(currentImage, iconPad, iconPad, size - iconPad * 2, size - iconPad * 2);

    // 4. Brillo superior sutil
    ctx.save();
    drawSquircle(ctx, size, 4);
    ctx.clip();
    const topGloss = ctx.createLinearGradient(0, 0, 0, size * 0.4);
    topGloss.addColorStop(0, 'rgba(255,255,255,0.35)');
    topGloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = topGloss;
    ctx.fillRect(0, 0, size, size * 0.4);
    ctx.restore();

    // 5. Borde luminoso
    drawSquircle(ctx, size, 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const img = new Image();
    img.onload = () => updateActiveLayerImage(img, 'macOS Sonoma');
    img.src = canvas.toDataURL('image/png');
});

// --- FILTRO DE DUPLICADOS POR FINGERPRINT DE IMAGEN ---
async function getImageFingerprint(url) {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            const fpSize = 8; // 8x8 = 64 bits de fingerprint
            canvas.width = fpSize; canvas.height = fpSize;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, fpSize, fpSize);
            try {
                const data = ctx.getImageData(0, 0, fpSize, fpSize).data;
                // Average hash: calcular brillo promedio
                let totalBrightness = 0;
                const brightnesses = [];
                for (let i = 0; i < data.length; i += 4) {
                    const b = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
                    brightnesses.push(b);
                    totalBrightness += b;
                }
                const avg = totalBrightness / brightnesses.length;
                // Generar hash binario
                let hash = '';
                brightnesses.forEach(b => { hash += b >= avg ? '1' : '0'; });
                resolve(hash);
            } catch (e) {
                // CORS u otro error: usar URL como fallback
                resolve('url:' + url);
            }
        };
        img.onerror = () => resolve('err:' + url);
        img.src = url;
    });
}

function hammingDistance(a, b) {
    if (a.length !== b.length) return Infinity;
    let dist = 0;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) dist++;
    }
    return dist;
}

async function removeDuplicateIcons(results) {
    aiStatus.textContent = '🔍 Filtrando duplicados...';
    const unique = [];
    const fingerprints = [];
    const THRESHOLD = 8; // Hamming distance threshold (de 64 bits)

    // Procesar en lotes para no bloquear UI
    for (const result of results) {
        const fp = await getImageFingerprint(result.url);

        // Verificar si este fingerprint es similar a alguno existente
        let isDuplicate = false;
        if (!fp.startsWith('url:') && !fp.startsWith('err:')) {
            for (const existingFp of fingerprints) {
                if (!existingFp.startsWith('url:') && !existingFp.startsWith('err:')) {
                    if (hammingDistance(fp, existingFp) <= THRESHOLD) {
                        isDuplicate = true;
                        break;
                    }
                }
            }
        }

        if (!isDuplicate) {
            unique.push(result);
            fingerprints.push(fp);
        }
    }

    const removed = results.length - unique.length;
    if (removed > 0) {
        aiStatus.textContent = `🧹 ${removed} duplicados eliminados`;
    }
    return unique;
}



// --- PREVIEW EN CONTEXTO ---
function showContextPreview() {
    if (!currentImage) return;
    const modal = document.createElement('div');
    modal.id = 'contextPreviewModal';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);display:flex;align-items:center;justify-content:center;z-index:9999;';

    const iconSrc = currentImage.src;
    modal.innerHTML = `
    <div style="background:rgba(30,41,59,0.98);padding:30px;border-radius:16px;border:2px solid #475569;max-width:700px;width:90%;">
        <h3 style="color:#e2e8f0;margin:0 0 20px;font-size:16px;">\ud83d\udc41 Preview en contexto</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;">
            <div style="background:#1e293b;border-radius:12px;padding:15px;text-align:center;">
                <div style="color:#94a3b8;font-size:11px;margin-bottom:10px;">\ud83d\udcbb Escritorio</div>
                <div style="background:linear-gradient(135deg,#0ea5e9,#8b5cf6);border-radius:8px;padding:30px;">
                    <img src="${iconSrc}" style="width:64px;height:64px;border-radius:8px;" />
                    <div style="color:white;font-size:10px;margin-top:6px;">Mi App</div>
                </div>
            </div>
            <div style="background:#1e293b;border-radius:12px;padding:15px;text-align:center;">
                <div style="color:#94a3b8;font-size:11px;margin-bottom:10px;">\ud83c\udf10 Favicon</div>
                <div style="background:#334155;border-radius:8px;padding:8px 12px;display:flex;align-items:center;gap:8px;">
                    <img src="${iconSrc}" style="width:16px;height:16px;" />
                    <span style="color:#cbd5e1;font-size:12px;">Mi Sitio Web</span>
                    <span style="color:#475569;font-size:10px;margin-left:auto;">\u2715</span>
                </div>
            </div>
            <div style="background:#1e293b;border-radius:12px;padding:15px;text-align:center;">
                <div style="color:#94a3b8;font-size:11px;margin-bottom:10px;">\ud83d\udcf1 App M\u00f3vil</div>
                <div style="background:linear-gradient(180deg,#1e293b,#0f172a);border-radius:16px;padding:20px;">
                    <img src="${iconSrc}" style="width:60px;height:60px;border-radius:14px;box-shadow:0 4px 12px rgba(0,0,0,0.4);" />
                    <div style="color:white;font-size:10px;margin-top:6px;">App</div>
                </div>
            </div>
            <div style="background:#1e293b;border-radius:12px;padding:15px;text-align:center;">
                <div style="color:#94a3b8;font-size:11px;margin-bottom:10px;">\ud83d\udda5 Barra de tareas</div>
                <div style="background:#0f172a;border-radius:4px;padding:6px 12px;display:flex;gap:12px;align-items:center;justify-content:center;">
                    <img src="${iconSrc}" style="width:24px;height:24px;" />
                    <div style="width:24px;height:24px;background:#334155;border-radius:4px;"></div>
                    <div style="width:24px;height:24px;background:#334155;border-radius:4px;"></div>
                </div>
            </div>
        </div>
        <div style="text-align:center;margin-top:20px;">
            <button onclick="this.closest('#contextPreviewModal').remove()" style="padding:10px 30px;background:rgba(71,85,105,0.8);color:#cbd5e1;border:none;border-radius:8px;cursor:pointer;font-weight:600;">\u2715 Cerrar</button>
        </div>
    </div>`;
    document.body.appendChild(modal);
    modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
}

// Bot\u00f3n de preview en contexto (agregar junto a los controles de zoom)
const ctxPreviewBtn = document.createElement('button');
ctxPreviewBtn.className = 'zoom-btn';
ctxPreviewBtn.title = 'Preview en contexto';
ctxPreviewBtn.textContent = '\ud83d\udc41';
ctxPreviewBtn.style.fontSize = '16px';
ctxPreviewBtn.addEventListener('click', showContextPreview);
zoomControls.appendChild(ctxPreviewBtn);

// --- PALETA DE COLORES ---
function extractPalette(image, count = 8) {
    const canvas = document.createElement('canvas');
    const size = 50;
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const colors = {};
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        const key = `${Math.round(data[i] / 32) * 32},${Math.round(data[i + 1] / 32) * 32},${Math.round(data[i + 2] / 32) * 32}`;
        colors[key] = (colors[key] || 0) + 1;
    }
    return Object.entries(colors)
        .sort((a, b) => b[1] - a[1])
        .slice(0, count)
        .map(([c]) => {
            const [r, g, b] = c.split(',');
            return `rgb(${r},${g},${b})`;
        });
}

// Preset palettes
const COLOR_PALETTES = {
    'Material': ['#F44336', '#E91E63', '#9C27B0', '#3F51B5', '#2196F3', '#4CAF50', '#FF9800', '#795548'],
    'Pastel': ['#FFB3BA', '#BAFFC9', '#BAE1FF', '#FFFFBA', '#E8BAFF', '#FFD4BA', '#BAFFEE', '#FFC9BA'],
    'Neon': ['#FF0080', '#FF00FF', '#8000FF', '#0000FF', '#0080FF', '#00FFFF', '#00FF00', '#FFFF00'],
    'Earth': ['#8B4513', '#A0522D', '#D2691E', '#CD853F', '#DEB887', '#F5DEB3', '#556B2F', '#6B8E23'],
    'Ocean': ['#001f3f', '#003366', '#005b96', '#6497b1', '#b3cde0', '#d4e6f1', '#00bcd4', '#009688']
};


// ===== FUNCIONES AUXILIARES PARA EFECTOS =====
// ══════════════════════════════════════════════════════════════
//  SISTEMA DE PANEL DE OPCIONES DE EFECTO
// ══════════════════════════════════════════════════════════════

let _eopCurrentEffect = null;
let _eopBaseImage = null; // imagen base al abrir panel (para modo no acumulativo)

function closeEffectPanel() {
    document.getElementById('effectOptionsPanel').classList.remove('visible');
    _eopCurrentEffect = null;
    if (currentImage) showPreview();
}

function openEffectPanel(triggerBtn, effect, preview = true) {
    if (!currentImage) return;
    const panel = document.getElementById('effectOptionsPanel');
    const body  = document.getElementById('eopBody');
    _eopCurrentEffect = effect;

    // Capturar imagen base al abrir (para modo no acumulativo)
    _eopBaseImage = currentImage;

    // Posicionar panel cerca del botón
    const rect = triggerBtn.getBoundingClientRect();
    let top = rect.bottom + 8;
    let left = rect.left;
    if (left + 278 > window.innerWidth) left = window.innerWidth - 286;
    if (top + 400 > window.innerHeight) top = rect.top - 8 - Math.min(400, top);
    panel.style.top  = top + 'px';
    panel.style.left = left + 'px';

    // Construir contenido según efecto
    body.innerHTML = buildEopContent(effect);
    document.getElementById('eopTitle').textContent = eopTitles[effect] || '⚙️ Opciones';

    // Vincular sliders a labels de valor + live preview
    body.querySelectorAll('input[type="range"], input[type="color"], select').forEach(r => {
        const valEl = r.id ? document.getElementById(r.id + 'Val') : null;
        if (valEl) valEl.textContent = r.value + (r.dataset.unit || '');
        r.addEventListener('input', () => {
            if (valEl) valEl.textContent = r.value + (r.dataset.unit || '');
            renderEopPreview();
        });
        r.addEventListener('change', () => renderEopPreview());
    });

    // Swatches de color carpeta
    if (effect === 'folder') {
        body.querySelectorAll('.eop-folder-swatch').forEach(sw => {
            sw.addEventListener('click', () => {
                body.querySelectorAll('.eop-folder-swatch').forEach(s => s.classList.remove('selected'));
                sw.classList.add('selected');
                document.getElementById('eopFolderColor').value = sw.dataset.color;
                renderEopPreview();
            });
        });
    }

    panel.classList.add('visible');
    if (preview) renderEopPreview();
}

const eopTitles = {
    roundSquare: '▢ Cuadro Redondeado',
    ios:         '🍎 iOS Squircle',
    android:     '🤖 Android Adaptive',
    wintile:     '🪟 Windows Tile',
    bigsur:      '🍎 macOS Big Sur',
    folder:      '📂 macOS Carpeta',
};

function buildEopContent(effect) {
    const applyBtn = `<button class="eop-apply" onclick="applyEffectFromPanel()">✓ Aplicar efecto</button>`;
    const accumChk = `<div class="eop-row" style="margin-bottom:8px;">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer;">
            <input type="checkbox" id="eopAccumulate" style="width:auto;">
            <span style="font-size:11px;color:var(--text-muted,#888);">Acumular con efecto anterior</span>
        </label>
    </div>`;

    switch(effect) {

        case 'roundSquare': return `
            
            <div class="eop-row">
                <label>Radio de esquinas</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopRoundRadius" min="0" max="50" value="15" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopRoundRadiusVal">15%</span>
                </div>
            </div>
            ${accumChk}
            ${applyBtn}`;

        case 'ios': return `
            
            <div class="eop-row">
                <label>Tamaño icono</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopIosPad" min="0" max="30" value="8" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopIosPadVal">8%</span>
                </div>
            </div>
            <div class="eop-row">
                <label>Squircle exp.</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopIosN" min="3" max="10" value="5" step="0.5" data-unit="" style="width:100%;">
                    <span class="slider-tooltip" id="eopIosNVal">5</span>
                </div>
            </div>
            ${accumChk}
            ${applyBtn}`;

        case 'android': return `
            
            <div class="eop-row">
                <label>Padding icono</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopAndPad" min="0" max="25" value="8" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopAndPadVal">8%</span>
                </div>
            </div>
            <div class="eop-row">
                <label>Color fondo</label>
                <input type="color" id="eopAndBg" value="#ffffff">
            </div>
            ${accumChk}
            ${applyBtn}`;

        case 'wintile': return `
            
            <div class="eop-row">
                <label>Color fondo</label>
                <input type="color" id="eopWinBg" value="#0078d4">
            </div>
            <div class="eop-row">
                <label>Padding icono</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopWinPad" min="5" max="35" value="18" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopWinPadVal">18%</span>
                </div>
            </div>
            <div class="eop-row">
                <label>Radio esquinas</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopWinRadius" min="0" max="20" value="4" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopWinRadiusVal">4%</span>
                </div>
            </div>
            ${accumChk}
            ${applyBtn}`;

        case 'bigsur': return `
            
            <div class="eop-section-title">Fondo</div>
            <div class="eop-row">
                <label>Color superior</label>
                <input type="color" id="eopBsColor1" value="#5AC8FA">
            </div>
            <div class="eop-row">
                <label>Color inferior</label>
                <input type="color" id="eopBsColor2" value="#0055CC">
            </div>
            <div class="eop-divider"></div>
            <div class="eop-section-title">Icono</div>
            <div class="eop-row">
                <label>Tamaño</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopBsPad" min="5" max="40" value="15" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopBsPadVal">15%</span>
                </div>
            </div>
            <div class="eop-row">
                <label>Pos. vertical</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopBsPosY" min="-20" max="20" value="0" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopBsPosYVal">0%</span>
                </div>
            </div>
            <div class="eop-divider"></div>
            <div class="eop-section-title">Brillo glossy</div>
            <div class="eop-row">
                <label>Intensidad</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopBsGloss" min="0" max="80" value="45" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopBsGlossVal">45%</span>
                </div>
            </div>
            ${accumChk}
            ${applyBtn}`;

        case 'folder': return `
            
            <div class="eop-section-title">Estilo de carpeta</div>
            <div class="eop-row" style="flex-wrap:wrap; gap:6px;">
                <label style="min-width:100%">Preset de color</label>
                 <div style="display:flex; gap:6px; flex-wrap:wrap;">
                     <div class="eop-folder-swatch selected" style="background:linear-gradient(160deg,#59C5F7,#1A86E0);" data-color="#1A86E0" title="Azul macOS"></div>
                     <div class="eop-folder-swatch" style="background:linear-gradient(160deg,#7ED956,#3A9D1F);" data-color="#3A9D1F" title="Verde"></div>
                     <div class="eop-folder-swatch" style="background:linear-gradient(160deg,#F5A623,#D4690A);" data-color="#D4690A" title="Naranja"></div>
                     <div class="eop-folder-swatch" style="background:linear-gradient(160deg,#FF6B6B,#CC2929);" data-color="#CC2929" title="Rojo"></div>
                     <div class="eop-folder-swatch" style="background:linear-gradient(160deg,#C77DFF,#7B2FBE);" data-color="#7B2FBE" title="Púrpura"></div>
                     <div class="eop-folder-swatch" style="background:linear-gradient(160deg,#FFD93D,#C9A800);" data-color="#C9A800" title="Amarillo"></div>
                     <div class="eop-folder-swatch" style="background:linear-gradient(160deg,#aaa,#555);" data-color="#555555" title="Gris"></div>
                 </div>
            </div>
            <div class="eop-row">
                <label>Color base</label>
                <input type="color" id="eopFolderColor" value="#1A86E0">
            </div>
            <div class="eop-divider"></div>
            <div class="eop-section-title">Estilo</div>
            <div class="eop-row">
                <label>Forma</label>
                <select id="eopFolderStyle">
                    <option value="macos">📂 macOS</option>
                    <option value="flat">▭ Plana simple</option>
                    <option value="rounded">⬭ Muy redondeada</option>
                </select>
            </div>
            <div class="eop-divider"></div>
            <div class="eop-section-title">Icono central</div>
            <div class="eop-row">
                <label>Tamaño</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopFolderIconSize" min="20" max="60" value="35" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopFolderIconSizeVal">35%</span>
                </div>
            </div>
            <div class="eop-row">
                <label>Pos. vertical</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopFolderIconY" min="40" max="75" value="58" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopFolderIconYVal">58%</span>
                </div>
            </div>
            <div class="eop-row">
                <label>Transparencia</label>
                <div class="slider-container" style="flex:1;">
                    <input type="range" id="eopFolderAlpha" min="20" max="100" value="85" data-unit="%" style="width:100%;">
                    <span class="slider-tooltip" id="eopFolderAlphaVal">85%</span>
                </div>
            </div>
            ${accumChk}
            ${applyBtn}`;

        default: return applyBtn;
    }
}

function renderEopPreview() {
    if (!_eopCurrentEffect || !currentImage) return;
    const effect = _eopCurrentEffect;
    const accumulateEl = document.getElementById('eopAccumulate');
    const accumulate = accumulateEl ? accumulateEl.checked : false;
    const srcImage = (!accumulate && _eopBaseImage) ? _eopBaseImage : currentImage;
    if (!srcImage) return;

    const g = (id) => document.getElementById(id);
    const gv = (id, def) => { const el = g(id); return el ? parseFloat(el.value) : def; };
    const gc = (id, def) => { const el = g(id); return el ? el.value : def; };

    // Función que aplica el efecto a un offscreen canvas y devuelve una Image
    function applyEffectOffscreen(callback) {
        const img = new Image();
        img.onload = () => {
            if (_eopCurrentEffect !== effect) return;
            const prevImg = currentImage;
            currentImage = img;
            try {
                showPreview();
            } finally {
                currentImage = prevImg;
            }
        };
        callback(img);
    }

    if (effect === 'roundSquare') {
        const radiusPct = gv('eopRoundRadius', 15);
        const c = document.createElement('canvas');
        c.width = srcImage.width; c.height = srcImage.height;
        const cx = c.getContext('2d');
        const r = Math.min(c.width, c.height) * (radiusPct / 100);
        roundRect(cx, 0, 0, c.width, c.height, r);
        cx.closePath(); cx.fill();
        cx.globalCompositeOperation = 'source-in';
        cx.drawImage(srcImage, 0, 0);
        applyEffectOffscreen(img => { img.src = c.toDataURL('image/png'); });
        return;
    }

    if (effect === 'ios') {
        const padPct = gv('eopIosPad', 8) / 100;
        const n = gv('eopIosN', 5);
        const c = document.createElement('canvas');
        const size = Math.max(srcImage.width, srcImage.height);
        c.width = size; c.height = size;
        const cx = c.getContext('2d');
        cx.beginPath();
        for (let a = 0; a < Math.PI * 2; a += 0.01) {
            const cos = Math.cos(a), sin = Math.sin(a);
            const x = size/2 + (size/2-2)*Math.sign(cos)*Math.pow(Math.abs(cos), 2/n);
            const y = size/2 + (size/2-2)*Math.sign(sin)*Math.pow(Math.abs(sin), 2/n);
            a===0 ? cx.moveTo(x,y) : cx.lineTo(x,y);
        }
        cx.closePath(); cx.fill();
        cx.globalCompositeOperation = 'source-in';
        const pad = size * padPct;
        const s = Math.min((size-pad*2)/srcImage.width, (size-pad*2)/srcImage.height);
        const ox = (size - srcImage.width*s)/2, oy = (size - srcImage.height*s)/2;
        cx.drawImage(srcImage, ox, oy, srcImage.width*s, srcImage.height*s);
        applyEffectOffscreen(img => { img.src = c.toDataURL('image/png'); });
        return;
    }

    if (effect === 'android') {
        const padPct = gv('eopAndPad', 8) / 100;
        const bgCol = gc('eopAndBg', '#ffffff');
        const c = document.createElement('canvas');
        const size = Math.max(srcImage.width, srcImage.height);
        c.width = size; c.height = size;
        const cx = c.getContext('2d');
        cx.beginPath();
        cx.arc(size/2, size/2, size*0.5, 0, Math.PI*2);
        cx.fillStyle = bgCol; cx.fill();
        const pad = size * padPct;
        cx.drawImage(srcImage, pad, pad, size-pad*2, size-pad*2);
        applyEffectOffscreen(img => { img.src = c.toDataURL('image/png'); });
        return;
    }

    if (effect === 'wintile') {
        const bgCol = gc('eopWinBg', '#0078d4');
        const padPct = gv('eopWinPad', 18) / 100;
        const radPct = gv('eopWinRadius', 4) / 100;
        const c = document.createElement('canvas');
        const size = Math.max(srcImage.width, srcImage.height);
        c.width = size; c.height = size;
        const cx = c.getContext('2d');
        const r = size * radPct;
        cx.beginPath();
        cx.moveTo(r,0); cx.lineTo(size-r,0); cx.quadraticCurveTo(size,0,size,r);
        cx.lineTo(size,size-r); cx.quadraticCurveTo(size,size,size-r,size);
        cx.lineTo(r,size); cx.quadraticCurveTo(0,size,0,size-r);
        cx.lineTo(0,r); cx.quadraticCurveTo(0,0,r,0);
        cx.closePath();
        cx.fillStyle = bgCol; cx.fill();
        const pad = size * padPct;
        cx.drawImage(srcImage, pad, pad, size-pad*2, size-pad*2);
        applyEffectOffscreen(img => { img.src = c.toDataURL('image/png'); });
        return;
    }

    if (effect === 'bigsur') {
        const col1 = gc('eopBsColor1', '#5AC8FA');
        const col2 = gc('eopBsColor2', '#0055CC');
        const padPct = gv('eopBsPad', 15) / 100;
        const posY = gv('eopBsPosY', 0) / 100;
        const gloss = gv('eopBsGloss', 45) / 100;
        const n = 5;
        const c = document.createElement('canvas');
        const size = Math.max(srcImage.width, srcImage.height);
        c.width = size; c.height = size;
        const cx = c.getContext('2d');
        const drawSq = (shrink) => {
            cx.beginPath();
            for (let a = 0; a < Math.PI*2; a += 0.01) {
                const cos=Math.cos(a), sin=Math.sin(a);
                const x=size/2+(size/2-shrink)*Math.sign(cos)*Math.pow(Math.abs(cos),2/n);
                const y=size/2+(size/2-shrink)*Math.sign(sin)*Math.pow(Math.abs(sin),2/n);
                a===0?cx.moveTo(x,y):cx.lineTo(x,y);
            }
            cx.closePath();
        };
        drawSq(4);
        const bg = cx.createLinearGradient(0,0,0,size);
        bg.addColorStop(0, col1); bg.addColorStop(1, col2);
        cx.fillStyle = bg; cx.fill();
        const pad = size * padPct;
        const iconH = size - pad*2;
        const iconW = (srcImage.width/srcImage.height) * iconH;
        const ix = (size - iconW)/2;
        const iy = pad + size * posY;
        cx.drawImage(srcImage, ix, iy, iconW, iconH);
        cx.save(); drawSq(4); cx.clip();
        const gl = cx.createLinearGradient(0,0,0,size*0.55);
        gl.addColorStop(0, `rgba(255,255,255,${gloss})`);
        gl.addColorStop(0.5, `rgba(255,255,255,${gloss*0.33})`);
        gl.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = gl; cx.fillRect(0,0,size,size*0.55);
        cx.restore();
        drawSq(5);
        cx.strokeStyle = 'rgba(255,255,255,0.3)'; cx.lineWidth = 1.5; cx.stroke();
        applyEffectOffscreen(img => { img.src = c.toDataURL('image/png'); });
        return;
    }

    if (effect === 'folder') {
        const baseColor = gc('eopFolderColor', '#1A86E0');
        const style = gc('eopFolderStyle', 'macos');
        const iconSizePct = gv('eopFolderIconSize', 35) / 100;
        const iconYPct = gv('eopFolderIconY', 58) / 100;
        const alpha = gv('eopFolderAlpha', 85) / 100;
        const c = document.createElement('canvas');
        const sz = 512;
        c.width = sz; c.height = sz;
        const cx = c.getContext('2d');
        const hexToRgb = (h) => { const r=parseInt(h.slice(1,3),16), g=parseInt(h.slice(3,5),16), b=parseInt(h.slice(5,7),16); return [r,g,b]; };
        const lighten = (h, amt) => { const[r,g,b]=hexToRgb(h); return `rgb(${Math.min(255,r+amt)},${Math.min(255,g+amt)},${Math.min(255,b+amt)})`; };
        const darken  = (h, amt) => { const[r,g,b]=hexToRgb(h); return `rgb(${Math.max(0,r-amt)},${Math.max(0,g-amt)},${Math.max(0,b-amt)})`; };
        const colorLight = lighten(baseColor, 55);
        const colorDark  = darken(baseColor, 20);
        const drawFolder = (x, y, w, h) => {
            const r = style === 'rounded' ? 32 : 18;
            const tabW = w * (style === 'flat' ? 0.30 : 0.33);
            const tabH = style === 'flat' ? 22 : 28;
            const tabCurve = style === 'rounded' ? 18 : 10;
            cx.beginPath();
            cx.moveTo(x + r, y); cx.lineTo(x + tabW, y);
            cx.quadraticCurveTo(x + tabW + tabCurve, y, x + tabW + tabCurve*1.5, y + tabH);
            cx.lineTo(x + w - r, y + tabH); cx.quadraticCurveTo(x + w, y + tabH, x + w, y + tabH + r);
            cx.lineTo(x + w, y + h - r); cx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            cx.lineTo(x + r, y + h); cx.quadraticCurveTo(x, y + h, x, y + h - r);
            cx.lineTo(x, y + tabH + r); cx.quadraticCurveTo(x, y + tabH, x + r, y + tabH);
            cx.lineTo(x + r, y); cx.quadraticCurveTo(x, y, x + r, y); cx.closePath();
        };
        cx.shadowColor = 'rgba(0,0,0,0.35)'; cx.shadowBlur = 22; cx.shadowOffsetY = 12;
        drawFolder(40, 105, 432, 320);
        const folderGrad = cx.createLinearGradient(0, 105, 0, 435);
        folderGrad.addColorStop(0, colorLight); folderGrad.addColorStop(0.45, baseColor); folderGrad.addColorStop(1, colorDark);
        cx.fillStyle = folderGrad; cx.shadowColor = 'transparent'; cx.fill();
        cx.strokeStyle = 'rgba(255,255,255,0.45)'; cx.lineWidth = 1.5; cx.stroke();
        cx.save(); drawFolder(40, 105, 432, 320); cx.clip();
        const gloss = cx.createLinearGradient(0, 105, 0, 240);
        gloss.addColorStop(0, 'rgba(255,255,255,0.22)'); gloss.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = gloss; cx.fillRect(40, 105, 432, 135); cx.restore();
        const iconSize = sz * iconSizePct;
        const iconX = (sz - iconSize) / 2;
        const iconY = sz * iconYPct - iconSize / 2;
        cx.globalAlpha = alpha;
        cx.drawImage(srcImage, iconX, iconY, iconSize, iconSize);
        cx.globalAlpha = 1.0;
        applyEffectOffscreen(img => { img.src = c.toDataURL('image/png'); });
        return;
    }
}

function applyEffectFromPanel() {
    if (!currentImage || !_eopCurrentEffect) return;
    const effect = _eopCurrentEffect;
    const accumulateEl = document.getElementById('eopAccumulate');
    const accumulate = accumulateEl ? accumulateEl.checked : false;

    // Si no acumula, restaurar imagen base antes de aplicar
    if (!accumulate && _eopBaseImage) {
        currentImage = _eopBaseImage;
        if (typeof layers !== 'undefined' && layers[activeLayerIndex]) {
            layers[activeLayerIndex].image = _eopBaseImage;
        }
    }

    closeEffectPanel();
    saveToHistory();

    const g = (id) => document.getElementById(id);
    const gv = (id, def) => { const el = g(id); return el ? parseFloat(el.value) : def; };
    const gc = (id, def) => { const el = g(id); return el ? el.value : def; };

    if (effect === 'roundSquare') {
        const radiusPct = gv('eopRoundRadius', 15);
        const canvas = document.createElement('canvas');
        canvas.width = currentImage.width;
        canvas.height = currentImage.height;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const r = Math.min(canvas.width, canvas.height) * (radiusPct / 100);
        roundRect(ctx, 0, 0, canvas.width, canvas.height, r);
        ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'source-in';
        ctx.drawImage(currentImage, 0, 0);
        const img = new Image();
        img.onload = () => updateActiveLayerImage(img, 'Cuadro Redondeado');
        img.src = canvas.toDataURL('image/png');
        return;
    }

    if (effect === 'ios') {
        const padPct = gv('eopIosPad', 8) / 100;
        const n      = gv('eopIosN', 5);
        const canvas = document.createElement('canvas');
        const size = Math.max(currentImage.width, currentImage.height);
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.beginPath();
        for (let a = 0; a < Math.PI * 2; a += 0.01) {
            const cos = Math.cos(a), sin = Math.sin(a);
            const x = size/2 + (size/2-2)*Math.sign(cos)*Math.pow(Math.abs(cos), 2/n);
            const y = size/2 + (size/2-2)*Math.sign(sin)*Math.pow(Math.abs(sin), 2/n);
            a===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
        }
        ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = 'source-in';
        const pad = size * padPct;
        const s = Math.min((size-pad*2)/currentImage.width, (size-pad*2)/currentImage.height);
        const ox = (size - currentImage.width*s)/2, oy = (size - currentImage.height*s)/2;
        ctx.drawImage(currentImage, ox, oy, currentImage.width*s, currentImage.height*s);
        const img = new Image();
        img.onload = () => updateActiveLayerImage(img, 'iOS Squircle');
        img.src = canvas.toDataURL('image/png');
        return;
    }

    if (effect === 'android') {
        const padPct = gv('eopAndPad', 8) / 100;
        const bgCol  = gc('eopAndBg', '#ffffff');
        const canvas = document.createElement('canvas');
        const size = Math.max(currentImage.width, currentImage.height);
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);
        ctx.beginPath();
        ctx.arc(size/2, size/2, size*0.5, 0, Math.PI*2);
        ctx.fillStyle = bgCol; ctx.fill();
        const pad = size * padPct;
        ctx.drawImage(currentImage, pad, pad, size-pad*2, size-pad*2);
        const img = new Image();
        img.onload = () => updateActiveLayerImage(img, 'Android Adaptive');
        img.src = canvas.toDataURL('image/png');
        return;
    }

    if (effect === 'wintile') {
        const bgCol    = gc('eopWinBg', '#0078d4');
        const padPct   = gv('eopWinPad', 18) / 100;
        const radPct   = gv('eopWinRadius', 4) / 100;
        const canvas   = document.createElement('canvas');
        const size = Math.max(currentImage.width, currentImage.height);
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const r = size * radPct;
        ctx.beginPath();
        ctx.moveTo(r,0); ctx.lineTo(size-r,0); ctx.quadraticCurveTo(size,0,size,r);
        ctx.lineTo(size,size-r); ctx.quadraticCurveTo(size,size,size-r,size);
        ctx.lineTo(r,size); ctx.quadraticCurveTo(0,size,0,size-r);
        ctx.lineTo(0,r); ctx.quadraticCurveTo(0,0,r,0);
        ctx.closePath();
        ctx.fillStyle = bgCol; ctx.fill();
        const pad = size * padPct;
        ctx.drawImage(currentImage, pad, pad, size-pad*2, size-pad*2);
        const img = new Image();
        img.onload = () => updateActiveLayerImage(img, 'Windows Tile');
        img.src = canvas.toDataURL('image/png');
        return;
    }

    if (effect === 'bigsur') {
        const col1   = gc('eopBsColor1', '#5AC8FA');
        const col2   = gc('eopBsColor2', '#0055CC');
        const padPct = gv('eopBsPad', 15) / 100;
        const posY   = gv('eopBsPosY', 0) / 100;
        const gloss  = gv('eopBsGloss', 45) / 100;
        const n      = 5;
        const canvas = document.createElement('canvas');
        const size = Math.max(currentImage.width, currentImage.height);
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, size, size);

        const drawSq = (shrink) => {
            ctx.beginPath();
            for (let a = 0; a < Math.PI*2; a += 0.01) {
                const cos=Math.cos(a), sin=Math.sin(a);
                const x=size/2+(size/2-shrink)*Math.sign(cos)*Math.pow(Math.abs(cos),2/n);
                const y=size/2+(size/2-shrink)*Math.sign(sin)*Math.pow(Math.abs(sin),2/n);
                a===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
            }
            ctx.closePath();
        };

        drawSq(4);
        const bg = ctx.createLinearGradient(0,0,0,size);
        bg.addColorStop(0, col1); bg.addColorStop(1, col2);
        ctx.fillStyle = bg; ctx.fill();

        const pad = size * padPct;
        const iconH = size - pad*2;
        const iconW = (currentImage.width/currentImage.height) * iconH;
        const ix = (size - iconW)/2;
        const iy = pad + size * posY;
        ctx.drawImage(currentImage, ix, iy, iconW, iconH);

        ctx.save(); drawSq(4); ctx.clip();
        const gl = ctx.createLinearGradient(0,0,0,size*0.55);
        gl.addColorStop(0, `rgba(255,255,255,${gloss})`);
        gl.addColorStop(0.5, `rgba(255,255,255,${gloss*0.33})`);
        gl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gl; ctx.fillRect(0,0,size,size*0.55);
        ctx.restore();

        drawSq(5);
        ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();

        const img = new Image();
        img.onload = () => updateActiveLayerImage(img, 'macOS Big Sur');
        img.src = canvas.toDataURL('image/png');
        return;
    }

    if (effect === 'folder') {
        const baseColor  = gc('eopFolderColor', '#1A86E0');
        const style      = gc('eopFolderStyle', 'macos');
        const iconSizePct= gv('eopFolderIconSize', 35) / 100;
        const iconYPct   = gv('eopFolderIconY', 58) / 100;
        const alpha      = gv('eopFolderAlpha', 85) / 100;

        const canvas = document.createElement('canvas');
        const sz = 512;
        canvas.width = sz; canvas.height = sz;
        const ctx = canvas.getContext('2d');

        // Construir color claro (pestaña) y oscuro (cuerpo)
        const hexToRgb = (h) => {
            const r=parseInt(h.slice(1,3),16), g=parseInt(h.slice(3,5),16), b=parseInt(h.slice(5,7),16);
            return [r,g,b];
        };
        const lighten = (h, amt) => {
            const [r,g,b] = hexToRgb(h);
            return `rgb(${Math.min(255,r+amt)},${Math.min(255,g+amt)},${Math.min(255,b+amt)})`;
        };
        const darken = (h, amt) => {
            const [r,g,b] = hexToRgb(h);
            return `rgb(${Math.max(0,r-amt)},${Math.max(0,g-amt)},${Math.max(0,b-amt)})`;
        };

        const colorLight = lighten(baseColor, 55);  // pestaña más clara
        const colorDark  = darken(baseColor, 20);   // cuerpo ligeramente más oscuro

        // ── Función para dibujar la forma según estilo ──
        const drawFolder = (x, y, w, h) => {
            const r = style === 'rounded' ? 32 : 18;
            const tabW = w * (style === 'flat' ? 0.30 : 0.33);
            const tabH = style === 'flat' ? 22 : 28;
            const tabCurve = style === 'rounded' ? 18 : 10;
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.lineTo(x + tabW, y);
            ctx.quadraticCurveTo(x + tabW + tabCurve, y, x + tabW + tabCurve*1.5, y + tabH);
            ctx.lineTo(x + w - r, y + tabH);
            ctx.quadraticCurveTo(x + w, y + tabH, x + w, y + tabH + r);
            ctx.lineTo(x + w, y + h - r);
            ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
            ctx.lineTo(x + r, y + h);
            ctx.quadraticCurveTo(x, y + h, x, y + h - r);
            ctx.lineTo(x, y + tabH + r);
            ctx.quadraticCurveTo(x, y + tabH, x + r, y + tabH);
            ctx.lineTo(x + r, y);
            ctx.quadraticCurveTo(x, y, x + r, y);
            ctx.closePath();
        };

        // ── Pestaña trasera (más oscura) ──
        const tabOnlyPath = (x, y, w, h) => {
            const r = style === 'rounded' ? 32 : 18;
            const tabW = w * (style === 'flat' ? 0.30 : 0.33);
            const tabH = style === 'flat' ? 22 : 28;
            const tabCurve = style === 'rounded' ? 18 : 10;
            ctx.beginPath();
            ctx.moveTo(x + r, y - 8);
            ctx.lineTo(x + tabW, y - 8);
            ctx.quadraticCurveTo(x + tabW + tabCurve, y - 8, x + tabW + tabCurve*1.5, y + tabH - 4);
            ctx.lineTo(x + w * 0.55, y + tabH - 4);
            ctx.lineTo(x + w * 0.55, y + tabH + 6);
            ctx.lineTo(x + r, y + tabH + 6);
            ctx.quadraticCurveTo(x, y + tabH + 6, x, y + tabH - 2 + r);
            ctx.lineTo(x, y + r - 8);
            ctx.quadraticCurveTo(x, y - 8, x + r, y - 8);
            ctx.closePath();
        };

        // Paso 1: Sombra global
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 12;

        // Paso 2: Dibujar pestaña trasera (oscura)
        tabOnlyPath(40, 88, 432, 330);
        ctx.fillStyle = darken(baseColor, 35);
        ctx.fill();
        ctx.shadowColor = 'transparent';

        // Paso 3: Cuerpo principal de la carpeta con gradiente
        drawFolder(40, 105, 432, 320);
        const folderGrad = ctx.createLinearGradient(0, 105, 0, 435);
        folderGrad.addColorStop(0, colorLight);
        folderGrad.addColorStop(0.45, baseColor);
        folderGrad.addColorStop(1, colorDark);
        ctx.fillStyle = folderGrad;
        ctx.fill();

        // Paso 4: Brillo superior (borde de luz)
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Paso 5: Gloss sutil en parte superior
        ctx.save();
        drawFolder(40, 105, 432, 320);
        ctx.clip();
        const gloss = ctx.createLinearGradient(0, 105, 0, 240);
        gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
        gloss.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gloss;
        ctx.fillRect(40, 105, 432, 135);
        ctx.restore();

        // Paso 6: Icono central
        const iconSize = sz * iconSizePct;
        const iconX = (sz - iconSize) / 2;
        const iconY = sz * iconYPct - iconSize / 2;
        ctx.globalAlpha = alpha;
        ctx.drawImage(currentImage, iconX, iconY, iconSize, iconSize);
        ctx.globalAlpha = 1.0;

        const img = new Image();
        img.onload = () => updateActiveLayerImage(img, 'macOS Folder');
        img.src = canvas.toDataURL('image/png');
        return;
    }
}

// Cerrar panel con Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeEffectPanel();
});
// Cerrar panel al hacer clic fuera
document.addEventListener('mousedown', (e) => {
    const panel = document.getElementById('effectOptionsPanel');
    if (panel.classList.contains('visible') && !panel.contains(e.target)) {
        const btns = ['shapeRoundSquare','shapeIOS','shapeAndroid','shapeWinTile','macBigSur','macFolder'];
        if (!btns.some(id => document.getElementById(id)?.contains(e.target))) {
            closeEffectPanel();
        }
    }
});

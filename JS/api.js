// ===== BUSCADOR DE ICONOS =====
const btnGenerateAI = document.getElementById('btnGenerateAI');
const aiPrompt = document.getElementById('aiPrompt');
const aiStatus = document.getElementById('aiStatus');
const resultsGallery = document.getElementById('resultsGallery');
const favoritesGallery = document.getElementById('favoritesGallery');
const emptyFavorites = document.getElementById('emptyFavorites');
const mixerSlots = document.getElementById('mixerSlots');
const btnApplyMix = document.getElementById('btnApplyMix');

let searchResults = [];
let isLoading = false;
let currentQuery = '';
let favorites = readStoredJSON('iconFavorites', []);
let mixerIcons = [];

// --- Lógica de Filtros y Búsqueda ---
const filterColorEnabled = document.getElementById('filterColorEnabled');
const colorPickerContainer = document.getElementById('colorPickerContainer');
const filterColor = document.getElementById('filterColor');
const filterStyle = document.getElementById('filterStyle');
const filterCollection = document.getElementById('filterCollection');

// --- GOOGLE SEARCH API CONFIG ---
// Pon tu API Key aquí para activar búsqueda real en imágenes de Google
const GOOGLE_CONFIG = {
    key: '', // AIza...
    cx: ''   // engine-id
};

// Multicolor anula selector de color
filterColorEnabled.addEventListener('change', () => {
    if (filterColorEnabled.checked) {
        colorPickerContainer.style.opacity = '0.3';
        colorPickerContainer.style.pointerEvents = 'none';
    } else {
        colorPickerContainer.style.opacity = '1';
        colorPickerContainer.style.pointerEvents = 'all';
    }
});

// Función principal de búsqueda
// Lógica de UI para Búsqueda en Bibliotecas
let selectedLibStyle = '';
const libSearchSettings = document.getElementById('libSearchSettings');

filterCollection.addEventListener('change', () => {
    libSearchSettings.style.display = filterCollection.value === 'lib-search' ? 'block' : 'none';
});

document.querySelectorAll('.lib-style-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.lib-style-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedLibStyle = btn.dataset.style;
    });
});

// ===== GEMINI QUERY EXPANSION — with cache =====
// ══════════════════════════════════════════════════════════════
//  MOTOR DE BÚSQUEDA v2 — traducción, progresivo, caché, preheat
// ══════════════════════════════════════════════════════════════

// ── Caché doble: términos Gemini + resultados completos ─────────
const _geminiCache  = {};   // query -> { english, terms[] }
const _resultsCache = {};   // query+filters -> results[]

// ── Helper con timeout para no bloquear en fuentes lentas ───────
async function fetchWithTimeout(promise, ms = 4000) {
    let timer;
    try { return await Promise.race([promise, new Promise(resolve => { timer = setTimeout(resolve, ms, { _timeout: true }); })]); }
    finally { clearTimeout(timer); }
}

// ── Gemini: traduce + expande en un solo llamado ────────────────
async function expandQueryWithGemini(query) {
    const key = query.toLowerCase().trim();
    if (_geminiCache[key]) return _geminiCache[key];
    const fallback = { english: query, terms: [query] };
    if (typeof aiBridge === 'undefined' || !aiBridge.configured.length) return fallback;
    try {
        const data = await aiRequest('translate', { prompt: query }, { timeout: 8000 });
        const english = typeof data.english === 'string' ? data.english.slice(0, 80) : query;
        const result = { english, terms: [english, ...(Array.isArray(data.terms) ? data.terms : [])]
            .filter(t => typeof t === 'string').map(t => t.slice(0, 80)).slice(0, 5) };
        _geminiCache[key] = result;
        return result;
    } catch { return fallback; }
}

const _aiPromptEl = document.getElementById('aiPrompt');
const _clearSearchEl = document.getElementById('btnClearSearch');
function clearSearchInput() {
    _aiPromptEl.value = '';
    _clearSearchEl.style.display = 'none';
    _aiPromptEl.focus();
}
_aiPromptEl?.addEventListener('input', event => {
    _clearSearchEl.style.display = event.target.value.length ? 'block' : 'none';
});

async function searchIcons(query) {
    const collection   = filterCollection.value;
    const isMulticolor = filterColorEnabled.checked;
    const style        = filterStyle.value;
    const color        = filterColor.value.replace('#', '%23');
    const fmt          = document.getElementById('filterFormat')?.value || 'all';

    // Caché por consulta y filtros.
    const cacheKey = `${query}|${collection}|${style}|${color}|${fmt}|${isMulticolor}`;
    if (_resultsCache[cacheKey]) {
        aiStatus.textContent = `⚡ ${_resultsCache[cacheKey].length} iconos (caché)`;
        return _resultsCache[cacheKey];
    }

    let collecting = true;
    const seenIds = new Set();
    const results = [];
    aiStatus.style.display = 'block';
    aiStatus.textContent   = '🌐 Traduciendo...';

    const push = (r) => {
        if (!collecting || !r?.url || seenIds.has(r.id)) return;
        seenIds.add(r.id);
        results.push(r);
    };

    const pushIF = (icon) => {
        if (style === 'outline' && (icon.includes('fill') || icon.includes('solid'))) return;
        if (style === 'fill'    && (icon.includes('outline') || icon.includes('line'))) return;
        const pfx = icon.split(':')[0] || '';
        const colorPfx = ['logos','devicons','skill-icons','cib','simple-icons','flat-color-icons',
                          'vscode-icons','file-icons','fluent-emoji-3d','fluent-emoji','noto-emoji','emojione-v1','twemoji'];
        let url = `https://api.iconify.design/${icon}.svg?width=512&height=512`;
        if (!isMulticolor && !colorPfx.includes(pfx)) url += `&color=${color}`;
        push({ url, source: 'Iconify', name: icon.split(':')[1] || icon, type: 'svg', id: `iconify-${icon}` });
    };

    const ifSearch = (q, prefixes, limit = 50) => {
        const pfx = prefixes ? `&prefixes=${prefixes}` : '';
        return fetchWithTimeout(
            fetch(`https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=${limit}${pfx}`)
                .then(r => r.json()).catch(() => ({ icons: [] }))
        , 4000).then(d => d?._timeout ? { icons: [] } : d);
    };

    // ── Gemini se lanza PRIMERO (probablemente ya está en caché) ─
    const geminiPromise = expandQueryWithGemini(query);

    // ── Mientras Gemini responde, lanzamos Wave 0 con query crudo ─
    // (útil si query ya es en inglés — e.g. "home", "car")
    const wave0 = [];
    if (fmt !== 'png') {
        const pfx = collection !== 'all' && collection !== 'icons8-macos' ? collection : null;
        wave0.push(ifSearch(query, pfx, 40).then(d => (d.icons||[]).forEach(pushIF)));
    }

    // ── Esperar Gemini (normalmente ya está en caché = 0ms) ──────
    const geminiResult = await geminiPromise;
    const englishQuery = geminiResult.english;
    const extraTerms   = geminiResult.terms.filter(t => t.toLowerCase() !== query.toLowerCase());

    const isAlreadyEnglish = englishQuery.toLowerCase() === query.toLowerCase();
    if (!isAlreadyEnglish) {
        aiStatus.textContent = `🔄 "${query}" → "${englishQuery}" · buscando...`;
    } else {
        aiStatus.textContent = '🔍 Buscando...';
    }

    // ── WAVE 1: búsquedas con término inglés principal ───────────
    const wave1 = [];
    if (fmt !== 'png') {
        const pfx = collection !== 'all' && collection !== 'icons8-macos' ? collection : null;
        wave1.push(ifSearch(englishQuery, pfx, 80).then(d => (d.icons||[]).forEach(pushIF)));
        if (collection === 'all') {
            wave1.push(ifSearch(englishQuery, 'fluent-emoji-3d,fluent-emoji,logos,devicons,skill-icons,flat-color-icons', 50)
                .then(d => (d.icons||[]).forEach(pushIF)));
        }
    }

    if (fmt !== 'svg') {
        ['color','fluency','ios','3d-fluency'].forEach(platform => {
            wave1.push(fetchWithTimeout(
                fetch(`https://api.icons8.com/api/iconsets/v5/search?term=${encodeURIComponent(englishQuery)}&amount=40&platform=${platform}`)
                    .then(r => r.json()).then(d => {
                        (d.icons||[]).forEach(icon => push({
                            url: `https://img.icons8.com/${platform}/512/${icon.name}.png`,
                            source: `Icons8 ${platform}`, name: icon.name.replace(/-/g,' '), type: 'png',
                            id: `icons8-${platform}-${icon.id}`
                        }));
                    }).catch(() => {})
            , 4500));
        });

        wave1.push(fetchWithTimeout(
            fetch(`https://www.iconarchive.com/search?q=${encodeURIComponent(englishQuery)}&page=1&xml=1`)
                .then(r => r.text()).then(xml => {
                    if (!xml) return;
                    const doc = new DOMParser().parseFromString(xml, 'text/xml');
                    doc.querySelectorAll('item').forEach(item => {
                        const title = item.querySelector('title')?.textContent||'';
                        const url   = item.querySelector('enclosure')?.getAttribute('url')||'';
                        const guid  = item.querySelector('guid')?.textContent||url;
                        if (url) push({ url, source:'Icon Archive', name:title.replace(/ icon$/i,''), type:'png', id:`ia-${guid.split('/').pop()}` });
                    });
                }).catch(() => {})
        , 4000));
    }

    if (fmt !== 'png') {
        wave1.push(fetchWithTimeout(
            fetch(`https://www.svgrepo.com/api/search?q=${encodeURIComponent(englishQuery)}&limit=40`)
                .then(r => r.ok ? r.json() : {}).then(d => {
                    (d.vectors||[]).forEach(v => push({ url:v.url, source:'SVGRepo', name:v.title||'', type:'svg', id:`svgrepo-${v.id}` }));
                }).catch(() => {})
        , 4000));
    }

    // ── Esperar Wave 0 y Wave 1 juntos ───────────────────────────
    await Promise.allSettled([...wave0, ...wave1]);

    // ── MOSTRAR WAVE 1 progresivamente antes de Wave 2 ───────────
    if (results.length > 0) {
        aiStatus.textContent = `⏳ ${results.length} encontrados · buscando más...`;

    }

    // ── WAVE 2: sinónimos adicionales de Gemini ──────────────────
    if (extraTerms.length > 0) {
        const wave2 = [];


        if (fmt !== 'png') {
            const combined = extraTerms.slice(0,2).join(' ');
            const pfx = collection !== 'all' && collection !== 'icons8-macos' ? collection : null;
            wave2.push(ifSearch(combined, pfx, 50).then(d => (d.icons||[]).forEach(pushIF)));
            if (collection === 'all') {
                wave2.push(ifSearch(combined, 'logos,devicons,ph,tabler,material-symbols', 40)
                    .then(d => (d.icons||[]).forEach(pushIF)));
            }
            // Buscar cada sinónimo por separado también
            extraTerms.slice(0,3).forEach(t => {
                wave2.push(ifSearch(t, pfx, 30).then(d => (d.icons||[]).forEach(pushIF)));
            });
        }

        if (fmt !== 'svg') {
            ['color','fluency'].forEach(platform => {
                extraTerms.slice(0,3).forEach(t => {
                    wave2.push(fetchWithTimeout(
                        fetch(`https://api.icons8.com/api/iconsets/v5/search?term=${encodeURIComponent(t)}&amount=25&platform=${platform}`)
                            .then(r => r.json()).then(d => {
                                (d.icons||[]).forEach(icon => push({
                                    url: `https://img.icons8.com/${platform}/512/${icon.name}.png`,
                                    source: `Icons8 ${platform}`, name: icon.name.replace(/-/g,' '), type:'png',
                                    id: `icons8-${platform}-${icon.id}`
                                }));
                            }).catch(() => {})
                    , 4000));
                });
            });

            wave2.push(fetchWithTimeout(
                fetch(`https://www.iconarchive.com/search?q=${encodeURIComponent(extraTerms[0])}&page=1&xml=1`)
                    .then(r => r.text()).then(xml => {
                        if (!xml) return;
                        const doc = new DOMParser().parseFromString(xml, 'text/xml');
                        doc.querySelectorAll('item').forEach(item => {
                            const title = item.querySelector('title')?.textContent||'';
                            const url   = item.querySelector('enclosure')?.getAttribute('url')||'';
                            const guid  = item.querySelector('guid')?.textContent||url;
                            if (url) push({ url, source:'Icon Archive', name:title.replace(/ icon$/i,''), type:'png', id:`ia-${guid.split('/').pop()}` });
                        });
                    }).catch(() => {})
            , 4000));
        }

        // OpenMoji
        if (fmt !== 'png') {
            if (!window._openmojiData) {
                wave2.push(fetchWithTimeout(
                    fetch('https://raw.githubusercontent.com/hfg-gmuend/openmoji/master/data/openmoji.json')
                        .then(r => r.json()).then(d => { window._openmojiData = d; }).catch(() => {})
                , 5000));
            }
            wave2.push(Promise.resolve().then(() => {
                if (!window._openmojiData) return;
                const terms = geminiResult.terms.map(q => q.toLowerCase());
                window._openmojiData
                    .filter(e => terms.some(t => (e.annotation||'').toLowerCase().includes(t) || (e.tags||'').toLowerCase().includes(t)))
                    .slice(0, 30)
                    .forEach(e => push({ url:`https://cdn.jsdelivr.net/npm/openmoji@14.0.0/color/svg/${e.hexcode}.svg`, source:'OpenMoji', name:e.annotation||e.hexcode, type:'svg', id:`openmoji-${e.hexcode}` }));
            }));
        }

        await Promise.allSettled(wave2);


    }

    collecting = false;
    aiStatus.textContent = `✅ ${results.length} iconos encontrados`;
    _resultsCache[cacheKey] = [...results];
    return results;
}

// --- TAB NAVIGATION FIX ---
document.querySelectorAll('.panel-tab').forEach(tab => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', tab.dataset.tab + 'Tab');
    tab.setAttribute('aria-selected', String(tab.classList.contains('active')));
    tab.id = 'iconTab-' + tab.dataset.tab;
    const panel = document.getElementById(tab.dataset.tab + 'Tab');
    panel?.setAttribute('role', 'tabpanel');
    panel?.setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => {
        const targetId = tab.dataset.tab;

        // Actualizar tabs
        document.querySelectorAll('.panel-tab').forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected', 'false'); });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');

        // Actualizar contenidos
        document.querySelectorAll('.panel-tab-content').forEach(content => {
            content.classList.remove('active');
            content.style.display = 'none';
        });

        const activeContent = document.getElementById(targetId + 'Tab');
        if (activeContent) {
            activeContent.classList.add('active');
            activeContent.style.display = targetId === 'search' ? 'flex' : 'block';
        }
    });
});


// ===== INIT =====
const appVersion = 'v' + document.querySelector('meta[name="application-version"]').content;
document.getElementById('appVersion').textContent = appVersion;
document.title += ' ' + appVersion;

loadPresetList();
updateBgButtons();
displayRecentSearches();


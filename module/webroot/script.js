const MODULE_PATH = '/data/adb/modules/libinjector';
const LIBS_DIR = MODULE_PATH + '/libs';
let selectedLibs = [];
let logTimer = null;

function sh(cmd) {
    try {
        if (typeof ksu !== 'undefined' && ksu.exec) {
            const r = ksu.exec(cmd);
            return (r && r.stdout) ? r.stdout : '';
        }
        if (typeof exec === 'function') {
            return exec(cmd) || '';
        }
    } catch (e) {
        log('exec error: ' + e);
    }
    console.log('SH:', cmd);
    return '';
}

function shQuote(s) {
    return "'" + String(s).replace(/'/g, "'\\''") + "'";
}

function log(msg) {
    const el = document.getElementById('log');
    el.textContent = msg;
    if (logTimer) clearTimeout(logTimer);
    logTimer = setTimeout(() => { el.textContent = ''; }, 3500);
}

function loadTarget() {
    const t = sh('cat ' + MODULE_PATH + '/target.txt 2>/dev/null').trim();
    document.getElementById('packageInput').value = t;
    const s = document.getElementById('currentTarget');
    if (t) { s.textContent = 'Current: ' + t; s.className = 'status'; }
    else { s.textContent = 'No target set'; s.className = 'status none'; }
}

function savePackage() {
    const pkg = document.getElementById('packageInput').value.trim();
    if (!pkg) { log('Package name is empty'); return; }
    if (!/^[a-zA-Z0-9_.]+$/.test(pkg)) { log('Invalid package name'); return; }
    sh('echo ' + shQuote(pkg) + ' > ' + MODULE_PATH + '/target.txt');
    log('Target saved: ' + pkg);
    loadTarget();
}

function loadLibs() {
    const content = sh('cat ' + MODULE_PATH + '/config.txt 2>/dev/null');
    selectedLibs = content.split('\n').map(l => l.trim()).filter(l => l.startsWith('/'));
    renderLibs();
}

function renderLibs() {
    const list = document.getElementById('libList');
    if (selectedLibs.length === 0) {
        list.innerHTML = '<p class="empty">No libraries added yet.</p>';
        return;
    }
    list.innerHTML = selectedLibs.map((p, i) =>
        '<div class="lib-item"><span class="path">' + escapeHtml(p) + '</span><button class="remove" onclick="removeLib(' + i + ')">Remove</button></div>'
    ).join('');
}

function escapeHtml(s) {
    return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function addLibrary() {
    const picker = document.getElementById('filePicker');
    picker.value = '';
    picker.onchange = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (!file.name.endsWith('.so')) { log('Not a .so file'); return; }
        log('Reading ' + file.name + '...');
        const reader = new FileReader();
        reader.onload = (ev) => {
            const b64 = ev.target.result.split(',')[1];
            const dest = LIBS_DIR + '/' + file.name;
            sh('mkdir -p ' + LIBS_DIR);
            sh('echo ' + shQuote(b64) + ' | base64 -d > ' + shQuote(dest));
            sh('chmod 755 ' + shQuote(dest));
            const size = sh('stat -c %s ' + shQuote(dest) + ' 2>/dev/null').trim();
            if (!size || size === '0') { log('Copy failed (empty file)'); return; }
            if (!selectedLibs.includes(dest)) selectedLibs.push(dest);
            renderLibs();
            log('Added: ' + file.name + ' (' + size + ' bytes)');
        };
        reader.onerror = () => log('Failed to read file');
        reader.readAsDataURL(file);
    };
    picker.click();
}

function removeLib(i) {
    const p = selectedLibs[i];
    selectedLibs.splice(i, 1);
    renderLibs();
    log('Removed: ' + p.split('/').pop());
}

function applyChanges() {
    sh('mkdir -p ' + MODULE_PATH);
    const target = document.getElementById('packageInput').value.trim();
    if (target) sh('echo ' + shQuote(target) + ' > ' + MODULE_PATH + '/target.txt');
    if (selectedLibs.length === 0) sh(': > ' + MODULE_PATH + '/config.txt');
    else sh('echo ' + shQuote(selectedLibs.join('\n')) + ' > ' + MODULE_PATH + '/config.txt');
    sh('chmod 644 ' + MODULE_PATH + '/config.txt ' + MODULE_PATH + '/target.txt 2>/dev/null');
    log('Saved. Restart the target app.');
}

function refreshAll() { loadTarget(); loadLibs(); log('Refreshed'); }
document.addEventListener('DOMContentLoaded', refreshAll);

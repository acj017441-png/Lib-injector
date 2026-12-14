const MODULE_PATH = '/data/adb/modules/libinjector';
const LIBS_DIR = MODULE_PATH + '/libs';
let selectedLibs = [];
let logTimer = null;

// Universal Shell Execution Bridge (KSU / Magisk / MMRL / APatch)
function sh(cmd) {
    try {
        if (typeof ksu !== 'undefined' && ksu.exec) {
            return ksu.exec(cmd) || '';
        }
        if (typeof $exec !== 'undefined') {
            return $exec(cmd) || '';
        }
        if (typeof magisk !== 'undefined' && magisk.exec) {
            return magisk.exec(cmd) || '';
        }
        if (typeof exec === 'function') {
            return exec(cmd) || '';
        }
    } catch (e) {
        log('Bridge error: ' + e);
    }
    console.error('NO SHELL BRIDGE FOUND. CMD:', cmd);
    return 'ERROR: NO_BRIDGE';
}

function shQuote(s) {
    return "'" + String(s).replace(/'/g, "'\\''") + "'";
}

function log(msg) {
    const el = document.getElementById('log');
    if (!el) return;
    el.textContent = msg;
    if (logTimer) clearTimeout(logTimer);
    logTimer = setTimeout(() => { if (el) el.textContent = ''; }, 6000);
}

// ---------- TARGET ----------
function loadTarget() {
    const t = sh('cat ' + MODULE_PATH + '/target.txt 2>/dev/null').trim();
    const input = document.getElementById('packageInput');
    if (input && t !== 'ERROR: NO_BRIDGE') input.value = t;

    const s = document.getElementById('currentTarget');
    if (!s) return;
    if (t && t !== 'ERROR: NO_BRIDGE') {
        s.textContent = 'Current: ' + t;
        s.className = 'status';
    } else {
        s.textContent = t === 'ERROR: NO_BRIDGE' ? 'Shell bridge failed!' : 'No target set';
        s.className = 'status none';
    }
}

function savePackage() {
    const pkg = document.getElementById('packageInput').value.trim();
    if (!pkg) { log('Package name is empty'); return; }
    if (!/^[a-zA-Z0-9_.]+$/.test(pkg)) { log('Invalid package name'); return; }
    
    sh('mkdir -p ' + MODULE_PATH);
    const res = sh('echo ' + shQuote(pkg) + ' > ' + MODULE_PATH + '/target.txt && echo OK');
    if (res.includes('OK')) {
        log('Target saved: ' + pkg);
    } else {
        log('Failed to save target (no root/shell?)');
    }
    loadTarget();
}

// ---------- LIBS ----------
function loadLibs() {
    const content = sh('cat ' + MODULE_PATH + '/config.txt 2>/dev/null');
    if (content === 'ERROR: NO_BRIDGE') return;
    selectedLibs = content.split('\n').map(l => l.trim()).filter(l => l.startsWith('/'));
    renderLibs();
}

function renderLibs() {
    const list = document.getElementById('libList');
    if (!list) return;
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
    if (!picker) return;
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

            // Clean up old file, write new one, verify
            sh('rm -f ' + shQuote(dest));
            sh('echo ' + shQuote(b64) + ' | base64 -d > ' + shQuote(dest) + ' 2>/dev/null');
            sh('chmod 755 ' + shQuote(dest));
            
            const size = sh('stat -c %s ' + shQuote(dest) + ' 2>/dev/null').trim();
            if (!size || size === '0' || size.includes('ERROR')) {
                log('Copy failed! Check root permissions.');
                return;
            }
            if (!selectedLibs.includes(dest)) selectedLibs.push(dest);
            renderLibs();
            log('Added: ' + file.name + ' (' + size + ' bytes)');
        };
        reader.onerror = () => log('Failed to read picked file');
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

// ---------- APPLY ----------
function applyChanges() {
    sh('mkdir -p ' + MODULE_PATH);

    const target = document.getElementById('packageInput').value.trim();
    if (target) {
        sh('echo ' + shQuote(target) + ' > ' + MODULE_PATH + '/target.txt');
    }

    if (selectedLibs.length === 0) {
        sh(': > ' + MODULE_PATH + '/config.txt');
    } else {
        sh('echo ' + shQuote(selectedLibs.join('\n')) + ' > ' + MODULE_PATH + '/config.txt');
    }

    // Force readable permissions so zygote can read it
    sh('chmod 644 ' + MODULE_PATH + '/config.txt ' + MODULE_PATH + '/target.txt 2>/dev/null');
    
    // Verify write succeeded
    const check = sh('cat ' + MODULE_PATH + '/config.txt 2>/dev/null').trim();
    if (check.includes('ERROR')) {
        log('Save failed! Root not granted?');
    } else {
        log('Saved! Restart target app now.');
    }
}

function refreshAll() {
    loadTarget();
    loadLibs();
    log('Refreshed');
}

document.addEventListener('DOMContentLoaded', refreshAll);
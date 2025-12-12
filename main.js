/* app.js
   Behavior for the full educational project.
   - Keeps original content untouched (no changes to your HTML)
   - Adds interactive behavior to the added sections:
     * Vault (UI-only demo)
     * Analyzer (entropy, label, guess time)
     * Generator (configurable)
     * Sandbox (compare)
     * Breach checker (local demo list)
   - Responsive behavior not required from JS; CSS handles layout. JS only handles tool logic.
   - Comments are concise and human-friendly.
*/

/* ---------- Utilities ---------- */

// Guess character pool size based on char classes present
function guessPoolSize(pw) {
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 32; // rough estimate for symbols
  return Math.max(pool, 2);
}

// Estimate entropy (bits) = length * log2(pool)
function estimateEntropy(pw) {
  if (!pw) return 0;
  const pool = guessPoolSize(pw);
  const bits = pw.length * Math.log2(pool);
  return Math.round(bits);
}

// Convert bits to label, percent for meter, and seconds estimate
function entropyToInfo(bits) {
  if (bits < 28) return { label: 'Very weak', pct: 10, seconds: 1 };
  if (bits < 36) return { label: 'Weak', pct: 30, seconds: 60 };
  if (bits < 60) return { label: 'Moderate', pct: 60, seconds: 3600 };
  if (bits < 80) return { label: 'Strong', pct: 82, seconds: 3600 * 24 * 365 };
  return { label: 'Very strong', pct: 98, seconds: 3600 * 24 * 365 * 1000 };
}

// Pretty time helper
function prettyTime(sec) {
  if (sec < 60) return `${Math.round(sec)}s`;
  if (sec < 3600) return `${Math.round(sec/60)}m`;
  if (sec < 3600*24) return `${Math.round(sec/3600)}h`;
  if (sec < 3600*24*365) return `${Math.round(sec/(3600*24))}d`;
  return `${Math.round(sec/(3600*24*365))}y`;
}

// Simple clipboard helper
function copyText(text) {
  if (!text) return Promise.reject('empty');
  if (navigator.clipboard) return navigator.clipboard.writeText(text);
  const t = document.createElement('textarea');
  t.value = text; document.body.appendChild(t); t.select();
  try { document.execCommand('copy'); document.body.removeChild(t); return Promise.resolve(); } catch (e) { document.body.removeChild(t); return Promise.reject(e); }
}

/* ---------- DOM references for added sections ---------- */
/* Vault */
const vaultDemo = document.getElementById('vault-demo');
const seedBtn = createControlButton('Seed demo vault', 'seed-vault-btn');
const clearVaultBtn = createControlButton('Clear vault', 'clear-vault-btn');
/* Analyzer */
const analyzerInput = document.getElementById('analyzer-input');
const analyzerFill = document.getElementById('analyzer-fill');
const analyzerLabel = document.getElementById('analyzer-label');
const analyzerInfo = document.getElementById('analyzer-info');
/* Generator */
const genRange = document.getElementById('gen-range');
const genVal = document.getElementById('gen-val');
const genUpper = document.getElementById('g-upper');
const genLower = document.getElementById('g-lower');
const genNum = document.getElementById('g-num');
const genSym = document.getElementById('g-sym');
const genGenerate = document.getElementById('gen-generate');
const genCopy = document.getElementById('gen-copy');
const genOutput = document.getElementById('gen-output');
/* Sandbox */
const sandboxInput = document.getElementById('sandbox-input');
const sandboxAnalyze = document.getElementById('sandbox-analyze');
const sandboxCompare = document.getElementById('sandbox-compare');
const sandboxOutput = document.getElementById('sandbox-output');
/* Breach */
const breachInput = document.getElementById('breach-input');
const breachCheck = document.getElementById('breach-check');
const breachClear = document.getElementById('breach-clear');
const breachOutput = document.getElementById('breach-output');

/* Note: some controls (seed/clear) are created dynamically because your original HTML didn't include those specific buttons.
   They are inserted into the DOM here to keep the markup you provided unchanged.
*/

/* ---------- Demo data ---------- */
const demoLeaked = ['123456','password','qwerty','111111','letmein','welcome','iloveyou','admin','password1'];
let vault = [];
let nextId = 1;

/* ---------- Helper to create small control buttons and attach them near the vault demo ---------- */
function createControlButton(text, id) {
  const btn = document.createElement('button');
  btn.className = 'btn';
  btn.textContent = text;
  btn.id = id;
  return btn;
}

/* Insert seed/clear controls above vault-demo so user sees them */
(function insertVaultControls() {
  // find the parent topic block for vault (section id="pm-vault"), and insert controls at its end
  const pmVault = document.getElementById('pm-vault');
  if (!pmVault) return;
  const controls = document.createElement('div');
  controls.className = 'row';
  controls.style.marginTop = '8px';
  // style clear button as ghost
  clearVaultBtn.className = 'btn ghost';
  controls.appendChild(seedBtn);
  controls.appendChild(clearVaultBtn);
  const demoArea = document.getElementById('vault-demo');
  demoArea.parentNode.insertBefore(controls, demoArea);
})();

/* ---------- Vault rendering and interactions ---------- */
function renderVault() {
  vaultDemo.innerHTML = '';
  if (vault.length === 0) {
    const e = document.createElement('div');
    e.className = 'muted small';
    e.style.padding = '10px';
    e.textContent = 'Vault empty. Use "Seed demo vault" to add demo accounts.';
    vaultDemo.appendChild(e);
    return;
  }

  vault.forEach(item => {
    const el = document.createElement('div');
    el.className = 'vault-item';
    el.dataset.id = item.id;

    const fav = document.createElement('div'); fav.className = 'fav'; fav.textContent = item.site.charAt(0).toUpperCase();

    const meta = document.createElement('div'); meta.className = 'meta';
    const site = document.createElement('div'); site.className = 'site'; site.textContent = item.site;
    const user = document.createElement('div'); user.className = 'user'; user.textContent = item.username;

    meta.appendChild(site); meta.appendChild(user);

    const actions = document.createElement('div'); actions.className = 'actions';
    const copyBtn = document.createElement('button'); copyBtn.className = 'btn plain copy'; copyBtn.textContent = 'Copy';
    const revealBtn = document.createElement('button'); revealBtn.className = 'btn plain reveal'; revealBtn.textContent = 'Reveal';
    const editBtn = document.createElement('button'); editBtn.className = 'btn ghost edit'; editBtn.textContent = 'Edit';

    copyBtn.addEventListener('click', () => {
      copyText(item.password).then(()=> flash(copyBtn,'Copied')).catch(()=> flash(copyBtn,'Fail'));
    });

    revealBtn.addEventListener('click', () => revealTemporary(revealBtn, item.password));
    editBtn.addEventListener('click', () => {
      const val = prompt('Edit username', item.username);
      if (val !== null) { item.username = val.trim() || item.username; renderVault(); }
    });

    actions.appendChild(copyBtn); actions.appendChild(revealBtn); actions.appendChild(editBtn);
    el.appendChild(fav); el.appendChild(meta); el.appendChild(actions);
    vaultDemo.appendChild(el);
  });
}

function flash(el, text, ms=1200) {
  const prev = el.textContent;
  el.textContent = text;
  setTimeout(()=> el.textContent = prev, ms);
}

function revealTemporary(btn, pw, ms=5000) {
  const prev = btn.textContent;
  btn.textContent = pw;
  btn.disabled = true;
  let remaining = ms/1000;
  const t = setInterval(()=> {
    remaining--;
    if (remaining <= 0) {
      clearInterval(t);
      btn.textContent = prev;
      btn.disabled = false;
    } else {
      btn.textContent = `${pw} (${remaining}s)`;
    }
  }, 1000);
}

/* seed and clear events */
seedBtn.addEventListener('click', () => {
  vault.push({ id: nextId++, site: 'Github', username: 'you@dev.com', password: 'G!tH#bP4ssw0rd' });
  vault.push({ id: nextId++, site: 'Personal Mail', username: 'you@mail.com', password: 'P@ss12345' });
  renderVault();
});
clearVaultBtn.addEventListener('click', () => { vault = []; renderVault(); });

/* ---------- Analyzer logic ---------- */
if (analyzerInput) {
  analyzerInput.addEventListener('input', (e) => {
    const pw = e.target.value;
    const bits = estimateEntropy(pw);
    const info = entropyToInfo(bits);
    if (analyzerFill) analyzerFill.style.width = info.pct + '%';
    if (analyzerLabel) analyzerLabel.textContent = info.label;
    if (analyzerInfo) analyzerInfo.textContent = `Entropy: ${bits} bits | Guess time: ${prettyTime(info.seconds)}`;
  });
}

/* ---------- Generator logic ---------- */
if (genRange && genVal) {
  genVal.textContent = genRange.value;
  genRange.addEventListener('input', () => genVal.textContent = genRange.value);
}

function generatePassword(length, useUpper, useLower, useNums, useSymbols) {
  const pools = [];
  if (useUpper) pools.push('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
  if (useLower) pools.push('abcdefghijklmnopqrstuvwxyz');
  if (useNums) pools.push('0123456789');
  if (useSymbols) pools.push('!@#$%^&*()-_=+[]{};:,.<>/?`~');
  if (pools.length === 0) return '';
  let pw = '';
  for (let i=0;i<length;i++) {
    const pool = pools[Math.floor(Math.random() * pools.length)];
    pw += pool.charAt(Math.floor(Math.random() * pool.length));
  }
  // quick shuffle
  pw = pw.split('').sort(()=>Math.random()-0.5).join('');
  return pw;
}

if (genGenerate) {
  genGenerate.addEventListener('click', () => {
    const p = generatePassword(
      parseInt(genRange.value,10),
      genUpper.checked, genLower.checked, genNum.checked, genSym.checked
    );
    genOutput.textContent = p || '—';
  });
}
if (genCopy) {
  genCopy.addEventListener('click', () => {
    const t = genOutput.textContent;
    if (!t || t === '—') return flash(genCopy,'No pwd');
    copyText(t).then(()=> flash(genCopy,'Copied')).catch(()=> flash(genCopy,'Fail'));
  });
}

/* ---------- Sandbox logic ---------- */
if (sandboxAnalyze) {
  sandboxAnalyze.addEventListener('click', () => {
    const pw = (sandboxInput.value || '').trim();
    if (!pw) return sandboxOutput.textContent = 'Result: enter a password to test.';
    const bits = estimateEntropy(pw);
    const info = entropyToInfo(bits);
    sandboxOutput.textContent = `Result: ${info.label} — ${bits} bits — guess time ~ ${prettyTime(info.seconds)}.`;
  });
}
if (sandboxCompare) {
  sandboxCompare.addEventListener('click', () => {
    const user = (sandboxInput.value || '').trim();
    const gen = (genOutput && genOutput.textContent) ? genOutput.textContent.trim() : '';
    if (!user) return sandboxOutput.textContent = 'Result: enter your password first.';
    if (!gen || gen === '—') return sandboxOutput.textContent = 'Result: generate a password to compare.';
    const e1 = estimateEntropy(user);
    const e2 = estimateEntropy(gen);
    sandboxOutput.textContent = `Compare: yours = ${e1}b (${entropyToInfo(e1).label}) | gen = ${e2}b (${entropyToInfo(e2).label}) — delta ${Math.max(0,e2-e1)} bits.`;
  });
}

/* ---------- Breach checker logic ---------- */
if (breachCheck) {
  breachCheck.addEventListener('click', () => {
    const pw = (breachInput.value || '').trim();
    if (!pw) { breachOutput.textContent = 'Status: enter a password to check.'; return; }
    const found = demoLeaked.includes(pw);
    if (found) {
      breachOutput.textContent = 'Status: Found in demo leak list — do not use.';
      breachOutput.style.color = '#ffb4b4';
    } else {
      breachOutput.textContent = 'Status: Not found in demo list — not a guarantee.';
      breachOutput.style.color = '';
    }
  });
}
if (breachClear) {
  breachClear.addEventListener('click', () => { breachInput.value=''; breachOutput.textContent='Status: —'; });
}

/* ---------- Initialize: render any initial UI state ---------- */
renderVault();
// initialize analyzer readout (blank)
if (analyzerFill) analyzerFill.style.width = '0%';
if (analyzerLabel) analyzerLabel.textContent = '—';
if (analyzerInfo) analyzerInfo.textContent = 'Entropy: — bits | Guess time: —';

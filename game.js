// ============================================================
// TOTALLY UNACCOMPANIED — engine
// ============================================================
const W = 256, H = 240, PY = 180;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
ctx.imageSmoothingEnabled = false;

// ---------- sprites ----------
const SPR = {};
for (const [name, rows] of Object.entries(SPRITE_ROWS)) {
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (PAL[ch]) { x.fillStyle = PAL[ch]; x.fillRect(i, j, 1, 1); }
  }));
  SPR[name] = c;
}
SPR.momskate = SPR.mom;
SPR.dadwalk = SPR.dad;

function spr(name, x, y, sc = 1, flip = false) {
  const c = SPR[name]; if (!c) return;
  const w = c.width * sc, h = c.height * sc;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(c, Math.round(-w / 2), Math.round(-h / 2), w, h);
  ctx.restore();
}

// ---------- text ----------
const FONT = '"Press Start 2P", monospace';
function txt(s, x, y, col = '#fcfcfc', align = 'left', size = 8) {
  ctx.font = size + 'px ' + FONT; ctx.textBaseline = 'top'; ctx.textAlign = align;
  ctx.fillStyle = '#000'; ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
function wrap(s, n) {
  const out = []; let cur = '';
  for (const w of s.split(' ')) {
    if ((cur ? cur + ' ' + w : w).length > n) { if (cur) out.push(cur); cur = w; }
    else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- input ----------
const keys = {}, prev = {}, tapped = {}, digitQ = [];
const KEYMAP = { ArrowLeft:'L', a:'L', A:'L', ArrowRight:'R', d:'R', D:'R', ArrowUp:'U', w:'U', W:'U',
  ArrowDown:'D', s:'D', S:'D', z:'TL', Z:'TL', j:'TL', x:'TR', X:'TR', k:'TR', ' ':'OK', Enter:'OK' };
for (let i = 0; i < 10; i++) KEYMAP[String(i)] = 'N' + i;
KEYMAP['*'] = 'N*'; KEYMAP['#'] = 'N#';
addEventListener('keydown', e => { const k = KEYMAP[e.key]; if (k) { if (k[0] === 'N' && !e.repeat) digitQ.push(k.slice(1)); if (!keys[k]) tapped[k] = true; keys[k] = true; e.preventDefault(); unlockAudio(); } });
addEventListener('keyup', e => { const k = KEYMAP[e.key]; if (k) keys[k] = false; });
document.querySelectorAll('[data-k]').forEach(b => {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); tapped[k] = true; keys[k] = true; unlockAudio(); };
  const off = e => { e.preventDefault(); keys[k] = false; };
  b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
});
const hit = k => !!tapped[k];
const anyOK = () => hit('OK') || hit('TL') || hit('TR');

// ---------- sound ----------
let ac = null;
function unlockAudio() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {} }
function beep(f, d = 0.08, type = 'square', v = 0.04) {
  if (!ac) return;
  try {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = v;
    o.connect(g); g.connect(ac.destination);
    o.start(); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d); o.stop(ac.currentTime + d + 0.02);
  } catch (e) {}
}
// noise explosion: filtered white noise with a falling low-pass + a sub thump
function boom(len = 0.7, vol = 0.18) {
  if (!ac) return;
  try {
    const n = Math.floor(ac.sampleRate * len), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.2);
    const src = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = buf; lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, ac.currentTime); lp.frequency.exponentialRampToValueAtTime(120, ac.currentTime + len);
    g.gain.value = vol; src.connect(lp); lp.connect(g); g.connect(ac.destination); src.start();
    const o = ac.createOscillator(), og = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(110, ac.currentTime); o.frequency.exponentialRampToValueAtTime(30, ac.currentTime + 0.4);
    og.gain.setValueAtTime(0.25, ac.currentTime); og.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.45);
    o.connect(og); og.connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.5);
  } catch (e) {}
}
const mineDrop = () => { beep(160, 0.06, 'square', 0.06); setTimeout(() => beep(1400, 0.025, 'square', 0.03), 60); };
const mineArm = () => { beep(1760, 0.03, 'square', 0.025); setTimeout(() => beep(1760, 0.03, 'square', 0.025), 90); };
const jingle = notes => notes.forEach((n, i) => setTimeout(() => beep(n, 0.12), i * 110));

// ---------- game state ----------
let T = 0, idx = 0, mode = 'title', score = 0, hearts = 3, shake = 0;
let tally = { c: 0, r: 0, trivia: 0, triviaTotal: 0 };
let st = null, enc = null, card = null, popups = [];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function pop(t) { popups = [{ t, timer: 100 }]; }

function resetGame() { idx = 0; score = 0; hearts = 3; tally = { c: 0, r: 0, trivia: 0, triviaTotal: 0 }; runStep(); }
function next() { idx++; runStep(); }
function runStep() {
  const s = SCRIPT[idx]; mode = s.t;
  if (s.t === 'stage') startStage(s.id);
  if (s.t === 'enc') {
    const e = Object.assign({}, s.e);
    if (e.choices[0].k === 'T') e.choices = e.choices.map(c => [Math.random(), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]);
    enc = { e, i: 0, ch: 0, phase: 'lines', sel: 0, res: '' };
  }
  if (s.t === 'card') card = { s, i: 0, ch: 0 };
  if (s.t === 'kick') startKick(s);
  if (s.t === 'dive') startDive(s);
  if (s.t === 'dial') startDial(s);
  if (s.t === 'pinball') startPin(s);
  if (s.t === 'mines') startMines(s);
  if (s.t === 'show') startShow(s);
  if (s.t === 'end') jingle([523, 659, 784, 1047, 784, 1047]);
}

// ============================================================
// STAGES (Paperboy-style scroller)
// ============================================================
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

const HAZ = {
  suitcase:  { vx: 0.7, ouch: 'TRIPPED ON A SUITCASE!' },
  biz:       { vx: 0.3, ouch: '"FLIGHT DELAYED!!" -A GUY' },
  puddle:    { vx: 0, ouch: 'SLIPPED IN MOM\'S BEER!' },
  momskate:  { wave: 50, ouch: '"THAT DOESA NOTTA GO THERE!" -MAMA JULIE' },
  foot:      { vx: 0, edge: true, ouch: 'TRIPPED OVER A FOOT!' },
  cart:      { vx: 0, vd: -0.7, ouch: 'HIT BY THE DRINK CART!' },
  attendant: { vx: 0.9, ouch: '"SIT DOWN, PLEASE."' },
  ball:      { vx: 1.6, ouch: 'EIGHT BALL, CORNER POCKET!' },
  ants:      { vx: 0.4, ouch: 'ANTS IN YOUR PANTS!' },
  schooner:  { vx: 0, ouch: 'SPILLED A SCHOONER OF BUD!' },
  dadwalk:   { vx: 0.5, ouch: '"WOW. OKAY." -DAD' },
  skater:    { vx: 1.8, ouch: 'SKATEBOARD TO THE SHIN!' },
  mosh:      { wave: 40, ouch: 'SUCKED INTO THE MOSH PIT!' },
  guard:     { vx: 0.6, ouch: '"ALL AGES MEANS ALL AGES, KID."' }
};

function startStage(id) {
  const c = STAGES[id], r = rng(Date.now() & 0xffff);
  const objs = [];
  for (let d = 200; d < c.len - 100; d += 80 + Math.floor(r() * 60)) {
    const left = r() < 0.5;
    objs.push({ k: 'target', spr: c.target, x: left ? 24 : 232, d, left, hit: false });
  }
  for (let d = 320; d < c.len - 120; d += 60 + Math.floor(r() * 55)) {
    const name = c.hazards[Math.floor(r() * c.hazards.length)], h = HAZ[name];
    const o = { k: 'haz', spr: name, d, x: 72 + r() * 112, vx: (h.vx || 0) * (r() < 0.5 ? -1 : 1), vd: h.vd || 0, base: 128, ph: r() * 6, h };
    if (h.edge) { o.left = r() < 0.5; o.x = o.left ? 66 : 190; }
    if (h.wave) o.base = 90 + r() * 76;
    objs.push(o);
  }
  c.pickups.forEach((p, i) => objs.push({ k: 'pick', spr: p, x: 80 + r() * 96, d: Math.floor(c.len * (i + 1) / (c.pickups.length + 1)) + 30, got: false }));
  st = { c, objs, px: 128, d: 0, spd: 1.2, proj: [], cool: 0, inv: 0, punk: 0, hits: 0,
    total: objs.filter(o => o.k === 'target').length, phase: 'intro', timer: 0 };
  popups = [];
}

function updStage() {
  const s = st, c = s.c;
  if (s.phase === 'intro') { if (anyOK()) { s.phase = 'play'; beep(660); } return; }
  if (s.phase === 'clear') { s.timer++; if (s.timer > 40 && anyOK()) next(); return; }
  if (s.phase === 'over') { if (anyOK()) { hearts = 3; startStage(SCRIPT[idx].id); } return; }

  if (keys.L) s.px -= 1.7;
  if (keys.R) s.px += 1.7;
  s.px = clamp(s.px, 62, 194);
  const want = keys.U ? 2.2 : keys.D ? 0.5 : 1.2;
  s.spd += (want - s.spd) * 0.1;
  s.d += s.spd;

  if (s.cool > 0) s.cool--;
  let tl = hit('TL'), tr = hit('TR');
  if (hit('OK')) { if (s.px < 128) tl = true; else tr = true; }
  if ((tl || tr) && s.cool === 0) {
    s.proj.push({ x: s.px + (tl ? -10 : 10), d: s.d + 4, vx: tl ? -3.4 : 3.4 });
    s.cool = 10; beep(880, 0.04);
  }
  for (const p of s.proj) { p.x += p.vx; p.d += s.spd + 0.5; }

  for (const p of s.proj) for (const o of s.objs) {
    if (o.k === 'target' && !o.hit && Math.abs(p.x - o.x) < 14 && Math.abs(p.d - o.d) < 14) {
      o.hit = true; p.dead = true; s.hits++; score += 250; pop(c.targetMsg + ' +250'); beep(1320, 0.1);
    }
  }
  if (c.missMsg && s.proj.some(p => !p.dead && (p.x <= -10 || p.x >= W + 10))) { pop(c.missMsg); beep(180, 0.15, 'triangle'); }
  s.proj = s.proj.filter(p => !p.dead && p.x > -10 && p.x < W + 10);

  for (const o of s.objs) {
    if (o.k === 'haz' && !o.dead) {
      if (o.h.wave) o.x = o.base + Math.sin(T * 0.04 + o.ph) * o.h.wave;
      else if (o.vx) { o.x += o.vx; if (o.x < 66 || o.x > 190) o.vx *= -1; }
      if (Math.abs(o.d - s.d) < 200) o.d += o.vd;
      const sp = SPR[o.spr];
      if (Math.abs(o.x - s.px) < sp.width / 2 + 8 && Math.abs(o.d - s.d) < sp.height / 2 + 4) {
        if (s.punk > 0) { o.dead = true; score += 100; pop('SMASHED IT! +100'); beep(160, 0.12, 'sawtooth'); }
        else if (s.inv === 0) {
          hearts--; s.inv = 90; shake = 8; pop(o.h.ouch); beep(110, 0.3, 'sawtooth');
          if (hearts <= 0) { s.phase = 'over'; jingle([392, 330, 262, 196]); }
        }
      }
    }
    if (o.k === 'pick' && !o.got && Math.abs(o.x - s.px) < 16 && Math.abs(o.d - s.d) < 14) {
      o.got = true; const p = PICKUPS[o.spr];
      if (p.pts) score += p.pts;
      if (p.heart) hearts = Math.min(5, hearts + p.heart);
      if (p.punk) s.punk = p.punk;
      pop((c.pickMsgs && c.pickMsgs[o.spr]) || p.msg); jingle([784, 988, 1175]);
    }
  }
  if (s.inv > 0) s.inv--;
  if (s.punk > 0) s.punk--;
  if (s.d >= c.len) { s.phase = 'clear'; s.timer = 0; s.bonus = s.hits * 100; score += s.bonus; jingle([523, 659, 784, 1047]); }
}

const sy = d => PY - (d - st.d);

function drawStageBG() {
  const s = st, off = s.d;
  const L = 52, R = 204;
  if (s.c.bg === 'airport' || s.c.bg === 'dfw') {
    const dfw = s.c.bg === 'dfw';
    ctx.fillStyle = dfw ? '#e4c890' : '#d8d8d8'; ctx.fillRect(L, 0, R - L, H);
    ctx.fillStyle = dfw ? '#c89858' : '#bcbcbc';
    for (let y = -16 + (off % 32); y < H; y += 16)
      for (let x = L; x < R; x += 16)
        if (((x - L) / 16 + Math.floor((y - off % 32) / 16)) % 2 === 0) ctx.fillRect(x, y, 16, 16);
    ctx.fillStyle = dfw ? '#881400' : '#24188c'; ctx.fillRect(0, 0, L, H); ctx.fillRect(R, 0, W - R, H);
    ctx.fillStyle = dfw ? '#e45c10' : '#4428bc';
    for (let y = -8 + (off % 8); y < H; y += 8) for (let x = 2; x < L; x += 8) { ctx.fillRect(x, y, 2, 2); ctx.fillRect(R + x, y + 4, 2, 2); }
  } else if (s.c.bg === 'aisle') {
    ctx.fillStyle = '#0000a8'; ctx.fillRect(L, 0, R - L, H);
    ctx.fillStyle = '#2038ec';
    for (let y = -12 + (off % 12); y < H; y += 12) for (let x = L + 4; x < R; x += 12) ctx.fillRect(x, y, 3, 3);
    ctx.fillStyle = '#bcbcbc'; ctx.fillRect(0, 0, L, H); ctx.fillRect(R, 0, W - R, H);
    const pitch = 26;
    for (let y = -pitch + (off % pitch); y < H; y += pitch) {
      const row = Math.floor((off - y) / pitch);
      [[4, 'L'], [R + 4, 'R']].forEach(([x, side]) => {
        ctx.fillStyle = '#5c5c8c'; ctx.fillRect(x, y, 44, 18);
        ctx.fillStyle = '#7c7cbc'; ctx.fillRect(x, y, 44, 4);
        const hair = ['#5c2c08', '#f8d878', '#000', '#a05030', '#7c7c7c'][(Math.abs(row) * 7 + (side === 'L' ? 1 : 3)) % 5];
        ctx.fillStyle = hair; ctx.fillRect(x + 8, y + 6, 8, 7); ctx.fillRect(x + 28, y + 6, 8, 7);
      });
    }
    ctx.fillStyle = '#7c7c7c'; ctx.fillRect(L - 3, 0, 3, H); ctx.fillRect(R, 0, 3, H);
  } else if (s.c.bg === 'weevil') {
    ctx.fillStyle = '#a05030'; ctx.fillRect(L, 0, R - L, H);
    ctx.fillStyle = '#5c2c08';
    for (let y = -10 + (off % 10); y < H; y += 10) ctx.fillRect(L, y, R - L, 1);
    for (let y = -40 + (off % 40); y < H; y += 40) for (let x = L + 20; x < R; x += 40) ctx.fillRect(x, y, 1, 10);
    ctx.fillStyle = '#1c0c04'; ctx.fillRect(0, 0, L, H); ctx.fillRect(R, 0, W - R, H);
    for (let y = -60 + (off % 60); y < H; y += 60) {
      ctx.fillStyle = (Math.floor((off - y) / 60) % 2) ? '#d82800' : '#3cbcfc';
      ctx.fillRect(6, y + 10, 4, 18); ctx.fillRect(R + 42, y + 30, 4, 18);
    }
  } else if (s.c.bg === 'kitchen') {
    ctx.fillStyle = '#fcfcfc'; ctx.fillRect(L, 0, R - L, H);
    ctx.fillStyle = '#f0d080';
    for (let y = -16 + (off % 32); y < H; y += 16)
      for (let x = L; x < R; x += 16)
        if (((x - L) / 16 + Math.floor((y - off % 32) / 16)) % 2 === 0) ctx.fillRect(x, y, 16, 16);
    // Dad's house: windows. So many windows.
    ctx.fillStyle = '#fcfcfc'; ctx.fillRect(0, 0, L, H); ctx.fillRect(R, 0, W - R, H);
    for (let y = -40 + (off % 40); y < H; y += 40) {
      [3, R + 3].forEach(x => {
        ctx.fillStyle = '#3cbcfc'; ctx.fillRect(x, y + 3, 42, 35);
        ctx.fillStyle = '#a4e4fc'; ctx.fillRect(x + 2, y + 5, 8, 2); ctx.fillRect(x + 24, y + 5, 6, 2);
        ctx.fillStyle = '#fcfcfc'; ctx.fillRect(x + 8, y + 14, 1, 1); ctx.fillRect(x + 31, y + 25, 1, 1); ctx.fillRect(x + 15, y + 30, 1, 1);
        ctx.fillStyle = '#fcfcfc'; ctx.fillRect(x + 20, y + 3, 2, 35); ctx.fillRect(x, y + 20, 42, 2);
      });
    }
    ctx.fillStyle = '#5c2c08'; ctx.fillRect(L - 3, 0, 3, H); ctx.fillRect(R, 0, 3, H);
    // ant trail along the floor
    ctx.fillStyle = '#000';
    for (let y = -6 + (off % 6); y < H; y += 6) { ctx.fillRect(L + 3, y, 1, 1); ctx.fillRect(R - 4, y + 3, 1, 1); }
  } else if (s.c.bg === 'street') {
    ctx.fillStyle = '#242424'; ctx.fillRect(L, 0, R - L, H);
    ctx.fillStyle = '#f8d878';
    for (let y = -24 + (off % 24); y < H; y += 24) ctx.fillRect(127, y, 2, 12);
    ctx.fillStyle = '#2c2c44'; ctx.fillRect(0, 0, L, H); ctx.fillRect(R, 0, W - R, H);
    ctx.fillStyle = '#1c1c30';
    for (let y = -20 + (off % 20); y < H; y += 20) { ctx.fillRect(0, y, L, 1); ctx.fillRect(R, y, W - R, 1); }
    for (let y = -90 + (off % 90); y < H; y += 90) {
      ctx.fillStyle = 'rgba(248,216,120,.16)';
      ctx.beginPath(); ctx.arc(L, y + 20, 24, 0, 7); ctx.arc(R, y + 65, 24, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#d8d8d8'; ctx.fillRect(L - 2, 0, 2, H); ctx.fillRect(R, 0, 2, H);
  }
}

function drawStage() {
  const s = st;
  drawStageBG();
  for (const o of s.objs) {
    const y = sy(o.d); if (y < -40 || y > H + 40) continue;
    if (o.k === 'target') {
      spr(o.spr, o.x, y, 1, !o.left);
      if (o.hit) txt('OK', o.x, y - 18, '#58d854', 'center');
    } else if (o.k === 'haz' && !o.dead) {
      spr(o.spr, o.x, y, 1, o.spr === 'foot' ? !o.left : o.vx < 0);
    } else if (o.k === 'pick' && !o.got) {
      const b = Math.sin(T * 0.15) * 2;
      ctx.fillStyle = T % 20 < 10 ? '#f8d878' : '#fcfcfc';
      ctx.fillRect(o.x - 1, y - 14 + b, 2, 2);
      spr(o.spr, o.x, y + b, 1);
    }
  }
  for (const p of s.proj) spr(s.c.ammo, p.x, sy(p.d));
  // player: JD + Jen on a luggage cart
  if (!(s.inv > 0 && T % 6 < 3)) {
    const y = PY;
    ctx.fillStyle = s.punk > 0 ? ['#d82800', '#f8d878', '#58d854', '#3cbcfc'][Math.floor(T / 4) % 4] : '#7c7c7c';
    ctx.fillRect(s.px - 15, y + 4, 30, 6);
    ctx.fillStyle = '#000'; ctx.fillRect(s.px - 13, y + 10, 4, 3); ctx.fillRect(s.px + 9, y + 10, 4, 3);
    spr('jd', s.px - 7, y - 4);
    spr('jen', s.px + 7, y - 4);
  }
  drawHUD();
  if (s.phase === 'intro') introBox(s.c.name, s.c.goal, ['ARROWS MOVE  UP/DN SPEED', 'Z / X  THROW LEFT/RIGHT']);
  if (s.phase === 'clear') {
    box(32, 70, 192, 92);
    txt('STAGE CLEAR!', 128, 82, '#f8d878', 'center');
    txt('TARGETS ' + s.hits + '/' + s.total, 128, 104, '#fcfcfc', 'center');
    txt('BONUS +' + s.bonus, 128, 118, '#58d854', 'center');
    if (s.timer > 40 && T % 60 < 40) txt('PRESS START', 128, 140, '#f878f8', 'center');
  }
  if (s.phase === 'over') {
    box(32, 70, 192, 92);
    txt('BUSTED!', 128, 84, '#d82800', 'center', 16);
    txt('A GROWN-UP CAUGHT YOU.', 128, 110, '#fcfcfc', 'center');
    if (T % 60 < 40) txt('PRESS START TO RETRY', 128, 136, '#f878f8', 'center');
  }
}

function drawHUD() {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 14);
  txt('SCORE ' + String(score).padStart(6, '0'), 4, 3, '#fcfcfc');
  for (let i = 0; i < hearts; i++) spr('heart', 248 - i * 9, 7);
  if (mode === 'stage' && st && st.punk > 0) txt('PUNK!', 150, 3, '#d82800');
  if (popups.length) {
    const p = popups[0]; p.timer--;
    if (p.timer <= 0) popups = [];
    else { const ls = wrap(p.t, 28), py = mode === 'dial' ? 216 : ['dive', 'mines', 'kick', 'pinball'].includes(mode) ? 32 : 20; ls.forEach((l, i) => txt(l, 128, py + i * 10, '#f8d878', 'center')); }
  }
}


// Intro panel that sizes itself to its text, so nothing can overlap
function introBox(title, body, controls) {
  const lines = wrap(body, 26);
  const h = 24 + lines.length * 11 + 6 + controls.length * 11 + 20;
  const y0 = Math.max(16, Math.round((H - h) / 2));
  box(12, y0, 232, h);
  txt(title, 128, y0 + 8, '#f8d878', 'center');
  let y = y0 + 24;
  lines.forEach(l => { txt(l, 128, y, '#fcfcfc', 'center'); y += 11; });
  y += 6;
  controls.forEach(c => { txt(c, 128, y, '#3cbcfc', 'center'); y += 11; });
  if (T % 60 < 40) txt('PRESS START', 128, y + 2, '#f878f8', 'center');
}

function box(x, y, w, h) {
  ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#fcfcfc'; ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, w - 4, h - 4);
}

// ============================================================
// ENCOUNTERS
// ============================================================
function updEnc() {
  const E = enc, e = E.e;
  if (E.phase === 'lines') {
    const full = e.lines[E.i];
    if (E.ch < full.length) { E.ch += 1.5; if (anyOK()) E.ch = full.length; return; }
    if (anyOK()) { beep(660, 0.04); E.i++; E.ch = 0; if (E.i >= e.lines.length) { E.phase = 'choose'; E.sel = 0; } }
  } else if (E.phase === 'choose') {
    if (hit('U')) { E.sel = (E.sel + e.choices.length - 1) % e.choices.length; beep(440, 0.03); }
    if (hit('D')) { E.sel = (E.sel + 1) % e.choices.length; beep(440, 0.03); }
    if (anyOK()) {
      const c = e.choices[E.sel];
      if (c.k === 'C') tally.c++;
      if (c.k === 'R') tally.r++;
      if (c.k === 'T') { tally.triviaTotal++; if (c.ok) { tally.trivia++; jingle([784, 988, 1175, 1568]); } else beep(150, 0.3, 'sawtooth'); }
      else jingle([660, 880]);
      if (c.k !== 'T' || c.ok) score += c.pts || 0;
      if (c.heart) hearts = Math.min(5, hearts + c.heart);
      E.res = c.res; E.ch = 0; E.phase = 'res';
    }
  } else {
    if (E.ch < E.res.length) { E.ch += 1.5; if (anyOK()) E.ch = E.res.length; return; }
    if (anyOK()) next();
  }
}

function drawEnc() {
  const E = enc, e = E.e;
  ctx.fillStyle = e.bg || '#000'; ctx.fillRect(0, 0, W, 132);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 104, W, 28);
  const who = e.spr2 && Math.floor(T / 45) % 2 ? e.spr2 : e.spr;
  const tall = SPR[who].height > 20;
  spr(who, 70, tall ? 66 : 70, tall ? 3 : 4);
  spr('jd', 168, 84, 3); spr('jen', 214, 84, 3);
  drawHUD();
  box(0, 132, W, 108);
  ctx.fillStyle = '#d82800'; ctx.fillRect(8, 126, e.who.length * 8 + 12, 14);
  txt(e.who, 14, 129, '#fcfcfc');
  if (E.phase === 'lines' || E.phase === 'res') {
    const full = E.phase === 'lines' ? e.lines[E.i] : E.res;
    const shown = full.slice(0, Math.floor(E.ch));
    wrap(shown, 29).slice(0, 8).forEach((l, i) => txt(l, 12, 148 + i * 11));
    if (E.ch >= full.length && T % 40 < 25) txt('v', 240, 226, '#f8d878');
  } else {
    let y = 146;
    const trivia = e.choices[0].k === 'T';
    if (trivia) { wrap(e.lines[e.lines.length - 1], 29).slice(0, 4).forEach(l => { txt(l, 12, y, '#3cbcfc'); y += 10; }); y += 4; }
    e.choices.forEach((c, i) => {
      const ls = wrap(c.l, 27), sel = i === E.sel;
      if (sel) txt('>', 8, y, '#f8d878');
      ls.forEach((l, j) => txt(l, 20, y + j * 10, sel ? '#f8d878' : '#bcbcbc'));
      y += ls.length * 10 + (trivia ? 3 : 6);
    });
    if (!trivia) txt('CONFRONT OR RETRACT?', 128, 228, '#3cbcfc', 'center');
  }
}


// ============================================================
// KICK — field goals through Dad's PVC goal post
// ============================================================
let kk = null;
const KICK_TALK = {
  good: [['DAD', 'Hm. Lucky.'], ['DEREK', 'PUNK! ROCK!'], ['BRAD', 'Beautiful form!'], ['DAD', 'I would have aimed more left. But fine.'], ['DEREK', 'RIGHT THROUGH THE PIPES!'], ['JD', 'PATRIOTS, CALL ME!'], ['JEN', '"TRIPPIN\' BILLIES!"']],
  miss: [['DAD', 'Interesting choice.'], ['DAD', "That's fine. It's fine."], ['DEREK', 'The PVC FLINCHED, man!'], ['BRAD', 'Shake it off! You got this!'], ['DAD', 'Brad never missed that one.']]
};
function startKick(s) { kk = { s, dists: s.dists, n: 0, made: 0, timer: 0 }; newKick(); kk.phase = 'intro'; }
function newKick() {
  const k = kk, d = k.dists[k.n];
  k.dist = d; k.sc = 1.25 - d / 80;
  k.wind = Math.round((Math.random() * 2 - 1) * (3 + d / 5));
  k.need = 0.3 + d * 0.011;
  k.phase = 'aim'; k.t0 = T; k.t = 0; k.aim = 0; k.power = 0; k.out = null;
}
function updKick() {
  const k = kk;
  if (k.phase === 'intro') { if (anyOK()) { k.phase = 'aim'; k.t0 = T; beep(660); } return; }
  if (k.phase === 'aim') {
    k.aim = Math.sin((T - k.t0) * (0.045 + k.dist / 1600));
    if (anyOK()) { k.phase = 'power'; k.t0 = T; beep(880, 0.04); }
    return;
  }
  if (k.phase === 'power') {
    const x = ((T - k.t0) * (0.016 + k.dist / 4000)) % 2; k.power = x < 1 ? x : 2 - x;
    if (anyOK()) {
      k.finalX = 128 + k.aim * 70 + k.wind;
      const half = 30 * k.sc;
      k.out = k.power < k.need ? 'SHORT' : k.finalX < 128 - half ? 'WIDE LEFT' : k.finalX > 128 + half ? 'WIDE RIGHT' : 'GOOD';
      k.phase = 'fly'; k.t = 0; beep(180, 0.15, 'triangle', 0.1);
    }
    return;
  }
  if (k.phase === 'fly') {
    k.t += 1 / 70;
    if (k.t >= (k.out === 'SHORT' ? 1 : 1.15)) {
      k.phase = 'result'; k.timer = 0;
      const good = k.out === 'GOOD';
      if (good) { k.made++; k.pts = 300 + k.dist * 10; score += k.pts; jingle([784, 988, 1175, 1568]); }
      else { k.pts = 0; beep(150, 0.3, 'sawtooth'); }
      const pool = KICK_TALK[good ? 'good' : 'miss']; k.talk = pool[Math.floor(Math.random() * pool.length)];
    }
    return;
  }
  if (k.phase === 'result') {
    k.timer++;
    if (k.timer > 30 && anyOK()) { k.n++; if (k.n >= k.dists.length) { k.phase = 'done'; k.timer = 0; jingle([523, 659, 784, 1047]); } else newKick(); }
    return;
  }
  if (k.phase === 'done') { k.timer++; if (k.timer > 30 && anyOK()) next(); }
}
function ballPos(k) {
  const cb = 78, base = cb + 18 * k.sc, startY = 214, t = k.t;
  if (k.out === 'SHORT') {
    const p = Math.max(0.25, (k.power / k.need) * 0.85);
    const gy = startY + (base - startY) * t * p, x = 128 + (k.finalX - 128) * t * p;
    const h = Math.sin(Math.PI * t) * 60 * k.power * (1 - t * p * 0.4);
    return { x, y: gy - h, gy, s: 2 - 1.2 * t * p };
  }
  const gy = startY + (base - startY) * t, x = 128 + (k.finalX - 128) * t;
  const H0 = ((base - cb) + 6 + 25 * (k.power - k.need)) / Math.sin(Math.PI * 0.8);
  const h = Math.sin(Math.PI * Math.min(t, 1.2) * 0.8) * H0;
  return { x, y: gy - h, gy, s: Math.max(0.6, 2 - 1.3 * t) };
}
function drawKick() {
  const k = kk, sc = k.sc, half = 30 * sc, cb = 78, top = cb - 44 * sc, base = cb + 18 * sc;
  // sky, trees, grass
  ctx.fillStyle = '#3cbcfc'; ctx.fillRect(0, 0, W, 46);
  ctx.fillStyle = '#fcfcfc';
  [[30, 22], [150, 18], [210, 30]].forEach(([x, y]) => { const xx = (x + T * 0.1) % (W + 40) - 20; ctx.fillRect(xx, y, 24, 6); ctx.fillRect(xx + 5, y - 4, 14, 4); });
  ctx.fillStyle = '#005800'; for (let x = -4; x < W; x += 14) ctx.fillRect(x, 38, 12, 12);
  ctx.fillStyle = '#00a800'; ctx.fillRect(0, 48, W, 10);
  for (let y = 58, i = 0; y < H; y += 12, i++) { ctx.fillStyle = i % 2 ? '#4cc844' : '#58d854'; ctx.fillRect(0, y, W, 12); }
  ctx.strokeStyle = '#fcfcfc'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(30, H); ctx.lineTo(100, 58); ctx.moveTo(226, H); ctx.lineTo(156, 58); ctx.stroke();
  const ball = k.phase === 'fly' || k.phase === 'result' ? ballPos(k) : null;
  const drawBall = () => {
    if (!ball) return;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(ball.x - 3 * ball.s, ball.gy - 1, 6 * ball.s, 2);
    spr('football', ball.x, ball.y, ball.s, Math.floor(T / 4) % 2 === 0);
  };
  if (ball && k.t > 1) drawBall();
  // PVC goal post (slightly crooked, as assembled by Dad)
  ctx.fillStyle = '#fcfcfc';
  ctx.fillRect(127, cb, 2, base - cb);
  ctx.fillRect(128 - half, cb, half * 2, 2);
  ctx.fillRect(128 - half - 1, top, 2, cb - top + 2);
  ctx.fillRect(128 + half - 1, top + 2, 2, cb - top);
  ctx.fillStyle = '#bcbcbc';
  ctx.fillRect(128 - half - 2, cb - 1, 4, 4); ctx.fillRect(128 + half - 2, cb - 1, 4, 4); ctx.fillRect(126, cb - 1, 4, 4); ctx.fillRect(126, base - 2, 4, 3);
  // family on the sideline
  spr('dad', 20, 168, 2); spr('derek', 214, 150, 2);
  const kicker = k.n % 2 === 0 ? 'jd' : 'jen';
  spr('brad', 150, 206, 2);
  spr(kicker, k.phase === 'fly' || k.phase === 'result' ? 116 : 106, 208, 2);
  if (!ball) spr('football', 128, 216, 2, false);
  if (ball && k.t <= 1) drawBall();
  if (k.phase === 'aim') {
    const tx = 128 + k.aim * 70;
    ctx.fillStyle = '#f8d878';
    for (let i = 0; i <= 10; i++) ctx.fillRect(128 + (tx - 128) * i / 10 - 1, 214 + (cb - 214) * i / 10, 2, 2);
  }
  if (k.phase !== 'intro' && k.phase !== 'done') {
    ctx.fillStyle = '#000'; ctx.fillRect(244, 70, 8, 120);
    ctx.fillStyle = k.power >= k.need ? '#58d854' : '#d82800'; ctx.fillRect(245, 189 - 118 * k.power, 6, 118 * k.power);
    ctx.fillStyle = '#f8d878'; ctx.fillRect(242, 189 - 118 * k.need, 12, 1);
    txt('POW', 238, 194, '#fcfcfc', 'left', 8);
  }
  drawHUD();
  if (k.phase !== 'intro' && k.phase !== 'done') {
    txt('KICK ' + (k.n + 1) + '/' + k.dists.length + '  ' + k.dist + ' YDS', 4, 18, '#fcfcfc');
    txt('WIND ' + (k.wind < 0 ? '<' : k.wind > 0 ? '>' : '') + Math.abs(k.wind), 4, 30, '#f8d878');
    txt(kicker === 'jd' ? 'JD KICKS' : 'JEN KICKS', 252, 30, '#f878f8', 'right');
    if (k.phase === 'aim') txt('START = LOCK AIM', 128, 228, '#fcfcfc', 'center');
    if (k.phase === 'power') txt('START = KICK!', 128, 228, '#fcfcfc', 'center');
  }
  if (k.phase === 'result') {
    box(24, 96, 208, 72);
    const good = k.out === 'GOOD';
    txt(good ? "IT'S GOOD!" : 'NO GOOD!', 128, 106, good ? '#58d854' : '#d82800', 'center', 16);
    txt(good ? '+' + k.pts : k.out, 128, 128, '#fcfcfc', 'center');
    wrap(k.talk[0] + ': ' + k.talk[1], 24).forEach((l, i) => txt(l, 128, 142 + i * 10, '#f8d878', 'center'));
  }
  if (k.phase === 'intro') introBox(k.s.name, 'KICK THROUGH THE PVC UPRIGHTS. JD AND JEN TAKE TURNS. 5 KICKS, FARTHER EACH TIME. WATCH THE WIND!', ['START #1 LOCKS AIM', 'START #2 LOCKS POWER']);
  if (k.phase === 'done') {
    box(24, 80, 208, 90);
    txt('FIELD GOALS: ' + k.made + '/' + k.dists.length, 128, 92, '#f8d878', 'center');
    txt("DAD'S REVIEW:", 128, 112, '#fcfcfc', 'center');
    const rev = k.made >= 4 ? 'He uncrossed ONE arm.' : k.made >= 2 ? '"Not bad. For kids."' : '"Well. You tried."';
    txt(rev, 128, 126, '#3cbcfc', 'center');
    if (k.timer > 30 && T % 60 < 40) txt('PRESS START', 128, 150, '#f878f8', 'center');
  }
}


// ============================================================
// DIVE — the jacuzzi is a lot deeper than it looks
// ============================================================
let dv = null;
function startDive(s) {
  dv = { s, phase: 'intro', x: 128, y: 48, vx: 0, vy: 0, air: 100, got: false, inv: 0, timer: 0, parts: [], WH: 640, itemX: 158, cam: 0,
    jets: [{ y: 170, dir: 1 }, { y: 310, dir: -1 }, { y: 450, dir: 1 }],
    noodles: [{ y: 120, x: 200, vx: -0.6, c: '#e45c10' }, { y: 230, x: 60, vx: 0.8, c: '#f878f8' }, { y: 380, x: 180, vx: -1, c: '#58d854' }, { y: 520, x: 100, vx: 1.2, c: '#f8d878' }],
    vents: [60, 128, 196] };
}
function updDive() {
  const d = dv;
  if (d.phase === 'intro') { if (anyOK()) { d.phase = 'play'; beep(660); } return; }
  if (d.phase === 'clear') { d.timer++; if (d.timer > 40 && anyOK()) next(); return; }
  if (d.phase === 'over') { if (anyOK()) { hearts = 3; startDive(d.s); dv.phase = 'play'; } return; }
  if (d.phase === 'gasp') { d.timer++; if (d.timer > 60) { Object.assign(d, { x: 128, y: 48, vx: 0, vy: 0, air: 100, phase: 'play' }); } return; }
  if (keys.L) d.vx -= 0.15;
  if (keys.R) d.vx += 0.15;
  if (keys.U || keys.OK) d.vy -= 0.13; else if (keys.D) d.vy += 0.13; else d.vy += 0.03;
  d.vx *= 0.92; d.vy *= 0.92;
  for (const j of d.jets) if (Math.abs(d.y - j.y) < 14) d.vx += 0.11 * j.dir;
  d.x = clamp(d.x + d.vx, 32, 224); d.y = clamp(d.y + d.vy, 46, d.WH - 22);
  d.air = clamp(d.air + (d.y > 52 ? -0.085 : 1), 0, 100);
  for (const n of d.noodles) {
    n.x += n.vx; if (n.x < 50 || n.x > 206) n.vx *= -1;
    if (d.inv === 0 && Math.abs(n.x - d.x) < 30 && Math.abs(n.y - d.y) < 11) {
      d.air -= 20; d.inv = 60; d.vy += 2; shake = 5; pop('BONKED BY A POOL NOODLE! -AIR'); beep(110, 0.2, 'sawtooth');
    }
  }
  if (d.inv > 0) d.inv--;
  if (T % 20 === 0) for (const v of d.vents) if (Math.random() < 0.5) d.parts.push({ x: v + Math.random() * 12 - 6, y: d.WH - 14, r: 2 + Math.random() * 2, big: Math.random() < 0.3 });
  for (const b of d.parts) {
    b.y -= b.big ? 0.6 : 1.1; b.x += Math.sin((T + b.y) * 0.05) * 0.3;
    if (b.big && Math.abs(b.x - d.x) < 11 && Math.abs(b.y - d.y) < 13) { b.got = true; d.air = Math.min(100, d.air + 22); pop('BIG BUBBLE! +AIR'); beep(1200, 0.06); }
  }
  d.parts = d.parts.filter(b => b.y > 46 && !b.got);
  if (!d.got && Math.abs(d.x - d.itemX) < 14 && d.y > d.WH - 44) { d.got = true; score += 500; jingle([784, 988, 1175]); pop('GOT ' + d.s.item + '! NOW SWIM UP!'); }
  if (d.got && d.y <= 50) { d.phase = 'clear'; d.timer = 0; d.bonus = Math.round(d.air) * 10; score += d.bonus; jingle([523, 659, 784, 1047]); }
  if (d.air <= 0 && d.phase === 'play') {
    hearts--; beep(110, 0.4, 'sawtooth');
    if (hearts <= 0) d.phase = 'over'; else { d.phase = 'gasp'; d.timer = 0; d.got = false; pop('OUT OF AIR! BACK TO THE TOP.'); }
  }
  d.cam = clamp(d.y - 110, 0, d.WH - H);
}
function drawDive() {
  const d = dv, cam = d.cam;
  for (let y = 0; y < H; y += 4) {
    const wy = y + cam;
    if (wy < 44) { ctx.fillStyle = '#d8b878'; }
    else { const t = wy / d.WH; ctx.fillStyle = `rgb(${Math.round(60 * (1 - t))},${Math.round(188 - 160 * t)},${Math.round(252 - 110 * t)})`; }
    ctx.fillRect(0, y, W, 4);
  }
  const sy2 = wy => wy - cam;
  // tiled jacuzzi walls + floor
  ctx.fillStyle = '#0088a8'; ctx.fillRect(0, 0, 24, H); ctx.fillRect(232, 0, 24, H);
  ctx.fillStyle = '#a4e4fc';
  for (let wy = Math.floor(cam / 12) * 12; wy < cam + H; wy += 12) { ctx.fillRect(0, sy2(wy), 24, 1); ctx.fillRect(232, sy2(wy), 24, 1); }
  ctx.fillRect(12, 0, 1, H); ctx.fillRect(244, 0, 1, H);
  const fy = sy2(d.WH - 10); ctx.fillStyle = '#0088a8'; ctx.fillRect(0, fy, W, 20);
  ctx.fillStyle = '#a4e4fc'; for (let x = 0; x < W; x += 16) ctx.fillRect(x, fy, 1, 20);
  for (const v of d.vents) { ctx.fillStyle = '#3c3c3c'; ctx.fillRect(v - 6, fy - 2, 12, 3); }
  // surface
  const sfy = sy2(44);
  ctx.fillStyle = '#fcfcfc'; for (let x = 0; x < W; x += 2) ctx.fillRect(x, sfy + Math.round(Math.sin((x + T * 2) * 0.08) * 1.5), 2, 1);
  // jets
  for (const j of d.jets) {
    const y = sy2(j.y); if (y < -20 || y > H + 20) continue;
    ctx.fillStyle = 'rgba(252,252,252,.35)';
    for (let i = 0; i < 6; i++) { const x = ((T * 2.5 * j.dir + i * 45) % 256 + 256) % 256; ctx.fillRect(x, y - 8 + (i % 3) * 7, 18, 1); }
    ctx.fillStyle = '#3c3c3c'; ctx.fillRect(j.dir > 0 ? 18 : 232, y - 3, 6, 6);
  }
  for (const n of d.noodles) { const y = sy2(n.y); ctx.fillStyle = n.c; ctx.fillRect(n.x - 26, y - 3, 52, 6); ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(n.x - 26, y + 2, 52, 1); }
  for (const b of d.parts) {
    ctx.strokeStyle = '#fcfcfc'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, sy2(b.y), b.big ? 6 : b.r, 0, 7); ctx.stroke();
    if (b.big) { ctx.fillStyle = '#fcfcfc'; ctx.fillRect(b.x - 3, sy2(b.y) - 3, 2, 2); }
  }
  if (!d.got) {
    const y = sy2(d.WH - 18);
    if (T % 30 < 15) { ctx.fillStyle = '#f8d878'; ctx.fillRect(d.itemX - 1, y - 10, 2, 2); }
    spr(d.s.spr || 'keys', d.itemX, y, 1.5);
  }
  if (!(d.inv > 0 && T % 6 < 3)) {
    spr('jd', d.x, sy2(d.y));
    if (d.got) spr(d.s.spr || 'keys', d.x + 8, sy2(d.y) + 2);
    if (T % 40 === 0) d.parts.push({ x: d.x + 3, y: d.y - 8, r: 1.5, big: false });
  }
  drawHUD();
  txt('AIR', 4, 18, '#fcfcfc');
  ctx.fillStyle = '#000'; ctx.fillRect(30, 18, 102, 8);
  ctx.fillStyle = d.air > 30 ? '#58d854' : (T % 10 < 5 ? '#d82800' : '#f8d878'); ctx.fillRect(31, 19, d.air, 6);
  txt(d.got ? 'SWIM UP!' : 'DEPTH ' + Math.max(0, Math.round((d.y - 44) / 6)) + 'FT', 252, 18, '#f8d878', 'right');
  if (d.phase === 'intro') introBox(d.s.name, 'SWIM DOWN, GRAB ' + d.s.item + ', AND GET BACK UP BEFORE YOUR AIR RUNS OUT. BIG BUBBLES = AIR. AVOID THE NOODLES.', ['ARROWS SWIM', 'UP / START = RISE']);
  if (d.phase === 'clear') {
    box(32, 70, 192, 92);
    txt('YOU GOT IT!', 128, 82, '#f8d878', 'center');
    txt('AIR LEFT BONUS +' + d.bonus, 128, 104, '#58d854', 'center');
    if (d.timer > 40 && T % 60 < 40) txt('PRESS START', 128, 136, '#f878f8', 'center');
  }
  if (d.phase === 'over') {
    box(32, 70, 192, 92);
    txt('GLUB GLUB...', 128, 86, '#d82800', 'center');
    if (T % 60 < 40) txt('PRESS START TO RETRY', 128, 130, '#f878f8', 'center');
  }
}

// ============================================================
// MINES — JD fell into the TV. Proximity mines only.
// ============================================================
let mn = null;
const NAMES = { derek: 'DEREK', brad: 'BRAD', jen: 'JENNIFER', jd: 'JD' };
const CRATES = [[36, 52, 24, 24], [196, 52, 24, 24], [116, 92, 24, 40], [36, 168, 24, 24], [196, 168, 24, 24], [78, 124, 16, 16], [162, 124, 16, 16], [116, 196, 24, 14]];
function blocked(x, y) {
  if (x < 10 || x > 246 || y < 34 || y > 230) return true;
  return CRATES.some(([a, b, w, h]) => x > a - 5 && x < a + w + 5 && y > b - 8 && y < b + h + 6);
}
function moveEnt(e, dx, dy) { if (!blocked(e.x + dx, e.y)) e.x += dx; if (!blocked(e.x, e.y + dy)) e.y += dy; }
function respawn(e) {
  for (let i = 0; i < 80; i++) {
    const x = 16 + Math.random() * 224, y = 40 + Math.random() * 186;
    if (!blocked(x, y) && !mn.mines.some(m => Math.hypot(m.x - x, m.y - y) < 40)) { e.x = x; e.y = y; return; }
  }
}
function startMines(s) {
  mn = { s, phase: 'intro', time: 60 * 45, kills: 0, deaths: 0, mines: [], booms: [], timer: 0,
    p: { x: 128, y: 222, spr: 'jd', cd: 0, dead: 0 },
    bots: [{ x: 20, y: 40, spr: 'derek' }, { x: 236, y: 40, spr: 'brad' }, { x: 20, y: 222, spr: 'jen' }]
      .map(b => Object.assign(b, { tx: 128, ty: 128, cd: 90 + Math.random() * 120, dead: 0 })) };
}
function updMines() {
  const m = mn;
  if (m.phase === 'intro') { if (anyOK()) { m.phase = 'play'; beep(660); } return; }
  if (m.phase === 'done') { m.timer++; if (m.timer > 40 && anyOK()) next(); return; }
  m.time--;
  const p = m.p, ents = [p, ...m.bots];
  if (p.dead > 0) { p.dead--; if (!p.dead) respawn(p); }
  else {
    moveEnt(p, (keys.R ? 1.3 : 0) - (keys.L ? 1.3 : 0), (keys.D ? 1.3 : 0) - (keys.U ? 1.3 : 0));
    if (p.cd > 0) p.cd--;
    if ((hit('OK') || hit('TL') || hit('TR')) && p.cd === 0 && m.mines.filter(x => x.owner === p).length < 3) {
      m.mines.push({ x: p.x, y: p.y + 5, owner: p, arm: 50 }); p.cd = 20; mineDrop();
    }
  }
  for (const b of m.bots) {
    if (b.dead > 0) { b.dead--; if (!b.dead) respawn(b); continue; }
    if (Math.hypot(b.tx - b.x, b.ty - b.y) < 6 || Math.random() < 0.006) {
      if (Math.random() < 0.45) { b.tx = p.x; b.ty = p.y; } else { b.tx = 16 + Math.random() * 224; b.ty = 40 + Math.random() * 186; }
    }
    let ax = b.tx - b.x, ay = b.ty - b.y; const L = Math.hypot(ax, ay) || 1; ax /= L; ay /= L;
    for (const mi of m.mines) if (mi.arm <= 0) {
      const dd = Math.hypot(mi.x - b.x, mi.y - b.y) || 1;
      if (dd < 30 && (b.spr !== 'jen' || Math.random() < 0.9)) { ax -= (mi.x - b.x) / dd * 1.6; ay -= (mi.y - b.y) / dd * 1.6; }
    }
    const L2 = Math.hypot(ax, ay) || 1, ox = b.x, oy = b.y;
    moveEnt(b, ax / L2 * 0.9, ay / L2 * 0.9);
    if (b.x === ox && b.y === oy) { b.tx = 16 + Math.random() * 224; b.ty = 40 + Math.random() * 186; }
    if (--b.cd <= 0) { b.cd = 140 + Math.random() * 160; if (m.mines.filter(x => x.owner === b).length < 2) { m.mines.push({ x: b.x, y: b.y + 5, owner: b, arm: 50 }); mineDrop(); } }
  }
  for (const mi of m.mines) {
    if (mi.chain) { mi.boom = true; continue; }
    if (mi.arm > 0) { if (--mi.arm === 0) mineArm(); continue; }
    if (ents.some(e => !e.dead && Math.hypot(e.x - mi.x, e.y - mi.y) < 13)) mi.boom = true;
  }
  for (const mi of m.mines.filter(x => x.boom)) {
    m.booms.push({ x: mi.x, y: mi.y, t: 0 }); boom(); shake = 6;
    for (const e of ents) {
      if (e.dead || Math.hypot(e.x - mi.x, e.y - mi.y) >= 24) continue;
      e.dead = 90;
      if (e === p) { m.deaths++; pop(mi.owner === p ? 'YOU MINED YOURSELF!' : mi.owner.spr === 'jen' ? 'JD: "GIVE ME A SPREE, BITCH!"' : 'MINED BY ' + NAMES[mi.owner.spr] + '!'); }
      else if (mi.owner === p) { m.kills++; score += 300; pop('YOU GOT ' + NAMES[e.spr] + '! +300'); }
    }
    for (const o of m.mines) if (!o.boom && Math.hypot(o.x - mi.x, o.y - mi.y) < 24) o.chain = true;
  }
  m.mines = m.mines.filter(x => !x.boom);
  for (const bm of m.booms) bm.t++;
  m.booms = m.booms.filter(b => b.t < 24);
  if (m.time <= 0) { m.phase = 'done'; m.timer = 0; jingle([523, 659, 784, 1047]); }
}
function drawMines() {
  const m = mn;
  ctx.fillStyle = '#4c4c4c'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#5c5c5c';
  for (let y = 28; y < H; y += 16) for (let x = 0; x < W; x += 16) if (((x + y) / 16) % 2 < 1) ctx.fillRect(x, y, 16, 16);
  ctx.fillStyle = '#1c1c1c'; ctx.fillRect(0, 26, W, 4); ctx.fillRect(0, H - 4, W, 4); ctx.fillRect(0, 26, 4, H); ctx.fillRect(W - 4, 26, 4, H);
  for (const [a, b, w, h] of CRATES) {
    ctx.fillStyle = '#a05030'; ctx.fillRect(a, b, w, h);
    ctx.strokeStyle = '#5c2c08'; ctx.lineWidth = 1; ctx.strokeRect(a + 0.5, b + 0.5, w - 1, h - 1);
    ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(a + w, b + h); ctx.moveTo(a + w, b); ctx.lineTo(a, b + h); ctx.stroke();
  }
  for (const mi of m.mines) {
    ctx.fillStyle = '#bcbcbc'; ctx.fillRect(mi.x - 3, mi.y - 2, 6, 4);
    ctx.fillStyle = mi.arm > 0 ? '#7c7c7c' : (T % 20 < 10 ? '#d82800' : '#881400'); ctx.fillRect(mi.x - 1, mi.y - 1, 2, 2);
  }
  for (const e of [m.p, ...m.bots]) if (!e.dead) spr(e.spr, e.x, e.y - 6);
  if (!m.p.dead) { ctx.fillStyle = '#f8d878'; ctx.fillRect(m.p.x - 1, m.p.y - 18, 3, 3); }
  for (const b of m.booms) {
    ctx.fillStyle = b.t < 8 ? '#fcfcfc' : b.t < 16 ? '#f8d878' : '#e45c10';
    ctx.beginPath(); ctx.arc(b.x, b.y, 6 + b.t, 0, 7); ctx.fill();
  }
  drawHUD();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 14, W, 12);
  txt('KILLS ' + m.kills + '  DEATHS ' + m.deaths, 4, 16, '#58d854');
  txt('0:' + String(Math.max(0, Math.ceil(m.time / 60))).padStart(2, '0'), 252, 16, '#f8d878', 'right');
  if (m.phase === 'intro') introBox(m.s.name, '45 SECONDS. PROXIMITY MINES ONLY. TAG BRAD, DEREK, AND JENNIFER. DO NOT STEP ON YOUR OWN.', ['ARROWS MOVE', 'Z / X / START = DROP MINE']);
  if (m.phase === 'done') {
    box(24, 70, 208, 100);
    txt('TIME!', 128, 80, '#f8d878', 'center', 16);
    txt('KILLS ' + m.kills + '   DEATHS ' + m.deaths, 128, 104, '#fcfcfc', 'center');
    const v = m.kills > m.deaths ? 'COUCH LEGEND.' : m.kills === m.deaths ? 'DEREK DEMANDS A REMATCH.' : 'JENNIFER IS GLOATING.';
    txt(v, 128, 120, '#3cbcfc', 'center');
    if (m.timer > 40 && T % 60 < 40) txt('PRESS START', 128, 150, '#f878f8', 'center');
  }
}

// ============================================================
// SHOW — "YOU DON'T KNOW JD" game show
// ============================================================
let sh = null;
const HOST = {
  good: ['Look at you! Somebody paid attention in the 90s.', 'Correct. Somewhere, Dad nods exactly once.', 'RIGHT! Treat yourself to a schooner. Of root beer.', 'Correct! The flat top approves.'],
  bad: ['WRONG. Mom would have gotten that. Between beers.', 'Nope! That is coming out of your allowance.', 'Oof. Derek is laughing at you from the cheap seats.', 'Wrong! Brad is drawing a sad picture of you.'],
  late: ['Time! Did you fall asleep at 4:45 too?']
};
function startShow(s) {
  sh = { s, i: 0, phase: 'intro', sel: 0, t: 0, money: 0, timer: 0,
    qs: s.questions.map(q => ({ q: q.q, a: q.a, choices: q.choices.map(c => [Math.random(), c]).sort((x, y) => x[0] - y[0]).map(x => x[1]) })) };
}
const LIMIT = 600;
function updShow() {
  const S = sh;
  if (S.phase === 'intro') { if (anyOK()) { S.phase = 'q'; S.t = 0; S.sel = 0; jingle([523, 784]); } return; }
  if (S.phase === 'q') {
    const q = S.qs[S.i], val = 1000 + S.i * 500;
    if (hit('U')) { S.sel = (S.sel + 3) % 4; beep(440, 0.03); }
    if (hit('D')) { S.sel = (S.sel + 1) % 4; beep(440, 0.03); }
    S.t++;
    let res = null;
    if (anyOK()) res = q.choices[S.sel] === q.a ? 'good' : 'bad';
    else if (S.t >= LIMIT) res = 'late';
    if (res) {
      S.res = res; S.phase = 'res'; S.timer = 0;
      if (res === 'good') { S.money += val; jingle([784, 988, 1175, 1568]); }
      else { if (res === 'bad') S.money -= val; beep(120, 0.4, 'sawtooth'); }
      const pool = HOST[res]; S.quip = pool[Math.floor(Math.random() * pool.length)];
    }
    return;
  }
  if (S.phase === 'res') {
    S.timer++;
    if (S.timer > 30 && anyOK()) { S.i++; if (S.i >= S.qs.length) { S.phase = 'done'; S.timer = 0; score = Math.max(0, score + S.money); jingle([523, 659, 784, 1047, 784, 1047]); } else { S.phase = 'q'; S.t = 0; S.sel = 0; } }
    return;
  }
  if (S.phase === 'done') { S.timer++; if (S.timer > 40 && anyOK()) next(); }
}
const money = n => (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString('en-US');
function drawShow() {
  const S = sh;
  ctx.fillStyle = '#1c0c2c'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(128, 260);
  for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.fillStyle = i % 2 ? '#2c1450' : '#3c1c6c'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -420); ctx.lineTo(40, -420); ctx.fill(); }
  ctx.restore();
  ctx.save(); ctx.translate(128, 260); ctx.rotate(T * 0.003); ctx.restore();
  drawHUD();
  txt("YOU DON'T KNOW", 128, 20, '#f878f8', 'center');
  txt('JD!', 128, 30, '#f8d878', 'center', 16);
  txt('JEN & JD: ' + money(S.money), 128, 228, S.money < 0 ? '#d82800' : '#58d854', 'center');
  if (S.phase === 'intro') { introBox("YOU DON'T KNOW JD!", 'A VOICE BOOMS FROM NOWHERE: "WELCOME TO THE ONLY GAME SHOW WHERE EVERY ANSWER IS ABOUT ONE GUY." RIGHT = WIN $$$. WRONG = LOSE $$$.', ['UP/DN PICK  START ANSWER', '10 SECONDS EACH']); return; }
  if (S.phase === 'done') {
    box(24, 64, 208, 130);
    txt('FINAL WINNINGS', 128, 76, '#fcfcfc', 'center');
    txt(money(S.money), 128, 94, S.money < 0 ? '#d82800' : '#58d854', 'center', 16);
    const v = S.money >= 12000 ? 'YOU KNOW JD. YOU REALLY KNOW JD.' : S.money > 0 ? 'YOU KIND OF KNOW JD.' : "YOU DON'T KNOW JD.";
    wrap(v, 24).forEach((l, i) => txt(l, 128, 124 + i * 12, '#f8d878', 'center'));
    if (S.timer > 40 && T % 60 < 40) txt('PRESS START', 128, 170, '#f878f8', 'center');
    return;
  }
  const q = S.qs[S.i], val = 1000 + S.i * 500;
  txt('Q' + (S.i + 1) + ' OF ' + S.qs.length + '  ' + money(val), 8, 50, '#f8d878');
  wrap(q.q, 29).slice(0, 4).forEach((l, i) => txt(l, 8, 64 + i * 11, '#fcfcfc'));
  q.choices.forEach((c, i) => {
    const y = 112 + i * 24, sel = i === S.sel && S.phase === 'q';
    let bg = sel ? '#f8d878' : '#000';
    if (S.phase === 'res' && c === q.a) bg = '#00a800';
    if (S.phase === 'res' && i === S.sel && c !== q.a && S.res === 'bad') bg = '#d82800';
    ctx.fillStyle = bg; ctx.fillRect(12, y, 232, 20);
    ctx.strokeStyle = '#f878f8'; ctx.lineWidth = 1; ctx.strokeRect(12.5, y + 0.5, 231, 19);
    txt((i + 1) + '. ' + c, 20, y + 6, sel ? '#000' : '#fcfcfc');
  });
  if (S.phase === 'q') {
    const f = 1 - S.t / LIMIT;
    ctx.fillStyle = '#000'; ctx.fillRect(12, 210, 232, 6);
    ctx.fillStyle = f > 0.3 ? '#3cbcfc' : '#d82800'; ctx.fillRect(12, 210, 232 * f, 6);
  } else {
    box(8, 150, 240, 66);
    txt(S.res === 'good' ? 'CORRECT! +' + money(val) : S.res === 'bad' ? 'WRONG! -' + money(val) : "TIME'S UP!", 128, 158, S.res === 'good' ? '#58d854' : '#d82800', 'center');
    wrap(S.quip, 28).forEach((l, i) => txt(l, 128, 174 + i * 10, '#fcfcfc', 'center'));
  }
}


// ============================================================
// DIAL — payphone prank: 1-800-ABCDEFG
// ============================================================
let dl = null;
const PAD = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', ''], ['#', '']];
const digitOf = ch => /[0-9]/.test(ch) ? ch : (PAD.find(p => p[1].includes(ch)) || [null])[0];
const DTMF = { '1': 697, '2': 770, '3': 852, '4': 941, '5': 1209, '6': 1336, '7': 1477, '8': 1633, '9': 1100, '0': 1000, '*': 900, '#': 950 };
function startDial(s) { dl = { s, phase: 'intro', round: 0, sel: 4, timer: 0 }; setupRound(); }
function setupRound() { const r = dl.s.rounds[dl.round]; dl.seq = [...r.number].map(digitOf).filter(Boolean); dl.typed = 0; dl.buf = ''; dl.t = r.time * 60; dl.limit = dl.t; dl.flash = 0; }
function press(d) {
  if (dl.s.theme === 'alarm') {
    dl.buf = (dl.buf || '') + d; dl.typed = dl.buf.length; beep(DTMF[d], 0.09, 'sine', 0.05);
    if (dl.buf.length < dl.seq.length) return;
    if (dl.buf === dl.seq.join('')) { dl.phase = 'res'; dl.timer = 0; dl.bonus = 500 + Math.ceil(dl.t / 60) * 20; score += dl.bonus; jingle([1047, 1319]); }
    else { dl.buf = ''; dl.typed = 0; dl.t = Math.max(1, dl.t - 90); dl.flash = 30; dl.fails = (dl.fails || 0) + 1; beep(120, 0.3, 'sawtooth'); pop(dl.fails >= 3 ? 'WRONG! CHECK DEREK\'S SIGN!' : 'WRONG CODE! TRY AGAIN.'); }
    return;
  }
  if (d === dl.seq[dl.typed]) {
    dl.typed++; beep(DTMF[d], 0.09, 'sine', 0.05);
    if (dl.typed >= dl.seq.length) { dl.phase = dl.s.theme === 'alarm' ? 'res' : 'ring'; if (dl.phase === 'res') jingle([1047, 1319]); dl.timer = 0; dl.bonus = 500 + Math.ceil(dl.t / 60) * 20; score += dl.bonus; }
  } else {
    dl.typed = 0; dl.t = Math.max(1, dl.t - 90); dl.flash = 30; beep(120, 0.3, 'sawtooth'); pop('WRONG NUMBER! START OVER.');
  }
}
function updDial() {
  const D = dl;
  if (D.phase === 'intro') { if (anyOK()) { D.phase = 'play'; beep(660); } return; }
  if (D.phase === 'ring') { D.timer++; if (D.timer % 40 === 1 && D.timer < 120) { beep(440, 0.3, 'sine', 0.04); beep(480, 0.3, 'sine', 0.03); } if (D.timer > 130) { D.phase = 'res'; D.timer = 0; jingle([784, 988, 1175]); } return; }
  if (D.phase === 'res') { D.timer++; if (D.timer > 30 && anyOK()) { D.round++; if (D.round >= D.s.rounds.length) { D.phase = 'done'; D.timer = 0; jingle([523, 659, 784, 1047]); } else { setupRound(); D.phase = 'play'; } } return; }
  if (D.phase === 'caught') { D.timer++; if (D.timer > 40 && anyOK()) { if (hearts <= 0) { hearts = 3; D.round = 0; } setupRound(); D.phase = 'play'; } return; }
  if (D.phase === 'play' && D.t === 1 && D.s.theme === 'alarm') D.fails = (D.fails || 0) + 1;
  if (D.phase === 'done') { D.timer++; if (D.timer > 40 && anyOK()) next(); return; }
  const c = D.sel % 3, r = Math.floor(D.sel / 3);
  if (hit('L')) D.sel = r * 3 + (c + 2) % 3;
  if (hit('R')) D.sel = r * 3 + (c + 1) % 3;
  if (hit('U')) D.sel = ((r + 3) % 4) * 3 + c;
  if (hit('D')) D.sel = ((r + 1) % 4) * 3 + c;
  if (hit('OK') || hit('TL') || hit('TR')) press(PAD[D.sel][0]);
  while (digitQ.length && D.phase === 'play') { const d = digitQ.shift(); D.sel = PAD.findIndex(p => p[0] === d); press(d); }
  if (D.flash > 0) D.flash--;
  if (D.phase === 'play' && --D.t <= 0) { hearts--; D.phase = 'caught'; D.timer = 0; beep(110, 0.4, 'sawtooth'); }
}
function drawDial() {
  const D = dl, r = D.s.rounds[D.round];
  const alarm = D.s.theme === 'alarm';
  ctx.fillStyle = alarm ? '#d8c8a8' : '#881400'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = alarm ? '#c8b898' : '#a82800'; for (let x = 0; x < W; x += 16) ctx.fillRect(x, 0, 8, H);
  ctx.fillStyle = alarm ? '#fcfcfc' : '#bcbcbc'; ctx.fillRect(56, 44, 144, 192);
  ctx.fillStyle = alarm ? '#d8d8d8' : '#7c7c7c'; ctx.fillRect(60, 48, 136, 184);
  if (!alarm) {
    ctx.fillStyle = '#3c3c3c'; ctx.fillRect(20, 80, 26, 110); ctx.fillRect(44, 90, 14, 8); ctx.fillRect(44, 170, 14, 8);
    ctx.fillStyle = '#5c5c5c'; ctx.fillRect(24, 86, 18, 98);
  } else if (T % 30 < 15) { ctx.fillStyle = '#d82800'; ctx.fillRect(184, 52, 8, 8); }
  // big number banner
  ctx.fillStyle = '#000'; ctx.fillRect(0, 15, W, 26);
  ctx.strokeStyle = '#f8d878'; ctx.lineWidth = 2; ctx.strokeRect(2, 16, W - 4, 24);
  txt(alarm && (D.fails || 0) >= 3 ? D.s.hintBanner : (D.s.banner || r.number), 128, 21, alarm && (D.fails || 0) >= 3 ? '#58d854' : '#f8d878', 'center', alarm && (D.fails || 0) >= 3 ? 8 : 16);
  // LCD
  ctx.fillStyle = D.flash > 0 && T % 6 < 3 ? '#d82800' : '#5c7c3c'; ctx.fillRect(68, 54, 120, 16);
  const typed = D.seq.slice(0, D.typed).join('');
  const fmt = typed.replace(/^(\d)(\d{0,3})(\d{0,7})/, (m, a, b, c) => a + (b ? '-' + b : '') + (c ? '-' + c : ''));
  txt(alarm ? ('*'.repeat(D.typed) || 'ARMED') : (fmt || '_'), 72, 58, '#000');
  txt((D.s.label || 'PHONE') + (D.s.rounds.length > 1 ? ' ' + (D.round + 1) + '/' + D.s.rounds.length : ''), 128, 74, alarm ? '#3c3c3c' : '#fcfcfc', 'center');
  PAD.forEach((p, i) => {
    const x = 74 + (i % 3) * 38, y = 86 + Math.floor(i / 3) * 34, sel = i === D.sel && D.phase === 'play';
    ctx.fillStyle = sel ? '#f8d878' : '#d8d8d8'; ctx.fillRect(x, y, 32, 24);
    ctx.fillStyle = '#3c3c3c'; ctx.fillRect(x, y + 22, 32, 2);
    txt(p[0], x + 16, y + 3, '#000', 'center');
    if (p[1]) { ctx.font = '8px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#3c3c3c'; ctx.fillText(p[1], x + 16, y + 13); }
  });
  if (D.phase === 'play') {
    const f = D.t / D.limit;
    ctx.fillStyle = '#000'; ctx.fillRect(60, 234, 136, 5);
    ctx.fillStyle = f > 0.3 ? '#58d854' : '#d82800'; ctx.fillRect(60, 234, 136 * f, 5);
  }
  drawHUD();
  if (D.phase === 'intro') introBox(D.s.name, D.s.intro, ['ARROWS + START = PRESS KEY', 'OR TYPE THE NUMBERS']);
  if (D.phase === 'ring') { box(40, 100, 176, 40); txt(D.timer % 40 < 25 ? 'RING... RING...' : '', 128, 116, '#f8d878', 'center'); }
  if (D.phase === 'res') {
    box(12, 80, 232, 110);
    txt((D.s.okTitle || 'SOMEBODY PICKED UP!') + ' +' + D.bonus, 128, 90, '#58d854', 'center');
    wrap(r.res, 27).forEach((l, i) => txt(l, 128, 108 + i * 11, '#fcfcfc', 'center'));
    if (D.timer > 30 && T % 60 < 40) txt('PRESS START', 128, 176, '#f878f8', 'center');
  }
  if (D.phase === 'caught') {
    box(24, 80, 208, 90);
    txt('BUSTED!', 128, 92, '#d82800', 'center', 16);
    wrap(D.s.caught || 'THE AIRLINE LADY IS BACK FROM HER BREAK. -1 HEART.', 24).forEach((l, i) => txt(l, 128, 116 + i * 11, '#fcfcfc', 'center'));
    if (D.timer > 40 && T % 60 < 40) txt('PRESS START TO TRY AGAIN', 128, 152, '#f878f8', 'center');
  }
  if (D.phase === 'done') {
    box(24, 80, 208, 90);
    txt(D.s.doneTitle || 'ALL CALLS MADE!', 128, 94, '#f8d878', 'center');
    wrap(D.s.doneText || 'YOU ARE NOW HOOKED. THE AIRLINE LADY WILL NEVER KNOW.', 24).forEach((l, i) => txt(l, 128, 114 + i * 11, '#fcfcfc', 'center'));
    if (D.timer > 40 && T % 60 < 40) txt('PRESS START', 128, 152, '#f878f8', 'center');
  }
}

// ============================================================
// PINBALL — the Boll Weevil table
// ============================================================
let pb = null;
const PIN_WALLS = [[18, 236, 18, 60], [18, 60, 56, 20], [56, 20, 200, 20], [200, 20, 238, 60], [238, 60, 238, 236],
  [18, 172, 80, 204], [238, 172, 176, 204]];
const BUMPERS = [{ x: 88, y: 82, r: 11, c: '#1c1c1c', n: '3' }, { x: 168, y: 82, r: 11, c: '#1c1c1c', n: '2' }, { x: 128, y: 120, r: 11, c: '#1c1c1c', n: '1' }, { x: 128, y: 58, r: 8, c: '#1c1c1c', n: 'F' }];
function startPin(s) {
  pb = { s, phase: 'intro', balls: 3, timer: 0, pts: 0, lit: [false, false, false],
    fl: [{ px: 80, py: 205, len: 34, side: 1, a: 0.5, w: 0 }, { px: 176, py: 205, len: 34, side: -1, a: 0.5, w: 0 }],
    ants: [{ x: 60, y: 140, vx: 0.3 }, { x: 196, y: 150, vx: -0.25 }] };
  newBall();
}
function newBall() { Object.assign(pb, { bx: 128, by: 34, vx: (Math.random() - 0.5) * 2, vy: 0, live: false }); }
function flipSeg(f) { const ang = f.side > 0 ? f.a : Math.PI - f.a; return [f.px, f.py, f.px + Math.cos(ang) * f.len, f.py + Math.sin(ang) * f.len]; }
function collideSeg(x1, y1, x2, y2, surf) {
  const P = pb, R = 3.5, dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy;
  const t = clamp(((P.bx - x1) * dx + (P.by - y1) * dy) / L2, 0, 1);
  const cx = x1 + t * dx, cy = y1 + t * dy;
  let nx = P.bx - cx, ny = P.by - cy; const d = Math.hypot(nx, ny);
  if (d >= R || d === 0) return false;
  nx /= d; ny /= d; P.bx = cx + nx * R; P.by = cy + ny * R;
  let sx = 0, sy = 0;
  if (surf) { sx = -surf.w * (cy - surf.py); sy = surf.w * (cx - surf.px); }
  const rvx = P.vx - sx, rvy = P.vy - sy, vn = rvx * nx + rvy * ny;
  if (vn < 0) { P.vx = rvx - 1.6 * vn * nx + sx; P.vy = rvy - 1.6 * vn * ny + sy; }
  return true;
}
function pinPts(n, msg) { pb.pts += n; score += n; if (msg) pop(msg); }
function updPin() {
  const P = pb;
  if (P.phase === 'intro') { if (anyOK()) { P.phase = 'play'; beep(660); } return; }
  if (P.phase === 'done') { P.timer++; if (P.timer > 40 && anyOK()) next(); return; }
  if (P.phase === 'drain') { P.timer++; if (P.timer > 60) { if (P.balls <= 0) { P.phase = 'done'; P.timer = 0; jingle([523, 659, 784, 1047]); } else { newBall(); P.phase = 'play'; } } return; }
  if (!P.live) { if (anyOK() || keys.L || keys.R) { P.live = true; P.vy = 1; beep(300, 0.1); } }
  const up = [keys.L || keys.TL, keys.R || keys.TR];
  P.fl.forEach((f, i) => { const target = up[i] ? -0.55 : 0.5; const old = f.a; f.a += clamp(target - f.a, -0.28, 0.28); f.w = (f.a - old) * f.side; if (up[i] && !f.was) beep(220, 0.04, 'square', 0.03); f.was = up[i]; });
  if (!P.live) return;
  const SUB = 4;
  for (let s = 0; s < SUB; s++) {
    P.vy += 0.13 / SUB; P.bx += P.vx / SUB; P.by += P.vy / SUB;
    for (const w of PIN_WALLS) collideSeg(...w);
    P.fl.forEach(f => { const seg = flipSeg(f); collideSeg(...seg, { px: f.px, py: f.py, w: f.w }); });
    for (const b of BUMPERS) {
      const dx = P.bx - b.x, dy = P.by - b.y, d = Math.hypot(dx, dy);
      if (d < b.r + 3.5) { const nx = dx / d, ny = dy / d; P.bx = b.x + nx * (b.r + 3.6); P.by = b.y + ny * (b.r + 3.6); P.vx = nx * 4.2; P.vy = ny * 4.2; b.hit = 8; beep(500 + b.r * 30, 0.05); pinPts(100); }
    }
  }
  const sp = Math.hypot(P.vx, P.vy); if (sp > 7.5) { P.vx *= 7.5 / sp; P.vy *= 7.5 / sp; }
  [100, 128, 156].forEach((x, i) => { if (Math.abs(P.bx - x) < 6 && Math.abs(P.by - 34) < 6 && P.vy < 0 && !P.lit[i]) { P.lit[i] = true; pinPts(250, 'LAP ' + (i + 1) + ' COMPLETE! +250'); beep(900, 0.08); } });
  if (P.lit.every(Boolean)) { P.lit = [false, false, false]; pinPts(2000, 'CHECKERED FLAG! BROWN SUGAR FI WINS! +2000'); jingle([784, 988, 1175, 1568]); }
  for (const a of P.ants) {
    a.x += a.vx; if (a.x < 34 || a.x > 222) a.vx *= -1;
    if (!a.dead && Math.hypot(P.bx - a.x, P.by - a.y) < 8) { a.dead = 120; pinPts(500, 'SQUASHED AN ANT FOR DAD! +500'); beep(160, 0.1, 'sawtooth'); }
    if (a.dead && --a.dead === 0) a.x = 40 + Math.random() * 176;
  }
  for (const b of BUMPERS) if (b.hit) b.hit--;
  if (P.by > 246) { P.balls--; P.phase = 'drain'; P.timer = 0; beep(110, 0.4, 'sawtooth'); pop(P.balls > 0 ? 'BALL LOST! ' + P.balls + ' LEFT' : 'LAST BALL!'); }
}
function drawPin() {
  const P = pb;
  ctx.fillStyle = '#1c0c04'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2c1c0c'; ctx.beginPath(); ctx.moveTo(18, 236); ctx.lineTo(18, 60); ctx.lineTo(56, 20); ctx.lineTo(200, 20); ctx.lineTo(238, 60); ctx.lineTo(238, 236); ctx.fill();
  ctx.fillStyle = '#3c2410'; for (let y = 24; y < H; y += 10) ctx.fillRect(20, y, 216, 1);
  // checkered start line
  for (let x = 20, i = 0; x < 236; x += 6, i++) { ctx.fillStyle = i % 2 ? '#fcfcfc' : '#000'; ctx.fillRect(x, 140, 6, 3); ctx.fillStyle = i % 2 ? '#000' : '#fcfcfc'; ctx.fillRect(x, 143, 6, 3); }
  txt('BROWN SUGAR', 128, 150, T % 60 < 30 ? '#e45c10' : '#f8d878', 'center');
  txt('F I', 128, 160, T % 60 < 30 ? '#fcfcfc' : '#d82800', 'center');
  spr('driver', 52, 158, 1);
  spr('f1car', ((T * 1.2) % 240) + 8, 176, 1);
  ctx.strokeStyle = T % 40 < 20 ? '#f878f8' : '#3cbcfc'; ctx.lineWidth = 2;
  ctx.beginPath(); for (const [x1, y1, x2, y2] of PIN_WALLS) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); } ctx.stroke();
  [100, 128, 156].forEach((x, i) => {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { ctx.fillStyle = (r + c) % 2 ? (P.lit[i] ? '#000' : '#3c2c1c') : (P.lit[i] ? '#fcfcfc' : '#5c4c2c'); ctx.fillRect(x - 4 + c * 2, 28 + r * 2, 2, 2); }
    ctx.fillStyle = '#7c7c7c'; ctx.fillRect(x - 5, 28, 1, 12);
  });
  for (const b of BUMPERS) {
    ctx.fillStyle = b.hit ? '#fcfcfc' : b.c; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
    ctx.fillStyle = '#7c7c7c'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = '#bcbcbc'; ctx.beginPath(); ctx.arc(b.x, b.y, b.r * 0.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#3c3c3c'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 2, 0, 7); ctx.stroke();
  }
  for (const a of P.ants) if (!a.dead) spr('ants', a.x, a.y, 1, a.vx < 0);
  P.fl.forEach(f => { const [x1, y1, x2, y2] = flipSeg(f); ctx.strokeStyle = '#fcfcfc'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = '#d82800'; ctx.lineWidth = 2; ctx.stroke(); ctx.lineCap = 'butt'; });
  if (P.phase !== 'drain' && P.phase !== 'done') { ctx.fillStyle = '#d8d8d8'; ctx.beginPath(); ctx.arc(P.bx, P.by, 3.5, 0, 7); ctx.fill(); ctx.fillStyle = '#fcfcfc'; ctx.fillRect(P.bx - 2, P.by - 2, 1, 1); }
  drawHUD();
  txt('BALLS ' + P.balls, 4, 18, '#f8d878');
  if (P.phase === 'play' && !P.live) txt('START = LAUNCH', 128, 222, '#fcfcfc', 'center');
  if (P.phase === 'intro') introBox(P.s.name, 'THE ONE MACHINE THAT WORKS. THE CAR CLUB IS MEETING IN THE BACK. HIT ALL 3 FLAGS FOR THE CHECKERED FLAG. SQUASH ANTS FOR DAD.', ['LEFT / Z = LEFT FLIPPER', 'RIGHT / X = RIGHT FLIPPER']);
  if (P.phase === 'done') {
    box(32, 70, 192, 92);
    txt('GAME OVER', 128, 82, '#f8d878', 'center');
    txt('TABLE SCORE ' + P.pts, 128, 104, '#58d854', 'center');
    if (P.timer > 40 && T % 60 < 40) txt('PRESS START', 128, 140, '#f878f8', 'center');
  }
}

// ============================================================
// CARDS, TITLE, END
// ============================================================
const STARS = Array.from({ length: 60 }, (_, i) => [(i * 97) % W, (i * 53) % H, i % 3]);
function stars() {
  ctx.fillStyle = '#000018'; ctx.fillRect(0, 0, W, H);
  for (const [x, y, z] of STARS) { ctx.fillStyle = z ? '#3c3c9c' : '#fcfcfc'; ctx.fillRect((x - T * (z + 1) * 0.2 + W * 10) % W, y, 1, 1); }
}

function updCard() {
  const C = card, full = C.s.lines[C.i];
  if (C.ch < full.length) { C.ch += 1.5; if (anyOK()) C.ch = full.length; return; }
  if (anyOK()) { beep(660, 0.04); C.i++; C.ch = 0; if (C.i >= C.s.lines.length) next(); }
}
function drawCard() {
  stars();
  const C = card;
  spr('plane', ((T * 0.8) % (W + 60)) - 30, 20, 1);
  txt(C.s.title, 128, 36, '#f8d878', 'center', C.s.title.length > 14 ? 8 : 16);
  txt(C.s.sub, 128, 60, '#3cbcfc', 'center');
  const full = C.s.lines[C.i] || '';
  wrap(full.slice(0, Math.floor(C.ch)), 28).slice(0, 10).forEach((l, i) => txt(l, 128, 82 + i * 11, '#fcfcfc', 'center'));
  spr('jd', 116, 216, 1.5); spr('jen', 140, 216, 1.5);
  if (C.ch >= full.length && T % 40 < 25) txt('v', 240, 226, '#f8d878');
}

function drawTitle() {
  stars();
  spr('plane', ((T * 0.6) % (W + 60)) - 30, 26, 2);
  txt('TOTALLY', 128, 56, '#d82800', 'center', 16);
  txt('TOTALLY', 127, 55, '#f8d878', 'center', 16);
  txt('UNACCOMPANIED', 128, 80, '#f878f8', 'center', 16);
  txt('INDY  >  DFW  >  SAN DIEGO', 128, 106, '#3cbcfc', 'center');
  spr('jd', 104, 152, 3); spr('jen', 152, 152, 3);
  if (T % 60 < 40) txt('PRESS START', 128, 196, '#fcfcfc', 'center');
  txt('(C) 199X  JROROSOFT', 128, 222, '#7c7c7c', 'center');
}

function drawEnd() {
  stars();
  for (let i = 0; i < 40; i++) { ctx.fillStyle = ['#d82800', '#f8d878', '#58d854', '#3cbcfc', '#f878f8'][i % 5]; ctx.fillRect((i * 53 + T * (1 + i % 3) * 0.3) % W, (i * 37 + T * (1 + i % 2)) % H, 2, 3); }
  txt('HAPPY BIRTHDAY,', 128, 20, '#f878f8', 'center', 16);
  txt('JD!', 128, 42, '#f8d878', 'center', 16);
  txt('LOVE, JENNIFER', 128, 62, '#3cbcfc', 'center');
  txt('FINAL SCORE', 128, 76, '#fcfcfc', 'center');
  txt(String(score).padStart(6, '0'), 128, 90, '#58d854', 'center', 16);
  txt('JD CONFRONTED: ' + tally.c, 128, 120, '#fcfcfc', 'center');
  txt('JEN RETRACTED: ' + tally.r, 128, 134, '#fcfcfc', 'center');
  txt('90S TRIVIA: ' + tally.trivia + '/' + tally.triviaTotal, 128, 148, '#fcfcfc', 'center');
  const rank = tally.trivia >= 5 ? 'RANK: CERTIFIED CAGE SCHOLAR' : tally.trivia >= 4 ? 'RANK: VIDEO STORE CLERK' : tally.trivia >= 2 ? 'RANK: BLOCKBUSTER REGULAR' : 'RANK: BE KIND, REWIND';
  txt(rank, 128, 166, '#3cbcfc', 'center');
  spr('jd', 112, 198, 2); spr('jen', 144, 198, 2);
  if (T % 60 < 40) txt('PRESS START TO FLY AGAIN', 128, 224, '#f878f8', 'center');
}

// ============================================================
// LOOP
// ============================================================
function frame() {
  T++;
  if (mode === 'title') { if (anyOK()) { jingle([523, 659, 784]); next(); } }
  else if (mode === 'card') updCard();
  else if (mode === 'enc') updEnc();
  else if (mode === 'stage') updStage();
  else if (mode === 'kick') updKick();
  else if (mode === 'dive') updDive();
  else if (mode === 'dial') updDial();
  else if (mode === 'pinball') updPin();
  else if (mode === 'mines') updMines();
  else if (mode === 'show') updShow();
  else if (mode === 'end') { if (anyOK()) resetGame(); }

  ctx.save();
  if (shake > 0) { ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake--; }
  if (mode === 'title') drawTitle();
  else if (mode === 'card') drawCard();
  else if (mode === 'enc') drawEnc();
  else if (mode === 'stage') drawStage();
  else if (mode === 'kick') drawKick();
  else if (mode === 'dive') drawDive();
  else if (mode === 'dial') drawDial();
  else if (mode === 'pinball') drawPin();
  else if (mode === 'mines') drawMines();
  else if (mode === 'show') drawShow();
  else if (mode === 'end') drawEnd();
  ctx.restore();

  Object.assign(prev, keys);
  for (const k in tapped) delete tapped[k];
  if (mode !== 'dial') digitQ.length = 0;
  requestAnimationFrame(frame);
}

(document.fonts ? Promise.race([document.fonts.load('8px "Press Start 2P"'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve())
  .finally(() => { idx = 0; mode = 'title'; requestAnimationFrame(frame); });
window.__game = { get mode() { return mode; }, get idx() { return idx; }, get st() { return st; }, get kk() { return kk; }, get dv() { return dv; }, get mn() { return mn; }, get sh() { return sh; }, get dl() { return dl; }, get pb() { return pb; }, jump(i) { idx = i; runStep(); }, keys };

// 공통 도구 — DOM 만들기·섞기·소리·폭죽·알림·묻기 창·팀 색
export const $ = (s, r = document) => r.querySelector(s);

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') { for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) { if (c == null || c === false) continue; el.append(c.nodeType ? c : document.createTextNode(String(c))); }
  return el;
}
export const clear = el => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const range = n => Array.from({ length: n }, (_, i) => i);
export const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { } return null; };

// 팀 색 — 와글와글 팀게임 teamColor 와 같은 식(HSL), 3D 캐릭터 윗옷 색과 맞춘다
export function teamColor(i, n) {
  const hue = ((Math.round(i * 360 / Math.max(1, n)) + 18) % 360);
  return `hsl(${hue} 85% 62%)`;
}
export function teamInk(i, n) { const hue = ((Math.round(i * 360 / Math.max(1, n)) + 18) % 360); return `hsl(${hue} 70% 32%)`; }

/* ---------- 소리 ---------- */
let ac = null;
function actx() { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; }
export function unlockAudio() { try { actx(); } catch (e) { } }
function beep(freq = 660, dur = 0.12, type = 'sine', when = 0, vol = 0.16, to) {
  try {
    const c = actx(), o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t0); if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) { }
}
export const sfx = {
  ok() { beep(660, .09, 'triangle'); beep(990, .16, 'triangle', .08); },
  no() { beep(260, .22, 'sawtooth', 0, .08, 140); },
  tick() { beep(1250, .05, 'square', 0, .05); },
  go() { beep(880, .35, 'square', 0, .08); },
  count() { beep(520, .14, 'square', 0, .07); },
  whistle() { beep(2100, .12, 'sine', 0, .12, 2400); beep(2100, .22, 'sine', .14, .12, 1800); },
  climb() { beep(520, .06, 'triangle', 0, .08, 760); },
  slip() { beep(600, .25, 'sine', 0, .08, 240); },
  done() { [523, 659, 784, 1047].forEach((f, i) => beep(f, .2, 'triangle', i * .1)); },
  fanfare() { [523, 659, 784, 1047].forEach((f, i) => beep(f, .22, 'triangle', i * .12)); beep(1047, .55, 'triangle', .5); },
};

/* ---------- 폭죽 ---------- */
export function confetti(power = 160) {
  const cv = h('canvas', { class: 'confetti' }); document.body.append(cv);
  const W = cv.width = innerWidth, H = cv.height = innerHeight, g = cv.getContext('2d');
  const colors = ['#ffd23f', '#ff5a45', '#36d99a', '#6f8cff', '#ff9ecb', '#f5f7ff'];
  const ps = Array.from({ length: power }, () => ({ x: W / 2 + (Math.random() - .5) * W * .4, y: H * .3, vx: (Math.random() - .5) * 18, vy: -Math.random() * 15 - 4, s: 6 + Math.random() * 9, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: colors[(Math.random() * colors.length) | 0] }));
  const t0 = performance.now();
  (function f(t) {
    g.clearRect(0, 0, W, H);
    for (const p of ps) { p.vy += .45; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore(); }
    if (t - t0 < 2300) requestAnimationFrame(f); else cv.remove();
  })(t0);
}

/* ---------- 알림·묻기 ---------- */
export function toast(msg, ms = 2400) {
  const t = h('div', { class: 'toast' }, msg); document.body.append(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, ms);
}
// 확인 창 (브라우저 confirm 대신) → Promise<boolean>
export function ask(msg, ok = '네', no = '아니요') {
  return new Promise(res => {
    const done = v => { ov.remove(); res(v); };
    const ov = h('div', { class: 'overlay mid', onclick: e => { if (e.target === ov) done(false); } },
      h('div', { class: 'dlg' }, h('p', {}, msg), h('div', { class: 'row c' }, h('button', { class: 'btn', onclick: () => done(false) }, no), h('button', { class: 'btn pri', onclick: () => done(true) }, ok))));
    document.body.append(ov);
  });
}
// 글 묻기 창 → Promise<string|null>
export function askText(msg, { password = false, value = '', placeholder = '' } = {}) {
  return new Promise(res => {
    const inp = h('input', { class: 'inp', type: password ? 'password' : 'text', value, placeholder, autocomplete: password ? 'current-password' : 'off' });
    const done = v => { ov.remove(); res(v); };
    const ov = h('div', { class: 'overlay mid' },
      h('form', { class: 'dlg', onsubmit: e => { e.preventDefault(); done(inp.value.trim()); } },
        h('p', { class: 'pre' }, msg), inp,
        h('div', { class: 'row c' }, h('button', { class: 'btn', type: 'button', onclick: () => done(null) }, '취소'), h('button', { class: 'btn pri', type: 'submit' }, '확인'))));
    document.body.append(ov); setTimeout(() => inp.focus(), 30);
  });
}
// 큰 창 (내용 + 단추) → 닫는 함수
export function modal(title, body, buttons = [{ label: '닫기' }]) {
  const close = () => ov.remove();
  const ov = h('div', { class: 'overlay mid' },
    h('div', { class: 'dlg wide' }, h('h3', {}, title), body,
      h('div', { class: 'row c' }, buttons.map(b => h('button', { class: 'btn ' + (b.kind || ''), onclick: () => { if (!b.keep) close(); b.fn && b.fn(); } }, b.label)))));
  document.body.append(ov);
  return close;
}
export const mmss = s => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

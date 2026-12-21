// 👀 몰래 보기 새 창 (2026-12-21, draw/peek.html?r=방) — 선생님 기기에서만 크게. 그림은 바로, 제시어는 🤫 한 번 더 눌러야.
// 진행 화면 [👀 몰래 보기]가 이 창을 연다. 같은 기기의 연결 코드로 Firebase 에 붙어 draw/{방}·drawS/{방}/{판} 을 읽기만 한다(쓰기 없음).
// 체험 모드(?demo=1&peek=1)면 연 창(opener)의 메모리 저장소를 같이 본다(demo-fb.js).
import { connect } from '../../js/fb.js';
import { h, clear, teamColor } from '../../js/util.js';
import { arr, cfgOf, teamsOf, isGuessTurn, turnSec, strokesOf } from './game.js';
import { makeBoard } from './canvas.js';

const code = (new URLSearchParams(location.search).get('r') || '').replace(/\D/g, '');
const app = document.getElementById('app');
const P = { api: null, room: null, rn: null, off: null, boards: [], shown: {}, strokes: {}, sig: '' };

async function boot() {
  if (!code) { app.append(h('div', { class: 'pw-msg' }, '방 번호가 없어요. 진행 화면의 [👀 몰래 보기]로 열어 주세요.')); return; }
  try { P.api = await connect(); } catch (e) { app.append(h('div', { class: 'pw-msg' }, 'Firebase 에 연결하지 못했어요. 진행 화면과 같은 기기·같은 브라우저에서 열어 주세요.')); return; }
  P.api.on('draw/' + code, r => { P.room = r; render(); });
  setInterval(tick, 250);
  window.addEventListener('resize', fitAll);
}

function render() {
  const r = P.room;
  if (!r) { clear(app); app.append(h('div', { class: 'pw-msg' }, '방이 닫혔어요. 이 창을 닫아도 돼요.')); P.sig = ''; return; }
  const T = teamsOf(r.run), n = T.length;
  // 판이 바뀌면 그림 듣기를 다시
  if (r.rn !== P.rn) {
    P.off && P.off(); P.rn = r.rn; P.strokes = {}; P.shown = {};
    if (r.rn) P.off = P.api.on('drawS/' + code + '/' + r.rn, all => { P.strokes = all || {}; P.boards.forEach((b, i) => b && b.set(strokesOf(P.strokes[i]))); });
  }
  const sig = r.rn + '|' + n + '|' + arr(r.teams).map(t => t.n).join(',');
  if (sig !== P.sig) build(r, T);
  tick();
}

function build(r, T) {
  P.sig = r.rn + '|' + T.length + '|' + arr(r.teams).map(t => t.n).join(',');
  P.boards.forEach(b => b && b.destroy()); P.boards = [];
  clear(app);
  const n = T.length;
  app.append(h('header', { class: 'pw-head' },
    h('b', {}, '👀 몰래 보기'), h('span', { class: 'pw-sub' }, `방 ${code} · ${r.rn || 0}판`),
    h('span', { class: 'pw-warn' }, '🤫 선생님만 보는 창 — 교실 TV 로 옮기지 마세요'),
    h('span', { class: 'pw-st', id: 'pwSt' })));
  if (!n) { app.append(h('div', { class: 'pw-msg' }, '아직 판을 시작하지 않았어요. 시작하면 여기에 모둠 그림이 떠요.')); return; }
  const grid = h('div', { class: 'pw-grid', id: 'pwGrid' });
  T.forEach((t, i) => {
    const b = makeBoard(); P.boards[i] = b; b.set(strokesOf(P.strokes[i]));
    const wb = h('button', { class: 'pk-w', onclick: () => { P.shown[i] = !P.shown[i]; tick(); } });
    grid.append(h('section', { class: 'pw-pan', style: { '--c': teamColor(i, n) } },
      h('div', { class: 'pw-ph' }, h('b', {}, (arr(r.teams)[i] || {}).n || (i + 1) + '모둠'), wb),
      h('div', { class: 'pw-state' }), b.el, h('div', { class: 'pw-bar' }, h('span'))));
  });
  app.append(grid);
  fitAll();
}

/* 모둠 수에 맞춰 그림판 크기를 창 안에 꽉 차게 (4:3) */
function fitAll() {
  const grid = document.getElementById('pwGrid'); if (!grid) return;
  const n = grid.children.length, W = window.innerWidth - 24, Hh = window.innerHeight - 80;
  let best = { w: 0, c: 1 };
  for (let c = 1; c <= n; c++) {
    const rows = Math.ceil(n / c), bw = Math.min((W - (c - 1) * 12) / c - 16, ((Hh - (rows - 1) * 12) / rows - 118) * 4 / 3);
    if (bw > best.w) best = { w: bw, c };
  }
  grid.style.setProperty('--cols', best.c); grid.style.setProperty('--bw', Math.max(160, Math.floor(best.w)) + 'px');
  P.boards.forEach(b => b && b.fit());
}

function tick() {
  const r = P.room; if (!r) return;
  const c = cfgOf(r), now = P.api.now(), T = teamsOf(r.run);
  const st = document.getElementById('pwSt');
  if (st) st.textContent = r.status === 'play' ? '🎨 그리는 중' : r.status === 'show' ? '🎬 공개 중' : r.status === 'end' ? '🏁 끝' : '⏳ 대기실';
  document.querySelectorAll('.pw-pan').forEach((pan, i) => {
    const t = T[i]; if (!t) return;
    const mem = arr(t.mem), L = mem.length, cur = mem[Math.min(t.turn, L - 1)] || {}, wait = now < t.ta;
    const sec = turnSec(t, c), left = Math.max(0, (t.ta + sec * 1000 - now) / 1000);
    pan.querySelector('.pw-state').textContent = t.done || r.status !== 'play' ? '🏁 맞히기 끝' :
      wait ? '🔔 넘기는 중' : isGuessTurn(t) ? `🔍 ${cur.n} 맞히는 중 · 답 ${t.tr || 0}/${c.tries}개 · ${Math.ceil(left)}초` : `✏️ ${t.turn + 1}/${L - 1} ${cur.n} 그리는 중 · ${Math.ceil(left)}초`;
    pan.querySelector('.pw-bar span').style.width = (t.done || wait || r.status !== 'play' ? 0 : Math.min(100, left / sec * 100)) + '%';
    const wb = pan.querySelector('.pk-w'), on = !!P.shown[i];
    wb.classList.toggle('on', on); wb.textContent = on ? `🤫 ${t.w}${t.tp ? ' (' + t.tp + ')' : ''}` : '🤫 제시어 보기';
  });
}

boot();

// 🎨 이어그리기 — 학생(아이패드) 화면
// 들어가기(방 번호 → 이름·모둠) → 기다리기 → 내 차례: 1번은 제시어를 보고 그림 / 다음 친구는 앞 그림에 이어서 / 마지막 친구는 맞히기
// 그리는 동안 다른 친구 화면에는 그림이 안 보인다(내 차례가 되어야 처음 봄). 모둠 아이패드 한 대 방식은 차례마다 '🙈 가리개'.
import { howtoOnce, howtoBtn } from '../../js/howto.js';
import { GAMES, hrefTo, findGame } from '../../js/series.js';
import { connect, findCode } from '../../js/fb.js';
import { teamMembers, leaderKey, myKey, orderList } from '../../js/order.js';
import { $, h, clear, store, teamColor, sfx, confetti, toast, ask, unlockAudio, range } from '../../js/util.js';
import { HD, arr, cfgOf, teamsOf, isGuessTurn, turnSec, judge, hintOf, totals, ranked, strokesOf, COLORS, ERASER, addGuess, closeGuess } from './game.js';
import { makeBoard } from './canvas.js';

const app = $('#app');
const ME = { api: null, code: '', room: null, sig: '', tick: null, view: null, cover: '', off: null, keys: [], sk: 0 };
const P = (p = '') => 'draw/' + ME.code + (p ? '/' + p : '');
const SP = (rn, t) => 'drawS/' + ME.code + '/' + rn + '/' + t;

/* ================= 시작 ================= */
async function boot() {
  addEventListener('pointerdown', unlockAudio, { once: true });
  if (!findCode()) { codeScreen(null, true); return; }
  try { ME.api = await connect(); } catch (e) { console.error(e); codeScreen('연결하지 못했어요. 인터넷을 확인하고 새로 고침해 주세요.', true); return; }
  ME.api.onConn(on => { if (on) markOn(); });
  const qr = new URLSearchParams(location.search).get('r') || store('dr_room') || '';
  if (/^\d{4}$/.test(qr)) enter(qr); else codeScreen();
}
function msg(e, t, s, extra) { clear(app); app.append(h('div', { class: 'msg' }, h('div', { class: 'm-e' }, e), h('h2', {}, t), s ? h('p', {}, s) : null, extra || null)); }
const msgEl = (e, t, s) => h('div', { class: 'msg' }, h('div', { class: 'm-e' }, e), h('h2', {}, t), s ? h('p', {}, s) : null);

function codeScreen(err, noFb) {
  stopWatch();
  const inp = h('input', { class: 'pin-inp', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 4, autocomplete: 'off', 'aria-label': '방 번호 4자리' });
  const cells = range(4).map(() => h('span', { class: 'pin-c' }));
  const goBtn = h('button', { class: 'btn pri big wide go', disabled: true, onclick: () => go() }, '🎨 들어가기');
  const paint = () => {
    const v = inp.value.replace(/\D/g, '').slice(0, 4); if (inp.value !== v) inp.value = v;
    cells.forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('on', i === v.length || (v.length === 4 && i === 3)); c.classList.toggle('fill', !!v[i]); });
    goBtn.disabled = v.length !== 4;
  };
  const go = () => { const c = inp.value.trim(); if (!/^\d{4}$/.test(c)) return toast('방 번호 4자리를 넣어요'); enter(c); };
  inp.addEventListener('input', () => { paint(); if (inp.value.length === 4) inp.blur(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  paint();
  const art = h('div', { class: 'i-art dr-art', 'aria-hidden': 'true', html:
    `<svg viewBox="0 0 360 210"><rect x="40" y="18" width="280" height="170" rx="16" fill="#fff" stroke="#26233a" stroke-width="5"/>
     <path class="sq sq1" d="M80 120 q30 -60 60 0 t60 0" stroke="#f0435a" stroke-width="9" fill="none" stroke-linecap="round"/>
     <path class="sq sq2" d="M190 70 l30 30 l40 -45" stroke="#3d8bff" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
     <circle class="sq sq3" cx="250" cy="140" r="24" stroke="#2bb673" stroke-width="9" fill="none"/>
     <g transform="rotate(35 300 60)"><rect x="288" y="20" width="22" height="80" rx="5" fill="#ffd23f" stroke="#26233a" stroke-width="4"/><path d="M288 100 l11 22 l11 -22z" fill="#f8cfae" stroke="#26233a" stroke-width="4"/></g>
     <text x="70" y="62" font-family="Jua" font-size="28" fill="#26233a">?!</text></svg>` });
  const box = noFb
    ? h('div', { class: 'i-card nofb' }, h('div', { class: 'i-qr' }, '📷'), h('div', {}, h('b', {}, '선생님 화면의 QR을 찍어서 들어와요'), h('p', {}, '방 번호는 QR로 한 번 들어온 기기에서 쓸 수 있어요.')))
    : h('div', { class: 'i-card' }, h('div', { class: 'i-lb' }, '방 번호'), h('label', { class: 'pin' }, cells, inp), goBtn);
  clear(app);
  // 넓은 화면: 왼쪽 = 그림·제목·하는 법 / 오른쪽 = 방 번호 · 좁은 화면: 제목 → 방 번호 → 하는 법 (css .intro.code)
  app.append(h('div', { class: 'intro code' },
    h('div', { class: 'i-left' },
      h('div', { class: 'i-hero' }, art, h('h1', { class: 'i-title' }, h('span', { class: 'i-badge' }, '🎨'), '이어그리기'),
        h('p', { class: 'i-sub' }, '1번만 제시어를 알아요. 이어 그린 그림을 보고 마지막 친구가 맞혀요!')),
      h('div', { class: 'i-how' }, h('h3', {}, '🎲 이렇게 놀아요'),
        h('ol', { class: 'i-steps' },
          h('li', {}, h('i', {}, '1'), h('b', {}, '제시어 보고'), h('span', {}, '1번 친구만 몰래')),
          h('li', {}, h('i', {}, '2'), h('b', {}, '이어 그리기'), h('span', {}, '앞 그림만 보고 이어서')),
          h('li', {}, h('i', {}, '3'), h('b', {}, '맞히기!'), h('span', {}, '마지막 친구가 정답을')),
          h('li', { class: 'fv' }, h('i', {}, '🚫'), h('b', {}, '글자 금지'), h('span', {}, '글자·숫자는 쓰면 안 돼요'))))),
    h('div', { class: 'i-right' },
      h('div', { class: 'i-toprow' }, h('a', { class: 'link i-back', href: hrefTo(GAMES[0], 'index.html', 'draw') }, '← 다른 놀이 고르기'), howtoBtn('draw')),
      err ? h('p', { class: 'i-err' }, err) : null, box,
      h('a', { class: 'btn i-solo', href: '../solo.html?g=draw' }, '🎮 혼자 연습하기 — 봇 친구들과 함께'))));
  if (!noFb && !matchMedia('(pointer:coarse)').matches) setTimeout(() => inp.focus(), 60);
  howtoOnce('draw');   // 📖 이 기기에서 처음이면 놀이 설명
}
let unsub = null;
function stopWatch() { if (unsub) { unsub(); unsub = null; } if (ME.tick) { clearInterval(ME.tick); ME.tick = null; } offStrokes(); }
function offStrokes() { if (ME.off) { ME.off(); ME.off = null; } }
async function enter(code) {
  stopWatch();
  const r = await ME.api.get('draw/' + code).catch(() => null);
  if (!r) {
    store('dr_room', null);
    // 다른 놀이 방 번호를 넣었으면 그쪽으로 바로
    const g = await findGame(ME.api, code, 'draw');
    if (g) { location.href = hrefTo(g, 'index.html?r=' + code, 'draw'); return; }
    return codeScreen('그런 방이 없어요. 번호를 확인해요.');
  }
  ME.code = code; store('dr_room', code); ME.sig = '';
  unsub = ME.api.on(P(), room => { ME.room = room; render(); });
  ME.tick = setInterval(() => ME.view && ME.view.tick && ME.view.tick(), 200);
}
function markOn() {
  const r = ME.room, uid = ME.api && ME.api.uid; if (!r || !uid) return;
  if (r.players && r.players[uid]) { ME.api.update(P('players/' + uid), { on: true }).catch(() => { }); ME.api.onDisconnectSet(P('players/' + uid + '/on'), false); }
  Object.entries(r.seats || {}).forEach(([t, s]) => { if (s && s.uid === uid) { ME.api.update(P('seats/' + t), { on: true }).catch(() => { }); ME.api.onDisconnectSet(P('seats/' + t + '/on'), false); } });
}
function myTeam(r) {
  const c = cfgOf(r), uid = ME.api.uid;
  if (c.mode === 'rep') { const k = Object.entries(r.seats || {}).find(([, s]) => s && s.uid === uid); return k ? +k[0] : -1; }
  const p = (r.players || {})[uid]; return p && p.t != null && p.t >= 0 && p.t < arr(r.teams).length ? p.t : -1;
}
function teamHead(r, t, extra) {
  const n = arr(r.teams).length, name = (arr(r.teams)[t] || {}).n || '';
  return h('div', { class: 'thead', style: { '--c': teamColor(t, n) } }, h('b', {}, name), extra || null, h('span', { class: 'code-pill' }, '방 ' + ME.code));
}

/* ================= 화면 고르기 ================= */
function render() {
  const r = ME.room;
  if (!r) { stopWatch(); store('dr_room', null); msg('👋', '방이 닫혔어요', '수고했어요!', h('button', { class: 'btn', onclick: () => codeScreen() }, '다른 방 들어가기')); ME.view = null; return; }
  const c = cfgOf(r), t = myTeam(r), uid = ME.api.uid;
  let sig, make;
  if (r.status === 'lobby') {
    if (t < 0) { sig = 'join|' + c.mode + '|' + JSON.stringify([r.cls ? Object.keys(r.cls).length : 0, arr(r.teams).map(x => x.n), r.seats || {}, Object.values(r.players || {}).map(p => p.hs || '')]); make = joinView; }
    else { const p = (r.players || {})[uid]; sig = 'wait|' + t + '|' + c.mode + '|' + JSON.stringify([arr(r.teams)[t], (r.seats || {})[t], teamMembers(r, t, c.mode, c.repN), p && p.n]); make = waitView; }
  } else if (r.status === 'play') {
    const T = teamsOf(r.run)[t];
    if (!T) { sig = 'spect'; make = () => ({ el: msgEl('👀', '이번 판은 구경해요', '다음 판에 함께 그려요!') }); }
    else if (T.done) { sig = 'done|' + t + '|' + r.rn; make = doneView; }
    else {
      const mem = arr(T.mem), k = T.turn, mine = c.mode === 'rep' || (mem[k] && mem[k].u === uid);
      sig = (mine ? (isGuessTurn(T) ? 'guess|' : 'drawv|') : 'lock|') + t + '|' + r.rn + '|' + k + '|' + T.ta;
      make = mine ? (isGuessTurn(T) ? guessView : drawView) : lockView;
    }
  } else if (r.status === 'show') { sig = 'show|' + t + '|' + r.rn; make = showView; }
  else { sig = 'end|' + t; make = endView; }
  if (sig === ME.sig) { ME.view && ME.view.update && ME.view.update(r); return; }
  ME.sig = sig; offStrokes();
  clear(app); ME.view = make(r, t) || null;
  if (ME.view && ME.view.el) app.append(ME.view.el);
  if (ME.view && ME.view.after) ME.view.after();
}

/* ================= 들어가기 · 기다리기 ================= */
function joinView(r) {
  const c = cfgOf(r), teams = arr(r.teams), n = teams.length, uid = ME.api.uid, api = ME.api;
  const el = h('div', { class: 'join' }, h('h1', { class: 'logo' }, '🎨 이어그리기'));
  if (c.mode === 'rep') {
    el.append(h('p', { class: 'lead' }, '📱 이 아이패드는 우리 모둠 기기예요. 모둠을 골라요.'),
      h('div', { class: 'team-grid' }, teams.map((t, i) => {
        const s = (r.seats || {})[i], taken = s && s.uid !== uid && s.on !== false;
        return h('button', { class: 'tbtn', disabled: taken, style: { '--c': teamColor(i, n) }, onclick: async () => {
          const res = await api.tx(P('seats/' + i), cur => { if (cur && cur.uid !== uid && cur.on !== false) return; return Object.assign({}, cur || {}, { uid, on: true, at: api.now() }); });
          if (!res.committed) return toast('다른 기기가 먼저 골랐어요');
          api.onDisconnectSet(P('seats/' + i + '/on'), false);
        } }, h('b', {}, t.n), taken ? h('small', {}, '다른 기기 사용 중') : h('small', {}, '여기!'));
      })));
    return { el };
  }
  if (r.cls) {
    const used = {}; Object.entries(r.players || {}).forEach(([u, p]) => { if (p.hs && u !== uid && p.on !== false) used[p.hs] = 1; });
    el.append(h('p', { class: 'lead' }, '내 이름을 눌러요.'),
      h('div', { class: 'cls-grid' }, teams.map((t, i) => h('div', { class: 'cls-team', style: { '--c': teamColor(i, n) } }, h('h3', {}, t.n),
        Object.entries(r.cls).filter(([, m]) => m.t === i).sort((a, b) => a[1].o - b[1].o).map(([sid, m]) => h('button', { class: 'name-btn', disabled: !!used[sid], onclick: async () => {
          if (!(await ask(`${m.n} 맞아요?`, '네, 저예요', '아니요'))) return;
          await api.set(P('players/' + uid), { n: m.n, hs: sid, t: m.t, at: api.now(), on: true });
          api.onDisconnectSet(P('players/' + uid + '/on'), false);
        } }, m.n, used[sid] ? h('small', {}, ' 들어옴') : null))))));
    return { el };
  }
  const p = (r.players || {})[uid];
  const name = h('input', { class: 'inp big', maxlength: 8, placeholder: '내 이름', value: (p && p.n) || store('rl_name') || '' });
  el.append(h('div', { class: 'panel' }, name, h('p', { class: 'lead' }, '우리 모둠을 눌러요.'),
    h('div', { class: 'team-grid' }, teams.map((t, i) => h('button', { class: 'tbtn', style: { '--c': teamColor(i, n) }, onclick: async () => {
      const nm = name.value.trim().slice(0, 8); if (!nm) return toast('이름을 먼저 써요');
      store('rl_name', nm);
      await api.set(P('players/' + uid), { n: nm, t: i, at: (p && p.at) || api.now(), on: true });
      api.onDisconnectSet(P('players/' + uid + '/on'), false);
    } }, h('b', {}, t.n))))));
  return { el };
}
function waitView(r, t) {
  const c = cfgOf(r), api = ME.api, uid = api.uid;
  const el = h('div', { class: 'wait' }, teamHead(r, t), howtoBtn('draw', 's', 'link ht-btn ht-wait'));
  howtoOnce('draw');   // QR 로 바로 들어온 친구도 처음 한 번
  // 🔢 순서 — 👑 대표(각자 아이패드) 또는 모둠 아이패드면 ▲▼ 로 바꿈 (js/order.js)
  const list = teamMembers(r, t, c.mode, c.repN, '번');
  const ld = c.mode === 'each' ? leaderKey(r, t, list) : null, me = c.mode === 'each' ? myKey(r, uid) : null;
  const canEdit = list.length > 1 && (c.mode === 'rep' || (me != null && String(me) === String(ld)));
  const onMove = ks => api.set(P('ord/' + t), ks).catch(() => toast('지금은 순서를 바꿀 수 없어요'));
  if (c.mode === 'rep') {
    const seat = (r.seats || {})[t] || {};
    el.append(msgEl('🙌', '우리 모둠 기기 준비 끝!', '차례마다 아이패드를 다음 친구에게 넘겨요. 앞 친구 그림은 내 차례에 처음 봐요!'),
      h('div', { class: 'panel' }, orderList({ list, canEdit, onMove, title: '🖍️ 그리는 순서', note: '판마다 첫 사람이 한 칸씩 바뀌어요. 마지막 사람이 맞혀요. ▲▼ 로 순서를 바꿔요.' }),
        !r.cls ? h('button', { class: 'btn', onclick: () => editNames(arr(seat.names)) }, '✏️ 이름 쓰기') : null,
        h('button', { class: 'link', onclick: () => api.remove(P('seats/' + t)) }, '다른 모둠 고르기')));
    function editNames(cur) {
      const ta = h('textarea', { class: 'inp', rows: 6, placeholder: '한 줄에 한 명씩, 순서대로\n민지\n서준\n하윤' }); ta.value = (cur.length ? cur : list.map(m => m.n)).join('\n');
      const ov = h('div', { class: 'overlay mid' }, h('div', { class: 'dlg' }, h('h3', {}, '🖍️ 이름 (순서대로)'), ta,
        h('div', { class: 'row c' }, h('button', { class: 'btn', onclick: () => ov.remove() }, '취소'), h('button', { class: 'btn pri', onclick: async () => {
          const names = ta.value.split(/\r?\n/).map(s => s.trim().slice(0, 8)).filter(Boolean).slice(0, 12);
          await api.set(P('seats/' + t + '/names'), names.length ? names : null); api.set(P('ord/' + t), null).catch(() => { }); ov.remove();
        } }, '저장'))));
      document.body.append(ov);
    }
  } else {
    const mine = (r.players || {})[uid];
    el.append(msgEl('✅', `${mine ? mine.n : ''}, 준비 끝!`, '선생님이 시작하면 차례대로 그려요.'),
      canEdit ? h('p', { class: 'ord-lead' }, '👑 우리 모둠 대표! 아래에서 순서를 정해요.') : null,
      h('div', { class: 'panel' }, orderList({ list, ld, me, canEdit, onMove, title: '🖍️ 그리는 순서', note: canEdit ? '판마다 첫 사람이 한 칸씩 바뀌어요. 마지막 사람이 맞혀요.' : null }),
        h('button', { class: 'link', onclick: async () => { if (await ask('나가서 다시 고를까요?')) { api.onDisconnectCancel(P('players/' + uid + '/on')); await api.remove(P('players/' + uid)); } } }, r.cls ? '이름 다시 고르기' : '모둠 바꾸기')));
  }
  el.append(h('div', { class: 'panel rules-card' }, h('h3', {}, '📜 이어그리기 규칙'), h('ul', {},
    h('li', {}, '모둠의 1번만 제시어를 보고 그려요. 나머지 친구는 몰라요 🤫'),
    h('li', {}, `한 사람이 ${c.sec}초 동안 그리고, 다음 친구가 앞 그림에 이어서 그려요.`),
    h('li', {}, `마지막 친구는 그림만 보고 답을 ${c.tries}개까지 내요 — 하나라도 맞으면 정답, 결과는 TV에서 공개 (초성 힌트를 쓰면 −${c.hp}점).`),
    h('li', {}, '🚫 글자·숫자는 쓰면 안 돼요! 그림으로만!'),
    h('li', {}, `${c.rounds}판을 해요. 빨리 맞힐수록 점수가 더 많아요.`))));
  return { el };
}

/* ================= 🙈 가리개 (모둠 아이패드 한 대) / 넘겨주는 시간 ================= */
function coverEl(sig, name, role, onGo) {
  return h('div', { class: 'dr-cover' }, h('div', { class: 'dc-in' }, h('div', { class: 'm-e' }, '🙈'),
    h('h2', {}, `${name} 차례!`), h('p', {}, role), h('p', { class: 'hint' }, '다른 친구는 화면을 보지 않기!'),
    h('button', { class: 'btn pri big', onclick: () => { ME.cover = sig; onGo(); } }, `👆 내가 ${name}! 시작`)));
}

/* ================= ✏️ 그리기 ================= */
function drawView(r, t) {
  const api = ME.api, c = cfgOf(r), rn = r.rn;
  let T = teamsOf(r.run)[t];
  const k = T.turn, mem = arr(T.mem), L = mem.length, me = mem[k] || {}, sig = ME.sig, n = arr(r.teams).length;
  const first = k === 0;
  const el = h('div', { class: 'dr-run', style: { '--c': teamColor(t, n) } });
  const go = () => {
    clear(el);
    const timeEl = h('div', { class: 'tbar' }, h('div', { class: 'tfill' }), h('span', { class: 'tnum' }));
    const banner = first
      ? h('div', { class: 'dr-word' }, h('small', {}, `🤫 제시어 (${T.tp || ''}) — 나만 봐요!`), h('b', {}, T.w), h('span', {}, '글자·숫자 없이 그림으로만!'))
      : h('div', { class: 'dr-word cont' }, h('b', {}, '✏️ 앞 친구 그림에 이어서 그려요'), h('span', {}, '무엇을 그린 걸까? 더 잘 알아보게 보태 줘요 (제시어는 몰라요 🤫)'));
    const B = makeBoard({ draw: true, onStroke: s => send(s) });
    ME.keys = [];
    ME.off = api.on(SP(rn, t), v => { const list = strokesOf(v); B.set(list); });
    const tools = h('div', { class: 'dr-tools' });
    const sizes = [['가늘게', 5], ['보통', 11], ['굵게', 24]];
    const pick = () => {
      clear(tools);
      tools.append(h('div', { class: 'dr-cols' }, COLORS.map(col => h('button', { class: 'dr-col' + (B.pen.c === col ? ' on' : ''), style: { background: col }, 'aria-label': '색', onclick: () => { B.pen.c = col; if (B.pen.w > 30) B.pen.w = 11; pick(); } })),
        h('button', { class: 'dr-col er' + (B.pen.c === ERASER ? ' on' : ''), onclick: () => { B.pen.c = ERASER; B.pen.w = 34; pick(); } }, '🧽')),
        h('div', { class: 'dr-sizes' }, sizes.map(([nm, w]) => h('button', { class: 'chip sm' + (B.pen.w === w && B.pen.c !== ERASER ? ' on' : ''), onclick: () => { if (B.pen.c === ERASER) B.pen.c = '#26233a'; B.pen.w = w; pick(); } }, h('i', { class: 'dot', style: { width: w / 1.6 + 'px', height: w / 1.6 + 'px' } }), nm)),
          h('button', { class: 'btn small', onclick: undo }, '↶ 되돌리기')));
    };
    pick();
    // ⏱ 미리 넘기기 없음(2026-12-21): 정한 초를 다 채워야 다음 친구에게 — [다 그렸어요] 대신 남은 시간 안내만
    const doneBtn = h('div', { class: 'dr-done dr-wait' }, k === L - 2 ? '⏱ 시간이 끝나면 맞히는 친구에게 넘어가요' : '⏱ 시간이 끝나면 다음 친구에게 넘어가요');
    const passOv = h('div', { class: 'pass-ov' });
    el.append(teamHead(r, t, h('div', { class: 'prog' }, `${k + 1} / ${L - 1}번째 그림`)), h('div', { class: 'who' }, `🖍️ ${me.n} 차례`), timeEl, banner, B.el, tools, doneBtn, passOv);
    function send(s) {
      const key = String(api.now()).padStart(14, '0') + '_' + api.uid.slice(0, 5) + (ME.sk++);
      ME.keys.push(key);
      api.set(SP(rn, t) + '/' + key, Object.assign({ m: k, at: api.now() }, s)).catch(() => toast('그림을 못 보냈어요 — 시간이 끝났을 수 있어요'));
    }
    function undo() { const key = ME.keys.pop(); if (!key) return toast('되돌릴 선이 없어요'); api.remove(SP(rn, t) + '/' + key).catch(() => { }); }
    view.tick = () => {
      T = teamsOf((ME.room || {}).run)[t] || T;
      const now = api.now(), left = (T.ta + c.sec * 1000 - now) / 1000;
      if (now < T.ta) { passOv.className = 'pass-ov on'; passOv.innerHTML = `<div>${first && T.ta === r.run.at ? '준비!' : '곧 내 차례!'}</div><b>${me.n}</b><span>${Math.ceil((T.ta - now) / 1000)}초 뒤 시작</span>`; B.locked = true; }
      else { passOv.className = 'pass-ov'; B.locked = left <= 0; }
      timeEl.firstChild.style.width = Math.max(0, Math.min(100, left / c.sec * 100)) + '%';
      timeEl.lastChild.textContent = now < T.ta ? c.sec + '초' : Math.max(0, Math.ceil(left)) + '초';
      timeEl.classList.toggle('hurry', left < 6 && now >= T.ta);
      doneBtn.textContent = now < T.ta ? '' : left > 0 ? `⏱ ${Math.ceil(left)}초 더 그려요 — 시간을 다 채우면 ${k === L - 2 ? '맞히는 친구' : '다음 친구'}에게 넘어가요` : '🔔 넘기는 중!';
    };
    view.tick();
  };
  const view = { el, tick: null };
  ME.view = view;
  if (c.mode === 'rep' && ME.cover !== sig) el.append(coverEl(sig, me.n, first ? `🖍️ 1번! 제시어를 보고 그려요.` : `✏️ ${k + 1}번째로 앞 그림에 이어서 그려요.`, go));
  else go();
  return view;
}

/* ================= 🔍 맞히기 ================= */
function guessView(r, t) {
  const api = ME.api, c = cfgOf(r), rn = r.rn;
  let T = teamsOf(r.run)[t];
  const k = T.turn, mem = arr(T.mem), me = mem[k] || {}, sig = ME.sig, n = arr(r.teams).length;
  const el = h('div', { class: 'dr-run guess', style: { '--c': teamColor(t, n) } });
  const go = () => {
    clear(el);
    const timeEl = h('div', { class: 'tbar' }, h('div', { class: 'tfill' }), h('span', { class: 'tnum' }));
    const B = makeBoard();
    ME.off = api.on(SP(rn, t), v => B.set(strokesOf(v)));
    const inp = h('input', { class: 'inp big', placeholder: '정답을 써요', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done' });
    const left = h('span', { class: 'dr-tries' }), hintBox = h('div', { class: 'dr-hint' }), passOv = h('div', { class: 'pass-ov' }), mineBox = h('div', { class: 'dr-mine' });
    const finBtn = h('button', { class: 'btn small', onclick: () => finishNow() }, '✋ 이걸로 끝');
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(false); } });
    el.append(teamHead(r, t, h('div', { class: 'prog' }, '🔍 맞히기')), h('div', { class: 'who' }, `🔍 ${me.n}, 친구들 그림을 보고 맞혀요!`), timeEl, B.el,
      h('div', { class: 'text-row' }, inp, h('button', { class: 'btn pri', onclick: () => submit(false) }, '답 내기')), mineBox, h('div', { class: 'row c' }, left, hintBox, finBtn), passOv);
    function drawHint() {
      clear(hintBox);
      if (T.hint) hintBox.append(h('span', { class: 'dr-cho' }, '💡 ' + hintOf(T)));
      else hintBox.append(h('button', { class: 'btn small', onclick: async () => {
        if (!(await ask(`초성 힌트를 볼까요? (맞혀도 −${c.hp}점)`, '볼래요', '아니요'))) return;
        await api.tx(P('run/T/' + t), cur => { if (!cur || cur.done) return; cur.hint = true; return cur; }).catch(() => { });
      } }, `💡 초성 힌트 (−${c.hp}점)`));
      const mine = arr(T.gs);
      left.textContent = `남은 기회 ${Math.max(0, c.tries - mine.length)}번`;
      clear(mineBox);
      if (mine.length) mineBox.append(h('small', {}, '내가 낸 답 — 맞았는지는 TV에서 공개!'), h('div', {}, mine.map((v, j) => h('span', { class: 'dr-gc' }, h('i', {}, j + 1), v))));
      else mineBox.append(h('small', {}, `생각나는 답을 ${c.tries}개까지 낼 수 있어요. 하나라도 맞으면 정답!`));
      finBtn.hidden = !mine.length;
    }
    // 🔍 답 모아 내기(2026-12-21): 맞았는지 바로 안 알려 줌 — 기회만큼 내고, 그중 하나라도 맞으면 정답(결과는 TV 공개 때)
    let busy = false;
    async function submit(finish) {
      const v = inp.value.trim().slice(0, 40);
      if (!finish && !v) return toast('답을 써요', 1200);
      if (busy) return;
      if (finish && !v && !arr(T.gs).length) return toast('답을 하나는 내요', 1400);
      busy = true;
      const now = api.now(), ok = v ? judge(T, v) : false;
      const res = await api.tx(P('run/T/' + t), cur => {
        if (!cur || cur.done || cur.turn !== k) return;
        if (v) addGuess(cur, v, ok, now, c, finish); else closeGuess(cur, now, false);
        return cur;
      }).catch(() => ({ committed: false }));
      busy = false;
      if (!res.committed) return;
      sfx.climb(); inp.value = ''; inp.focus();
    }
    async function finishNow() {
      const n0 = arr(T.gs).length + (inp.value.trim() ? 1 : 0);
      if (!(await ask(`답 ${n0}개로 끝낼까요? 맞았는지는 TV에서 공개해요!`, '끝낼래요', '더 낼래요'))) return;
      submit(true);
    }
    view.update = rr => { T = teamsOf(rr.run)[t] || T; drawHint(); };
    view.tick = () => {
      T = teamsOf((ME.room || {}).run)[t] || T;
      const now = api.now(), l = (T.ta + c.gsec * 1000 - now) / 1000;
      if (now < T.ta) { passOv.className = 'pass-ov on'; passOv.innerHTML = `<div>🔍 맞힐 차례!</div><b>${me.n}</b><span>${Math.ceil((T.ta - now) / 1000)}초 뒤 그림이 보여요</span>`; }
      else passOv.className = 'pass-ov';
      timeEl.firstChild.style.width = Math.max(0, Math.min(100, l / c.gsec * 100)) + '%';
      timeEl.lastChild.textContent = now < T.ta ? c.gsec + '초' : Math.max(0, Math.ceil(l)) + '초';
      timeEl.classList.toggle('hurry', l < 8 && now >= T.ta);
    };
    drawHint(); view.tick();
    setTimeout(() => inp.focus(), 80);
  };
  const view = { el, tick: null, update: null };
  ME.view = view;
  if (c.mode === 'rep' && ME.cover !== sig) el.append(coverEl(sig, me.n, '🔍 마지막! 친구들 그림을 보고 제시어를 맞혀요.', go));
  else go();
  return view;
}

/* ================= 기다리기(내 차례가 아님) · 끝 ================= */
function lockView(r, t) {
  const uid = ME.api.uid, T = teamsOf(r.run)[t], mem = arr(T.mem), L = mem.length, k = T.turn, cur = mem[k] || {};
  const mi = mem.findIndex(m => m.u === uid);
  let e, tt, s;
  if (mi < 0) { e = '👀'; tt = `${cur.n} 차례`; s = '이번 판은 구경해요.'; }
  else if (mi < k) { e = '✅'; tt = '내 그림을 넘겼어요!'; s = `지금 ${cur.n} ${isGuessTurn(T) ? '맞히는 중 🔍' : '이어 그리는 중 ✏️'}`; }
  else if (mi === L - 1) { e = '🔍'; tt = '나는 마지막에 맞히는 사람!'; s = `친구들 그림은 내 차례에 처음 봐요. 내 차례까지 ${mi - k}명 — 지금 ${cur.n} 그리는 중`; }
  else { e = '⏳'; tt = `내 차례까지 ${mi - k}명`; s = `나는 ${mi + 1}번째로 이어 그려요. 지금 ${cur.n} 그리는 중 ✏️ (그림은 내 차례에 봐요 🤫)`; }
  const next = mi === k + 1;   // 바로 다음이 나
  const cd = h('div', { class: 'lock-time' });
  const view = { el: h('div', { class: 'lock' }, teamHead(r, t), h('div', { class: 'wait-card' }, msgEl(e, tt, s), cd,
    next ? h('div', { class: 'lock-sub next' }, isGuessTurn({ turn: k + 1, mem }) ? '⚡ 다음은 나! 그림 보고 맞힐 준비' : '⚡ 다음은 나! 이어 그릴 준비') : null,
    h('div', { class: 'dr-chainS' }, mem.map((m, i) => h('span', { class: 'dc-p' + (i < k ? ' done' : i === k ? ' cur' : '') + (i === mi ? ' me' : '') }, h('i', {}, i === L - 1 ? '🔍' : i === 0 ? '🖍️' : '✏️'), m.n))))) };
  // 지금 친구의 남은 시간
  view.tick = () => {
    const T2 = teamsOf((ME.room || {}).run)[t] || T, c = cfgOf(ME.room || r), now = ME.api.now();
    cd.textContent = now < T2.ta ? '🔔 넘기는 중!' : `⏱ ${Math.max(0, Math.ceil((T2.ta + turnSec(T2, c) * 1000 - now) / 1000))}초`;
  };
  view.tick();
  return view;
}
function doneView(r, t) {
  const uid = ME.api.uid, c = cfgOf(r), T = teamsOf(r.run)[t], mem = arr(T.mem), L = mem.length;
  const guesser = c.mode === 'rep' || (mem[L - 1] && mem[L - 1].u === uid), g = T.g || {};
  const el = h('div', { class: 'fin' }, teamHead(r, t),
    guesser && g.to && !arr(T.gs).length ? msgEl('⏰', '시간이 끝났어요', '정답은 TV에서 공개해요!')
        : guesser ? msgEl('🥁', '답을 냈어요!', `내 답: ${arr(T.gs).join(' · ')} — 맞았는지는 TV에서 공개해요!`)
          : msgEl('🏁', '우리 모둠 끝!', '다른 모둠이 끝나면 TV에서 그림을 공개해요 🥁'));
  return { el, after: () => sfx.done() };
}
function showView(r, t) {
  return { el: h('div', { class: 'fin' }, t >= 0 ? teamHead(r, t) : null, msgEl('📺', 'TV를 봐요!', '모둠마다 그림이 어떻게 바뀌었는지 공개하고 있어요 🤣')) };
}
function endView(r, t) {
  const tot = totals(r), rk = ranked(tot), me = rk.find(x => x.t === t);
  if (!me) return { el: msgEl('🏁', '끝!', '다음에 함께 그려요.') };
  return { el: h('div', { class: 'end' }, teamHead(r, t), h('div', { class: 'rank-big' }, me.rank === 1 ? '🥇' : me.rank === 2 ? '🥈' : me.rank === 3 ? '🥉' : '🏅', h('b', {}, `${me.rank}등`), h('span', {}, `${me.v}점`)),
    msgEl('🎨', '이어그리기 끝!', '재미있었나요? 그림 실력보다 눈치가 중요해요 😉')), after: () => { if (me.rank === 1) confetti(); } };
}

boot();

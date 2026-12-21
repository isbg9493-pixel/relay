// 🪜 이어달리기 — 학생(아이패드) 화면
// 들어가기: 방 번호 → (각자 접속) 체크보드 명단에서 내 이름 고르기 / 이름 쓰고 모둠 고르기 · (모둠 대표) 모둠 기기 자리 잡기
// 경기: 내 차례 = 문제 풀기(시간 안에 최대한 많이) · 아니면 잠김 → 다 풀면(자가 채점 모드) 우리 모둠 O·X 채점 → 결과
import { GAMES, gameCard, hrefTo, findGame } from './series.js';
import { connect, findCode } from './fb.js';
import { $, h, clear, esc, store, teamColor, sfx, confetti, toast, ask, mmss, unlockAudio, range } from './util.js';
import { check, isNumeric, chosung } from './check.js';
import { howtoOnce, howtoBtn } from './howto.js';
import { teamMembers, leaderKey, myKey, orderList } from './order.js';
import { DEFAULT_CFG, results, stats, teamsOf, finishOrder, feverAll, feverOn, feverLive, streakOf, stepWord, passMove, runSec, runnerOf, helpLeft, sosLeft, halfOpts, helpText } from './score.js';

const app = $('#app');
const ME = { api: null, code: '', room: null, sig: '', tick: null, view: null, frac: null };
const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
const cfgOf = r => Object.assign({}, DEFAULT_CFG, (r && r.cfg) || {});
const P = (p = '') => 'rooms/' + ME.code + (p ? '/' + p : '');

/* 수학 그림·분수 모양: 원리 원정대 엔진의 그림 CSS·세로 분수 (못 불러와도 글자로는 보인다) */
async function engineLook() {
  if (ME.frac !== null) return;
  ME.frac = false;
  for (const u of [new URL('../../wonri-engine/v1/', import.meta.url).href, 'https://isbg9493-pixel.github.io/wonri-engine/v1/']) {
    try {
      const m = await import(u + 'render/frac.js'); ME.frac = m.prettyFrac || false;
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: u + 'render/q.css' }));
      return;
    } catch (e) { }
  }
}
const pretty = el => { try { ME.frac && ME.frac(el); } catch (e) { } return el; };

/* ================= 시작 ================= */
async function boot() {
  addEventListener('pointerdown', unlockAudio, { once: true });
  const qp = new URLSearchParams(location.search);
  if (!findCode()) { qp.get('g') === 'relay' ? codeScreen(null, true) : gameScreen(); return; }
  try { ME.api = await connect(); } catch (e) { console.error(e); codeScreen('연결하지 못했어요. 인터넷을 확인하고 새로 고침해 주세요.', true); return; }
  ME.api.onConn(on => { if (on) markOn(); });
  const qr = qp.get('r') || store('rl_room') || '';
  if (/^\d{4}$/.test(qr)) enter(qr); else if (qp.get('g') === 'relay') codeScreen(); else gameScreen();
}
/* ================= 놀이 고르기(첫 화면) =================
   이어하기 시리즈 중 하나를 고르면 그 놀이의 방 번호 화면으로. QR(?r=)로 오면 이 화면은 건너뜀 */
function gameScreen() {
  stopWatch();
  const q = new URLSearchParams(location.search);
  clear(app);
  app.append(h('div', { class: 'intro gm' },
    h('div', { class: 'i-hero' },
      h('h1', { class: 'i-title' }, h('span', { class: 'i-badge' }, '🔗'), '이어하기 놀이'),
      h('p', { class: 'i-sub' }, '오늘 할 놀이를 골라요. 선생님 TV에 나온 놀이와 같은 것!')),
    h('div', { class: 'gm-list' }, GAMES.map(g => gameCard(g, {
      onclick: () => { if (g.k === 'relay') codeScreen(); else location.href = hrefTo(g, 'index.html'); } }))),
    q.get('t') === '1' && h('div', { class: 'i-teacher' }, h('span', {}, '🧑‍🏫 선생님'),
      h('a', { class: 'btn small', href: hrefTo(GAMES[0], 'host.html') }, '🖥️ 선생님 화면'))));
}
function msg(e, t, s, extra) { clear(app); app.append(h('div', { class: 'msg' }, h('div', { class: 'm-e' }, e), h('h2', {}, t), s ? h('p', {}, s) : null, extra || null)); }
/* ================= 첫 화면(인트로) =================
   학생: 방 번호 4칸 → 들어가기 · 선생님: 아래 줄에서 게임 열기·체험·연결 안내
   noFb = 이 기기에 Firebase 연결 정보가 없음 → 방 번호 칸 대신 'QR로 들어와요' 안내 */
function codeScreen(err, noFb) {
  stopWatch();
  const q = new URLSearchParams(location.search), fb = q.get('fb');
  const keep = u => fb ? u + (u.includes('?') ? '&' : '?') + 'fb=' + encodeURIComponent(fb) : u;
  const inp = h('input', { class: 'pin-inp', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 4, autocomplete: 'off', 'aria-label': '방 번호 4자리' });
  const cells = range(4).map(() => h('span', { class: 'pin-c' }));
  const pin = h('label', { class: 'pin' }, cells, inp);
  const goBtn = h('button', { class: 'btn pri big wide go', disabled: true, onclick: () => go() }, '🏃 들어가기');
  const paint = () => {
    const v = inp.value.replace(/\D/g, '').slice(0, 4); if (inp.value !== v) inp.value = v;
    cells.forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('on', i === v.length || (v.length === 4 && i === 3)); c.classList.toggle('fill', !!v[i]); });
    goBtn.disabled = v.length !== 4;
  };
  const go = () => { const c = inp.value.trim(); if (!/^\d{4}$/.test(c)) return toast('방 번호 4자리를 넣어요'); enter(c); };
  inp.addEventListener('input', () => { paint(); if (inp.value.length === 4) inp.blur(); });
  inp.addEventListener('focus', paint); inp.addEventListener('blur', () => cells.forEach(c => c.classList.remove('on')));
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  paint();

  // 사다리 그림: 세 모둠 꼬마가 각자 사다리를 오른다 (그림만, 누르는 곳 아님)
  const lad = (x, col, y, d) => `<g transform="translate(${x} 0)"><rect x="-26" y="34" width="8" height="196" rx="4" fill="#8a5a2b"/><rect x="18" y="34" width="8" height="196" rx="4" fill="#8a5a2b"/>${range(9).map(k => `<rect x="-20" y="${52 + k * 20}" width="40" height="6" rx="3" fill="${k % 5 === 4 ? '#fff' : '#c98a4b'}"/>`).join('')}<g transform="translate(0 18)"><path d="M-10 0a10 10 0 0 1 20 0v6h-20z" fill="#ffd23f" stroke="#26233a" stroke-width="3"/><circle cy="9" r="3" fill="#26233a"/></g><g class="kid" style="--y:${y}px;animation-delay:${d}s"><rect x="-17" y="-4" width="34" height="34" rx="15" fill="${col}" stroke="#26233a" stroke-width="3"/><circle cx="-6" cy="8" r="3" fill="#26233a"/><circle cx="6" cy="8" r="3" fill="#26233a"/><path d="M-5 16q5 5 10 0" stroke="#26233a" stroke-width="2.6" fill="none" stroke-linecap="round"/><rect x="-25" y="2" width="10" height="7" rx="3.5" fill="${col}" stroke="#26233a" stroke-width="2.4" class="arm"/><rect x="15" y="10" width="10" height="7" rx="3.5" fill="${col}" stroke="#26233a" stroke-width="2.4" class="arm b"/></g></g>`;
  const art = h('div', { class: 'i-art', 'aria-hidden': 'true', html:
    `<svg viewBox="0 0 360 250"><path d="M0 230q90-26 180 0t180 0v20H0z" fill="#7fd46a"/><path d="M20 26q160 26 320 0" stroke="#26233a" stroke-width="2" fill="none"/>${['#ff6a4d', '#ffd23f', '#36d99a', '#3d8bff', '#ff6a4d', '#ffd23f', '#36d99a'].map((c, i) => `<path d="M${36 + i * 44} ${29 + Math.sin(i / 6 * Math.PI) * 10}l9 18 9-18z" fill="${c}"/>`).join('')}${lad(90, '#ff8a9e', 150, 0)}${lad(180, '#ffd23f', 110, .6)}${lad(270, '#5fe0c0', 170, 1.2)}</svg>` });

  const studentBox = noFb
    ? h('div', { class: 'i-card nofb' }, h('div', { class: 'i-qr' }, '📷'), h('div', {}, h('b', {}, '선생님 화면의 QR을 찍어서 들어와요'), h('p', {}, '방 번호는 QR로 한 번 들어온 기기에서 쓸 수 있어요.')))
    : h('div', { class: 'i-card' }, h('div', { class: 'i-lb' }, '방 번호'), pin, goBtn);

  clear(app);
  // 넓은 화면: 왼쪽 = 그림·제목·하는 법 / 오른쪽 = 방 번호(눈에 바로) · 좁은 화면: 제목 → 방 번호 → 하는 법 차례 (css .intro.code)
  app.append(h('div', { class: 'intro code' },
    h('div', { class: 'i-left' },
      h('div', { class: 'i-hero' }, art,
        h('h1', { class: 'i-title' }, h('span', { class: 'i-badge' }, '🪜'), '이어달리기'),
        h('p', { class: 'i-sub' }, '모둠 주자가 차례로 풀고 바통을 넘겨요. 맞힐수록 위로, 앞으로!')),
      h('div', { class: 'i-how' }, h('h3', {}, '🎲 이렇게 놀아요'),
        h('ol', { class: 'i-steps' },
          h('li', {}, h('i', {}, '1'), h('b', {}, '방 번호'), h('span', {}, '선생님 TV의 4자리')),
          h('li', {}, h('i', {}, '2'), h('b', {}, '모둠 고르기'), h('span', {}, '내 이름 · 우리 모둠')),
          h('li', {}, h('i', {}, '3'), h('b', {}, '내 차례!'), h('span', {}, '정해진 초 동안 최대한')),
          h('li', { class: 'fv' }, h('i', {}, '🔥'), h('b', {}, '피버타임'), h('span', {}, '5연속 정답이면 다른 모둠이 반 칸 뒤로'))))),
    h('div', { class: 'i-right' },
      h('div', { class: 'i-toprow' }, h('button', { class: 'link i-back', onclick: () => gameScreen() }, '← 다른 놀이 고르기'), howtoBtn('relay')),
      err ? h('p', { class: 'i-err' }, err) : null,
      studentBox,
      h('a', { class: 'btn i-solo', href: 'solo.html?g=relay' }, '🎮 혼자 연습하기 — 봇 친구들과 함께')),
    q.get('t') === '1' && h('div', { class: 'i-teacher' }, h('span', {}, '🧑‍🏫 선생님'),   // 학생 화면에는 숨김 — 선생님은 host.html 로 바로(또는 주소 끝 ?t=1)
      h('a', { class: 'btn small', href: keep('host.html') }, '🖥️ 게임 열기'),
      h('a', { class: 'btn small', href: 'host.html?demo=1' }, '🤖 혼자 체험'),
      h('a', { class: 'btn small ghost', href: keep('setup.html') }, '🔧 연결 안내'))));
  if (!noFb && !matchMedia('(pointer:coarse)').matches) setTimeout(() => inp.focus(), 60);
  howtoOnce('relay');   // 📖 이 기기에서 처음이면 놀이 설명
}
let unsub = null;
function stopWatch() { if (unsub) { unsub(); unsub = null; } if (ME.tick) { clearInterval(ME.tick); ME.tick = null; } }
async function enter(code) {
  stopWatch();
  const r = await ME.api.get('rooms/' + code).catch(() => null);
  if (!r) {
    store('rl_room', null);
    // 다른 놀이 방 번호를 넣었으면 그쪽으로 바로
    const g = await findGame(ME.api, code, 'relay');
    if (g) { location.href = hrefTo(g, 'index.html?r=' + code); return; }
    return codeScreen('그런 방이 없어요. 번호를 확인해요.');
  }
  ME.code = code; store('rl_room', code); ME.sig = '';
  unsub = ME.api.on(P(), room => { ME.room = room; render(); });
  ME.tick = setInterval(() => ME.view && ME.view.tick && ME.view.tick(), 200);
}
function markOn() {
  const r = ME.room, uid = ME.api && ME.api.uid; if (!r || !uid) return;
  if (r.players && r.players[uid]) { ME.api.update(P('players/' + uid), { on: true }).catch(() => { }); ME.api.onDisconnectSet(P('players/' + uid + '/on'), false); }
  Object.entries(r.seats || {}).forEach(([t, s]) => { if (s && s.uid === uid) { ME.api.update(P('seats/' + t), { on: true }).catch(() => { }); ME.api.onDisconnectSet(P('seats/' + t + '/on'), false); } });
}

/* 지금 나는 몇 번 모둠? (각자 접속: players, 모둠 대표: seats) */
function myTeam(r) {
  const c = cfgOf(r), uid = ME.api.uid;
  if (c.mode === 'rep') { const k = Object.entries(r.seats || {}).find(([, s]) => s && s.uid === uid); return k ? +k[0] : -1; }
  const p = (r.players || {})[uid]; return p && p.t != null && p.t >= 0 && p.t < arr(r.teams).length ? p.t : -1;
}

/* ================= 화면 고르기 ================= */
function render() {
  const r = ME.room;
  if (!r) { stopWatch(); store('rl_room', null); msg('👋', '방이 닫혔어요', '수고했어요!', h('button', { class: 'btn', onclick: () => codeScreen() }, '다른 방 들어가기')); ME.view = null; return; }
  const c = cfgOf(r), t = myTeam(r), uid = ME.api.uid;
  if (arr(r.qs).some(q => q.k === 'm')) engineLook();
  feverWatch(r, c, t);
  let sig, make;
  if (r.status === 'place' && r.pl) {   // 📝 배치고사 — 들어온 학생은 각자 풀기, 아직 안 들어온 학생은 먼저 들어오기
    if (!(r.players || {})[uid]) { sig = 'join|place|' + JSON.stringify([r.cls ? Object.keys(r.cls).length : 0, arr(r.teams).map(x => x.n), Object.values(r.players || {}).map(p => p.hs || '')]); make = joinView; }
    else { sig = 'place|' + r.pl.at; make = placeView; }
  } else if (r.status === 'lobby') {
    if (t < 0) { sig = 'join|' + c.mode + '|' + JSON.stringify([r.cls ? Object.keys(r.cls).length : 0, arr(r.teams).map(x => x.n), r.seats || {}, Object.values(r.players || {}).map(p => p.hs || '')]); make = joinView; }
    else { const p = (r.players || {})[uid]; sig = 'wait|' + t + '|' + c.mode + '|' + JSON.stringify([arr(r.teams)[t], (r.seats || {})[t], teamMembers(r, t, c.mode, c.repN), p && p.n, p && p.ez, c.sec, c.hl, c.sos, c.ezS]); make = waitView; }
  } else if (r.status === 'play') {
    const T = teamsOf(r.run)[t];
    if (!T) { sig = 'spect'; make = () => ({ el: msgEl('👀', '이번 판은 구경해요', '다음 판에 함께 달려요!') }); }
    else if (T.done) {
      if (c.sg && !T.gd) { sig = 'grade|' + t + '|' + JSON.stringify(T.g || {}); make = gradeView; }
      else { sig = 'fin|' + t + '|' + T.gd + '|' + finishOrder(r.run).join(','); make = finView; }
    } else {
      const mem = arr(T.mem), runner = mem[T.turn % Math.max(1, mem.length)] || {};
      const mine = c.mode === 'rep' || runner.u === uid;
      sig = (mine ? 'run|' : 'lock|') + t + '|' + T.turn + '|' + T.ta + (mine ? '|' + T.pos : '|' + (T.a ? Object.keys(T.a).length : 0));
      make = mine ? runView : lockView;
    }
  } else { sig = 'end|' + t; make = endView; }
  if (sig === ME.sig) { ME.view && ME.view.update && ME.view.update(r); return; }
  const prevKind = ME.sig.split('|')[0], keep = prevKind === 'run' && sig.startsWith('run|') && ME.view && ME.view.sameTurn && ME.view.sameTurn(sig);
  ME.sig = sig;
  if (keep) { ME.view.next(r); return; }   // 같은 차례의 다음 문제 → 화면(키보드)은 그대로 두고 문제만 바꾼다
  clear(app); ME.view = make(r, t) || null;
  if (ME.view && ME.view.el) app.append(ME.view.el);
  if (ME.view && ME.view.after) ME.view.after();
}
/* 🔥 다른 모둠 피버로 우리 사다리가 내려가면 알려 준다 (우리 모둠 피버는 내 화면이 따로 축하) */
function feverWatch(r, c, t) {
  if (r.status !== 'play' || !feverLive(c) || !r.run) { ME.fev = null; return; }
  const made = feverAll(r.run, c).map(x => x.made), key = r.run.at;
  if (!ME.fev || ME.fev.key !== key) { ME.fev = { key, made }; return; }
  const names = arr(r.teams);
  made.forEach((m, i) => {
    if (m > (ME.fev.made[i] || 0) && i !== t) { toast(`🔥 ${(names[i] || {}).n || (i + 1) + '모둠'} 피버! 우리 모둠 ${stepWord(c)}`, 2600); sfx.slip(); }
  });
  ME.fev.made = made;
}
const msgEl = (e, t, s) => h('div', { class: 'msg' }, h('div', { class: 'm-e' }, e), h('h2', {}, t), s ? h('p', {}, s) : null);
function teamHead(r, t, extra) {
  const n = arr(r.teams).length, name = (arr(r.teams)[t] || {}).n || '';
  return h('div', { class: 'thead', style: { '--c': teamColor(t, n) } }, h('b', {}, name), extra || null, h('span', { class: 'code-pill' }, '방 ' + ME.code));
}

/* ================= 들어가기 ================= */
function joinView(r) {
  const c = cfgOf(r), teams = arr(r.teams), n = teams.length, uid = ME.api.uid, api = ME.api;
  const el = h('div', { class: 'join' }, h('h1', { class: 'logo' }, '🪜 이어달리기'));
  if (c.mode === 'rep') {
    el.append(h('p', { class: 'lead' }, '📱 이 아이패드는 우리 모둠 대표 기기예요. 모둠을 골라요.'),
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
  const c = cfgOf(r), api = ME.api, uid = ME.api.uid, n = arr(r.teams).length;
  const el = h('div', { class: 'wait' }, teamHead(r, t), howtoBtn('relay', 's', 'link ht-btn ht-wait'));
  howtoOnce('relay');   // QR 로 바로 들어온 친구도 처음 한 번
  // 🔢 달리는 순서 — 👑 대표(각자 아이패드) 또는 모둠 대표 기기면 ▲▼ 로 바꿈, 나머지는 보기만
  const list = teamMembers(r, t, c.mode, c.repN, '번 주자');
  const ld = c.mode === 'each' ? leaderKey(r, t, list) : null, me = c.mode === 'each' ? myKey(r, uid) : null;
  const canEdit = list.length > 1 && (c.mode === 'rep' || (me != null && String(me) === String(ld)));
  const onMove = ks => api.set(P('ord/' + t), ks).catch(() => toast('지금은 순서를 바꿀 수 없어요'));
  if (c.mode === 'rep') {
    const seat = (r.seats || {})[t] || {};
    el.append(msgEl('🙌', '우리 모둠 대표 기기 준비 끝!', '선생님이 시작하면 1번 주자부터 아이패드를 들고 풀어요.'));
    el.append(h('div', { class: 'panel' }, orderList({ list, canEdit, onMove, note: '▲▼ 로 달리는 순서를 바꿔요.' }),
      !r.cls ? h('button', { class: 'btn', onclick: () => editNames(arr(seat.names)) }, '✏️ 주자 이름 쓰기') : null,
      h('button', { class: 'link', onclick: async () => { await api.remove(P('seats/' + t)); } }, '다른 모둠 고르기')));
    function editNames(cur) {
      const ta = h('textarea', { class: 'inp', rows: 6, placeholder: '한 줄에 한 명씩, 달리는 순서대로\n민지\n서준\n하윤' }); ta.value = (cur.length ? cur : list.map(m => m.n)).join('\n');
      const ov = h('div', { class: 'overlay mid' }, h('div', { class: 'dlg' }, h('h3', {}, '🏃 주자 이름 (순서대로)'), ta,
        h('div', { class: 'row c' }, h('button', { class: 'btn', onclick: () => ov.remove() }, '취소'), h('button', { class: 'btn pri', onclick: async () => {
          const names = ta.value.split(/\r?\n/).map(s => s.trim().slice(0, 8)).filter(Boolean).slice(0, 12);
          await api.set(P('seats/' + t + '/names'), names.length ? names : null); api.set(P('ord/' + t), null).catch(() => { }); ov.remove();
        } }, '저장'))));
      document.body.append(ov);
    }
  } else {
    const mine = (r.players || {})[uid];
    if (mine && mine.ez) el.append(h('div', { class: 'ez-note' }, `🌱 나는 도움 모드! 보기로 풀고, 내 차례 시간이 ${c.ezS}초 더 길어요.`));
    el.append(msgEl('✅', `${mine ? mine.n : ''}, 준비 끝!`, canEdit ? '👑 우리 모둠 대표! 아래에서 달리는 순서를 정해요.' : '선생님이 시작하면 내 차례에 문제를 풀어요.'),
      h('div', { class: 'panel' }, orderList({ list, ld, me, canEdit, onMove }),
        h('button', { class: 'link', onclick: async () => { if (await ask('나가서 다시 고를까요?')) { ME.api.onDisconnectCancel(P('players/' + uid + '/on')); await api.remove(P('players/' + uid)); } } }, r.cls ? '이름 다시 고르기' : '모둠 바꾸기')));
  }
  el.append(rulesCard(r));
  return { el };
}
function rulesCard(r) {
  const c = cfgOf(r);
  return h('div', { class: 'panel rules-card' }, h('h3', {}, '📜 오늘의 규칙'), h('ul', {},
    h('li', {}, `한 사람이 ${c.sec}초 동안 문제를 풀고 다음 친구에게 바통을 넘겨요.`),
    h('li', {}, c.mode === 'rep' ? '시간이 다 되면 "바통 터치!" — 아이패드를 다음 친구에게 넘겨요.' : '내 차례가 아니면 화면이 잠겨요. 친구를 응원해요!'),
    h('li', {}, `모든 문제를 다 풀면 끝! 먼저 끝낸 모둠은 시간 가점 (1등 +${c.tb}).`),
    c.hl > 0 ? h('li', {}, `💡 막히면 도움 찬스(모둠에 ${c.hl}번) — 보기 2개만 남기거나 첫 글자를 보여 줘요. 맞히면 그 문제는 점수 반.`) : null,
    c.mode === 'each' && c.sos > 0 ? h('li', {}, `🆘 친구 찬스(모둠에 ${c.sos}번) — 모둠 친구 아이패드로 문제를 보내 답을 추천받아요.`) : null,
    c.sg ? h('li', {}, `🧐 다 풀면 우리 모둠이 스스로 O·X 채점! 실제와 맞으면 +${c.sOk}, 다르면 −${c.sBad}.`) : h('li', {}, c.stage === 'track' ? '맞힐수록 우리 캐릭터가 도착선을 향해 달려요! 🏃' : '맞힐수록(점수가 오를수록) 우리 캐릭터가 사다리를 올라가요! 🪜')));
}

/* ================= 내 차례: 문제 풀기 ================= */
function runView(r, t) {
  const api = ME.api, uid = api.uid;
  let room = r, T = teamsOf(r.run)[t], c = cfgOf(r);
  const n = arr(r.teams).length;
  const sigBase = s => s.split('|').slice(0, 4).join('|');   // run|팀|차례|ta
  const turnSig = sigBase(ME.sig);
  const timeEl = h('div', { class: 'tbar' }, h('div', { class: 'tfill' }), h('span', { class: 'tnum' }));
  const who = h('div', { class: 'who' });
  const qBox = h('div', { class: 'qbox wq' }), picBox = h('div', { class: 'pic' }), hint = h('div', { class: 'cho' });
  const ansBox = h('div', { class: 'ans' }), prog = h('div', { class: 'prog' });
  const pass = h('div', { class: 'pass-ov' });   // 바통 터치 가림막
  const backEl = h('div', { class: 'q-back', hidden: true });   // ⏭ 패스했다 돌아온 문제 표시
  const flash = h('div', { class: 'flash' });
  const aidBox = h('div', { class: 'aids' }), sosBox = h('div', { class: 'sos-box', hidden: true });   // 🙋 💡 도움 찬스 · 🆘 친구 찬스
  const el = h('div', { class: 'run', style: { '--c': teamColor(t, n) } }, teamHead(r, t, prog), who, timeEl, h('div', { class: 'qwrap' }, backEl, qBox, picBox, hint, sosBox), ansBox, aidBox, pass, flash);
  let pos = -1, curQi = -1, busy = false, kind = '', textInp = null, keyVal = '', keyShow = null, lastTick = -1, helped = false, curQ = null;

  function show() {
    room = ME.room; T = teamsOf(room.run)[t]; c = cfgOf(room);
    if (!T) return;
    const N = arr(room.qs).length, mem = arr(T.mem), runner = mem[T.turn % Math.max(1, mem.length)] || {};
    who.textContent = (c.mode === 'rep' ? `🏃 지금 주자: ${runner.n || ''}` : '🏃 내 차례! 최대한 많이 풀어요') + (runner.ez && c.ezS ? ` · 🌱 +${c.ezS}초` : '');
    const sk = feverLive(c) ? streakOf(T, c.fvN).streak : 0;
    prog.textContent = `${T.pos}/${N}` + (sk >= 2 ? ` 🔥${sk}` : '');
    const qi = arr(T.ord)[T.pos];
    const hNow = !!((T.hu || {})['q' + qi]);
    if (T.pos === pos && qi === curQi) {   // ⏭ 패스하면 pos 는 그대로고 문제(ord[pos])만 바뀐다
      if (hNow !== helped && curQ) { helped = hNow; applyHelp(curQ); }   // 💡 방금 도움을 썼으면 그 자리에서 바꿈(키보드 그대로)
      drawAids(); return;
    }
    pos = T.pos; curQi = qi; busy = false; helped = hNow;
    const q = arr(room.qs)[qi]; if (!q) return;
    curQ = q;
    const back = (T.pc || {})['q' + qi] || 0;
    backEl.textContent = back ? `🔁 ${back}번 넘어갔다 돌아온 문제` : ''; backEl.hidden = !back;
    qBox.innerHTML = q.t; pretty(qBox);
    picBox.innerHTML = c.pic && q.v ? q.v : ''; picBox.hidden = !(c.pic && q.v);
    // 🌱 도움 모드 주자면 직접 쓰기 경기여도 보기가 있는 문제는 보기로
    const useChoice = (c.ans === 'choice' || runner.ez) && q.o && q.o.length;
    const k = useChoice ? 'choice' : isNumeric(q.a) ? 'num' : 'text';
    if (k === 'choice' || k !== kind) { kind = k; clear(ansBox); buildAns(q); }
    else if (k === 'text') { textInp.value = ''; textInp.focus(); }
    else { keyVal = ''; keyShow(); }
    applyHelp(q); drawAids();
  }
  /* 💡 도움이 켜진 문제: 보기는 50:50, 직접 쓰기는 첫 글자+초성 / 🌱 도움 모드면 글 답에 초성은 늘 */
  function applyHelp(q) {
    const runner = runnerOf(T);
    if (kind === 'choice') { if (helped && q.o.length > 2) { clear(ansBox); buildAns(q); } }
    const base = kind === 'text' && (c.hint || runner.ez) && q.h ? '힌트: ' + q.h : '';
    hint.textContent = helped && kind !== 'choice' ? '💡 ' + helpText(q, chosung) : base;
    hint.classList.toggle('help', helped && kind !== 'choice');
  }
  function drawAids() {
    if (!T || !curQ) return;
    const qi = curQi, hl = helpLeft(c, T), sl = sosLeft(c, T), s = T.sos;
    const sosHere = s && s.turn === T.turn && s.qi === qi;
    clear(aidBox);
    if (c.hl > 0) aidBox.append(h('button', { class: 'btn aid', disabled: helped || hl <= 0 || (kind === 'choice' && curQ.o.length <= 2), onclick: useHelp },
      helped ? '💡 도움 쓰는 중' : `💡 도움 찬스 (${hl})`, h('small', {}, kind === 'choice' ? '보기 2개만 남기기 · 맞히면 점수 반' : '첫 글자 보기 · 맞히면 점수 반')));
    if (c.mode === 'each' && c.sos > 0) aidBox.append(h('button', { class: 'btn aid', disabled: sl <= 0 || !!sosHere, onclick: askSos },
      `🆘 친구 찬스 (${sl})`, h('small', {}, '모둠 친구에게 물어보기')));
    aidBox.hidden = !aidBox.children.length;
    // 🆘 친구 대답
    clear(sosBox); sosBox.hidden = !sosHere;
    if (sosHere) {
      if (s.v == null) sosBox.append(h('span', { class: 'sos-wait' }, `🆘 ${s.n}에게 물어보는 중… ⏳`));
      else if (s.v === '?') sosBox.append(h('span', {}, `🤷 ${s.n}도 잘 모르겠대요`));
      else {
        sosBox.append(h('span', {}, `💬 ${s.n} 추천: `, h('b', {}, s.v)));
        if (kind === 'text' && textInp) sosBox.append(h('button', { class: 'btn small', onclick: () => { textInp.value = s.v; textInp.focus(); } }, '넣기'));
        if (kind === 'num') sosBox.append(h('button', { class: 'btn small', onclick: () => { keyVal = String(s.v).slice(0, 12); keyShow(); } }, '넣기'));
        ansBox.querySelectorAll('.choice').forEach(b => b.classList.toggle('rec', b.textContent.trim() === String(s.v).trim()));
      }
    }
  }
  const myTurnOk = cur => { if (c.mode !== 'each') return true; const m = arr(cur.mem)[cur.turn]; return !!(m && m.u === uid); };
  async function useHelp() {
    if (busy) return;
    const myPos = pos, qi = curQi;
    const res = await api.tx(P('run/T/' + t), cur => {
      if (!cur || cur.done || cur.pos !== myPos || arr(cur.ord)[myPos] !== qi || !myTurnOk(cur)) return;
      if (helpLeft(c, cur) <= 0) return;
      cur.hu = cur.hu || {}; cur.hu['q' + qi] = 1; return cur;
    }).catch(() => ({ committed: false }));
    if (res.committed) sfx.climb(); else toast('도움 찬스를 더 쓸 수 없어요', 1500);
  }
  function askSos() {
    const room = ME.room, ps = room.players || {}, mates = arr(T.mem).filter(m => m.u && m.u !== uid);
    if (!mates.length) return toast('물어볼 친구가 없어요', 1500);
    const ov = h('div', { class: 'overlay mid' }, h('div', { class: 'dlg' }, h('h3', {}, '🆘 누구에게 물어볼까요?'),
      h('p', { class: 'hint' }, '친구 아이패드에 이 문제가 떠요. 친구가 답을 추천해 주면, 최종 답은 내가 내요.'),
      h('div', { class: 'sos-mates' }, mates.map(m => { const off = !ps[m.u] || ps[m.u].on === false; return h('button', { class: 'btn', disabled: off, onclick: () => { ov.remove(); sendSos(m); } }, (off ? '💤 ' : '🙋 ') + m.n); })),
      h('div', { class: 'row c' }, h('button', { class: 'btn ghost', onclick: () => ov.remove() }, '취소'))));
    document.body.append(ov);
  }
  async function sendSos(m) {
    const myPos = pos, qi = curQi, me = (ME.room.players || {})[uid] || {};
    const res = await api.tx(P('run/T/' + t), cur => {
      if (!cur || cur.done || cur.pos !== myPos || arr(cur.ord)[myPos] !== qi || !myTurnOk(cur) || sosLeft(c, cur) <= 0) return;
      cur.sos = { to: m.u, n: m.n, fm: me.n || '친구', qi, turn: cur.turn, at: api.now() }; cur.sn = (cur.sn || 0) + 1; return cur;
    }).catch(() => ({ committed: false }));
    if (res.committed) sfx.climb(); else toast('친구 찬스를 더 쓸 수 없어요', 1500);
  }
  function buildAns(q) {
    if (kind === 'choice') {
      clear(ansBox);
      const opts = helped ? halfOpts(q, curQi) : q.o;
      ansBox.append(h('div', { class: 'choices' + (opts.length === 2 ? ' two' : '') }, opts.map(o => { const b = h('button', { class: 'choice', onclick: () => submit(o) }); b.innerHTML = esc(o); pretty(b); return b; })),
        h('button', { class: 'btn ghost pass-btn', onclick: () => passQ() }, '패스 ⏭ 뒤로 보내기'));
    } else if (kind === 'text') {
      textInp = h('input', { class: 'inp big', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: '정답을 써요', enterkeyhint: 'done' });
      textInp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(textInp.value); } });
      ansBox.append(h('div', { class: 'text-row' }, textInp, h('button', { class: 'btn pri', onclick: () => submit(textInp.value) }, '확인')), h('button', { class: 'btn ghost pass-btn', onclick: () => passQ() }, '패스 ⏭ 뒤로 보내기'));
      setTimeout(() => textInp.focus(), 50);
    } else {
      const disp = h('div', { class: 'kdisp' });
      keyShow = () => { disp.textContent = keyVal || ' '; };
      const press = k => { if (k === '⌫') keyVal = keyVal.slice(0, -1); else if (k === '␣') { if (keyVal && !/\s$/.test(keyVal)) keyVal += ' '; } else if (keyVal.length < 12) keyVal += k; keyShow(); };
      const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '/'];
      ansBox.append(disp, h('div', { class: 'keypad' }, keys.map(k => h('button', { class: 'key', onclick: () => press(k) }, k)),
        h('button', { class: 'key fn', onclick: () => press('␣'), title: '대분수 띄어쓰기 (예: 2 1/3)' }, '띄움'), h('button', { class: 'key fn', onclick: () => press('⌫') }, '⌫'),
        h('button', { class: 'key ok', onclick: () => submit(keyVal) }, '확인')),
      h('button', { class: 'btn ghost pass-btn', onclick: () => passQ() }, '패스 ⏭ 뒤로 보내기'));
      keyVal = ''; keyShow();
    }
  }
  async function submit(v) {
    if (busy) return;
    const now = api.now(); if (now < T.ta) return;
    v = String(v == null ? '' : v).trim();
    if (v === '') { toast('답을 쓰거나, 모르면 [패스 ⏭]를 눌러요', 1600); return; }
    busy = true;
    const myPos = pos, q = arr(ME.room.qs)[arr(T.ord)[myPos]], ok = check(q, v), N = arr(ME.room.qs).length, sec = runSec(c, T);
    let after = null;
    const res = await api.tx(P('run/T/' + t), cur => {
      after = null;
      if (!cur) return cur;
      if (cur.done || cur.pos !== myPos) return;
      if (c.mode === 'each') { const m = arr(cur.mem)[cur.turn]; if (!m || m.u !== uid) return; }
      const tn = api.now(); if (tn < cur.ta || tn > cur.ta + sec * 1000 + 1500) return;
      cur.a = cur.a || {}; cur.a[myPos] = { v: v.slice(0, 40), ok, m: cur.turn, t: tn };
      if ((cur.hu || {})['q' + arr(cur.ord)[myPos]]) cur.a[myPos].h = 1;   // 💡 도움 쓴 문제 — 맞히면 점수 반
      cur.pos = myPos + 1; if (cur.pos >= N) cur.done = tn;
      after = cur;
      return cur;
    }).catch(() => ({ committed: false }));
    if (!res.committed) { busy = false; return; }
    const sk = ok && after && feverLive(c) ? streakOf(after, c.fvN).streak : 0;
    if (sk && sk % c.fvN === 0) {   // 🔥 피버!
      flash.className = 'flash on fv'; flash.innerHTML = `🔥<b>${sk}연속 정답!</b><small>다른 모둠 모두 ${stepWord(c)}</small>`;
      sfx.fanfare(); confetti(); setTimeout(() => { flash.className = 'flash'; }, 1600);
    } else if (!c.sg) { flash.className = 'flash on ' + (ok ? 'ok' : 'no'); flash.innerHTML = ok ? (sk >= 2 ? `⭕<small>🔥 ${sk}연속!</small>` : '⭕') : '❌<small>정답: ' + esc(q.a) + '</small>'; (ok ? sfx.ok : sfx.no)(); setTimeout(() => { flash.className = 'flash'; }, ok ? 450 : 1100); }
    else sfx.climb();
  }
  /* ⏭ 패스: 틀린 것이 아니라 이 문제를 우리 모둠 문제 줄 맨 뒤로 — 다른 문제를 먼저 풀고, 이 문제는 돌고 돌아 다시 온다 */
  async function passQ() {
    if (busy) return;
    const now = api.now(); if (now < T.ta) return;
    const N = arr(ME.room.qs).length;
    if (N - pos <= 1) { toast('마지막 남은 문제예요. 풀어 봐요!', 1800); return; }
    busy = true;
    const myPos = pos, sec = runSec(c, T);
    const res = await api.tx(P('run/T/' + t), cur => {
      if (!cur) return cur;
      if (c.mode === 'each') { const m = arr(cur.mem)[cur.turn]; if (!m || m.u !== uid) return; }
      const tn = api.now(); if (tn < cur.ta || tn > cur.ta + sec * 1000 + 1500) return;
      return passMove(cur, myPos);
    }).catch(() => ({ committed: false }));
    if (!res.committed) { busy = false; return; }
    sfx.slip && sfx.slip();
    flash.className = 'flash on pv'; flash.innerHTML = '⏭<small>이 문제는 뒤로! 다시 돌아와요</small>';
    setTimeout(() => { flash.className = 'flash'; }, 650);
  }
  function tick() {
    const room = ME.room; if (!room || !T) return;
    const now = api.now(), sec = runSec(cfgOf(room), T), left = (T.ta + sec * 1000 - now) / 1000;
    const mem = arr(T.mem), runner = mem[T.turn % Math.max(1, mem.length)] || {};
    if (now < T.ta) {
      const toGo = Math.ceil((T.ta - now) / 1000), start = room.run.at === T.ta;
      pass.className = 'pass-ov on'; pass.innerHTML = `<div>${start ? '준비!' : '🔔 바통 터치!'}</div><b>${esc(runner.n || '')}</b><span>${start ? toGo + '초 뒤 출발' : (c.mode === 'rep' ? '아이패드를 받아요' : '내 차례예요')}</span>`;
    } else pass.className = 'pass-ov';
    const fill = timeEl.firstChild, num = timeEl.lastChild;
    fill.style.width = Math.max(0, Math.min(100, left / sec * 100)) + '%';
    num.textContent = now < T.ta ? sec + '초' : Math.max(0, Math.ceil(left)) + '초';
    timeEl.classList.toggle('hurry', left <= 5 && now >= T.ta);
    const s = Math.ceil(left); if (now >= T.ta && s <= 5 && s > 0 && s !== lastTick) { lastTick = s; sfx.tick(); }
  }
  return {
    el, tick, after: () => { show(); tick(); try { navigator.vibrate && navigator.vibrate(120); } catch (e) { } },
    sameTurn: s => sigBase(s) === turnSig, next: () => show(), update: () => show(),
  };
}

/* ================= 📝 배치고사 (2026-12-21) =================
   같은 문제를 내 속도로 — 탈락 없음, 맞았는지는 안 알려 줌(실력대로 고르게 모둠을 나누는 데만 씀). players/{나}/pl = {k: 푼 수, s: 맞힌 수} */
function placeView(r) {
  const api = ME.api, uid = api.uid;
  const timeEl = h('div', { class: 'tbar' }, h('div', { class: 'tfill' }), h('span', { class: 'tnum' }));
  const prog = h('span', { class: 'pl-prog' }), qBox = h('div', { class: 'qbox wq' }), picBox = h('div', { class: 'pic' }), hint = h('div', { class: 'cho' }), ansBox = h('div', { class: 'ans' });
  const pre = h('div', { class: 'pass-ov' }), flash = h('div', { class: 'flash' });
  const el = h('div', { class: 'run place' }, h('div', { class: 'thead pl-head' }, h('b', {}, '📝 배치고사'), prog, h('span', { class: 'code-pill' }, '방 ' + ME.code)),
    h('div', { class: 'who' }, '내 실력대로 차근차근! 탈락은 없어요'), timeEl, h('div', { class: 'qwrap' }, qBox, picBox, hint), ansBox, pre, flash);
  let shownK = -1, busy = false, textInp = null, keyVal = '', keyShow = null;
  const mine = () => (((ME.room || {}).players || {})[uid] || {}).pl || { k: 0, s: 0 };
  function show() {
    const room = ME.room; if (!room || !room.pl) return;
    const c = cfgOf(room), qs = arr(room.pl.qs), N = qs.length, me = mine();
    prog.textContent = `${Math.min(me.k, N)}/${N}`;
    if (me.k === shownK) return;
    shownK = me.k; busy = false; clear(ansBox);
    if (me.k >= N) {
      qBox.innerHTML = ''; picBox.hidden = true; hint.textContent = '';
      ansBox.append(msgEl('🎉', '다 풀었어요!', 'TV를 봐요. 모두 끝나면 모둠이 정해져요.'));
      return;
    }
    const q = qs[me.k];
    qBox.innerHTML = q.t; pretty(qBox);
    picBox.innerHTML = c.pic && q.v ? q.v : ''; picBox.hidden = !(c.pic && q.v);
    const useChoice = c.ans === 'choice' && q.o && q.o.length, k = useChoice ? 'choice' : isNumeric(q.a) ? 'num' : 'text';
    hint.textContent = !useChoice && k === 'text' && c.hint && q.h ? '힌트: ' + q.h : '';
    const skip = h('button', { class: 'btn ghost pass-btn', onclick: () => submit(null) }, '모르겠어요 → 다음 문제');
    if (k === 'choice') ansBox.append(h('div', { class: 'choices' + (q.o.length === 2 ? ' two' : '') }, q.o.map(o => { const b = h('button', { class: 'choice', onclick: () => submit(o) }); b.innerHTML = esc(o); pretty(b); return b; })), skip);
    else if (k === 'text') {
      textInp = h('input', { class: 'inp big', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: '정답을 써요', enterkeyhint: 'done' });
      textInp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(textInp.value); } });
      ansBox.append(h('div', { class: 'text-row' }, textInp, h('button', { class: 'btn pri', onclick: () => submit(textInp.value) }, '확인')), skip);
      setTimeout(() => textInp.focus(), 50);
    } else {
      const disp = h('div', { class: 'kdisp' });
      keyVal = ''; keyShow = () => { disp.textContent = keyVal || ' '; };
      const press = x => { if (x === '⌫') keyVal = keyVal.slice(0, -1); else if (x === '␣') { if (keyVal && !/\s$/.test(keyVal)) keyVal += ' '; } else if (keyVal.length < 12) keyVal += x; keyShow(); };
      ansBox.append(disp, h('div', { class: 'keypad' }, ['7', '8', '9', '4', '5', '6', '1', '2', '3', '0', '.', '/'].map(x => h('button', { class: 'key', onclick: () => press(x) }, x)),
        h('button', { class: 'key fn', onclick: () => press('␣') }, '띄움'), h('button', { class: 'key fn', onclick: () => press('⌫') }, '⌫'), h('button', { class: 'key ok', onclick: () => submit(keyVal) }, '확인')), skip);
      keyShow();
    }
  }
  async function submit(v) {
    const room = ME.room; if (busy || !room || !room.pl) return;
    const now = api.now(); if (now < room.pl.at || now > room.pl.end + 1500) return;
    if (v != null) { v = String(v).trim(); if (v === '') { toast('답을 쓰거나 [모르겠어요]를 눌러요', 1500); return; } }
    const me = mine(), q = arr(room.pl.qs)[me.k]; if (!q) return;
    busy = true;
    const ok = v != null && check(q, v);
    await api.update(P('players/' + uid + '/pl'), { k: me.k + 1, s: (me.s || 0) + (ok ? 1 : 0) }).catch(() => { busy = false; });
    flash.className = 'flash on pv'; flash.innerHTML = '✔<small>다음 문제!</small>'; sfx.climb();   // 맞았는지는 안 알려 줌
    setTimeout(() => { flash.className = 'flash'; }, 380);
  }
  function tick() {
    const room = ME.room; if (!room || !room.pl) return;
    const now = api.now(), pl = room.pl, tot = (pl.end - pl.at) / 1000, left = (pl.end - now) / 1000;
    if (now < pl.at) { pre.className = 'pass-ov on'; pre.innerHTML = `<div>📝 배치고사</div><b>${Math.ceil((pl.at - now) / 1000)}</b><span>곧 시작해요</span>`; }
    else pre.className = 'pass-ov';
    timeEl.firstChild.style.width = Math.max(0, Math.min(100, left / tot * 100)) + '%';
    timeEl.lastChild.textContent = now < pl.at ? mmss(tot) : left > 0 ? mmss(left) : '시간 끝!';
    timeEl.classList.toggle('hurry', left <= 10 && now >= pl.at);
    if (left <= 0 && mine().k < arr(pl.qs).length && !busy) { busy = true; clear(ansBox); ansBox.append(msgEl('⏰', '시간 끝!', 'TV를 봐요. 곧 모둠이 정해져요.')); }
  }
  return { el, tick, after: () => { show(); tick(); }, update: () => show() };
}

/* ================= 친구 차례: 잠김 ================= */
function lockView(r, t) {
  const api = ME.api, uid = api.uid, n = arr(r.teams).length;
  // 기다리는 화면: 가운데 카드 하나 — 지금 누구 차례 · 남은 시간 · 내 차례까지 · 달리는 순서 줄 · 우리 모둠 진행 막대
  const big = h('div', { class: 'lock-who' }), sub = h('div', { class: 'lock-sub' }), timer = h('div', { class: 'lock-time' }), prog = h('div', { class: 'prog' });
  const chain = h('div', { class: 'w-chain' }), bar = h('div', { class: 'w-prog' }, h('i'), h('span'));
  const helpBox = h('div', { class: 'sos-help', hidden: true });   // 🆘 친구가 나에게 도움을 청했을 때
  const el = h('div', { class: 'lock', style: { '--c': teamColor(t, n) } }, teamHead(r, t, prog), helpBox,
    h('div', { class: 'wait-card' }, h('div', { class: 'lock-ic' }, '🔒'), big, timer, sub, chain, bar));
  let sosAt = null;
  function drawSos(room, T) {
    const s = T.sos, live = s && s.to === uid && s.turn === T.turn && arr(T.ord)[T.pos] === s.qi && !T.done;
    if (!live) { helpBox.hidden = true; clear(helpBox); sosAt = null; return; }
    if (sosAt === s.at + '|' + (s.v != null)) return;   // 같은 부탁이면 그대로(쓰는 중인 답 지키기)
    sosAt = s.at + '|' + (s.v != null); helpBox.hidden = false; clear(helpBox);
    if (s.v != null) { helpBox.append(h('div', { class: 'sos-sent' }, `✔ ${s.fm}에게 보냈어요: `, h('b', {}, s.v === '?' ? '잘 모르겠어' : s.v))); return; }
    const c = cfgOf(room), q = arr(room.qs)[s.qi]; if (!q) return;
    const send = v => { v = String(v || '').trim(); if (!v) return toast('답을 써요', 1200); api.set(P('run/T/' + t + '/sos/v'), v.slice(0, 40)).then(() => sfx.ok()).catch(() => toast('이미 끝났어요', 1200)); };
    const qEl = h('div', { class: 'qbox wq sos-q' }); qEl.innerHTML = q.t; pretty(qEl);
    let ans;
    if (q.o && q.o.length) ans = h('div', { class: 'choices' + (q.o.length === 2 ? ' two' : '') }, q.o.map(o => { const b = h('button', { class: 'choice', onclick: () => send(o) }); b.innerHTML = esc(o); pretty(b); return b; }));
    else { const inp = h('input', { class: 'inp big', autocomplete: 'off', placeholder: '추천할 답', enterkeyhint: 'send', inputmode: isNumeric(q.a) ? 'decimal' : 'text' }); inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); send(inp.value); } }); ans = h('div', { class: 'text-row' }, inp, h('button', { class: 'btn pri', onclick: () => send(inp.value) }, '보내기')); setTimeout(() => inp.focus(), 60); }
    helpBox.append(...[h('div', { class: 'sos-title' }, `🆘 ${s.fm}가 도움을 청했어요!`), h('div', { class: 'hint' }, '답을 골라 보내면 친구 화면에 추천으로 떠요. 말하지 말고 눌러서!'),
      qEl, c.pic && q.v ? (() => { const p = h('div', { class: 'pic' }); p.innerHTML = q.v; return p; })() : null, ans,
      h('button', { class: 'btn ghost', onclick: () => send('?') }, '🤷 잘 모르겠어')].filter(Boolean));
    try { navigator.vibrate && navigator.vibrate([100, 60, 100]); } catch (e) { }
    sfx.whistle && sfx.whistle();
  }
  function show() {
    const room = ME.room, T = teamsOf(room.run)[t]; if (!T) return;
    drawSos(room, T);
    const c = cfgOf(room), mem = arr(T.mem), M = Math.max(1, mem.length), my = mem.findIndex(m => m.u === uid), runner = mem[T.turn % M] || {};
    const N = arr(room.qs).length, s = stats(T, N);
    prog.textContent = `${T.pos}/${N}`;
    big.textContent = `지금은 ${runner.n || '친구'} 차례`;
    const gap = my < 0 ? -1 : (my - T.turn + M) % M;
    sub.className = 'lock-sub' + (gap === 1 ? ' next' : '');
    sub.textContent = my < 0 ? '곧 우리 모둠 순서에 들어가요' : gap === 1 ? '⚡ 다음은 나! 준비해요' : `내 차례까지 ${gap}명`;
    // 달리는 순서: 지금 주자부터 한 바퀴
    clear(chain);
    for (let k = 0; k < M; k++) { const i = (T.turn + k) % M, m = mem[i] || {}; chain.append(h('span', { class: 'w-p' + (k === 0 ? ' cur' : '') + (i === my ? ' me' : '') }, k === 0 ? '🏃 ' : '', m.n || '')); }
    bar.firstChild.style.width = (N ? T.pos / N * 100 : 0) + '%';
    bar.lastChild.textContent = c.sg ? `우리 모둠 ${T.pos} / ${N}문제 풀었어요` : `우리 모둠 ${T.pos} / ${N}문제 · 맞힌 문제 ${s.ok}개`;
  }
  function tick() {
    const room = ME.room, T = teamsOf(room.run)[t]; if (!T) return;
    const sec = runSec(cfgOf(room), T), now = api.now(), left = Math.max(0, Math.ceil((T.ta + sec * 1000 - now) / 1000));
    timer.textContent = now < T.ta ? '🔔 바통 터치!' : `⏱ ${left}초`;
  }
  return { el, tick, after: () => { show(); tick(); }, update: show };
}

/* ================= 자가 채점 ================= */
function gradeView(r, t) {
  const api = ME.api, T = teamsOf(r.run)[t], qs = arr(r.qs), n = arr(r.teams).length, G = T.g || {}, A = T.a || {};
  const ord = arr(T.ord), items = ord.map((qi, k) => ({ k, q: qs[qi], a: A[k] })).filter(x => x.a);
  const graded = items.filter(x => G[x.k] != null).length;
  const el = h('div', { class: 'grade', style: { '--c': teamColor(t, n) } }, teamHead(r, t),
    h('div', { class: 'msg small' }, h('h2', {}, '🧐 우리 모둠 채점 시간'), h('p', {}, '정답은 안 알려 줘요. 우리 답이 맞았는지 모둠 친구들과 의논해서 O·X를 눌러요. 판단이 실제와 맞으면 가점, 다르면 감점!')),
    h('ol', { class: 'glist' }, items.map(x => {
      const row = h('li', {}, h('div', { class: 'gq', html: x.q.t }), h('div', { class: 'ga' }, '우리 답: ', h('b', {}, x.a.v === '' ? '(패스)' : x.a.v), h('span', { class: 'who' }, ' · ' + ((arr(T.mem)[x.a.m] || {}).n || ''))),
        h('div', { class: 'gbtns' }, [[1, '⭕ 맞았다'], [0, '❌ 틀렸다']].map(([v, l]) => h('button', { class: 'gb' + (G[x.k] === v ? ' on' : '') + (v ? ' o' : ' x'), onclick: () => api.set(P(`run/T/${t}/g/${x.k}`), v) }, l))));
      pretty(row); return row;
    })),
    h('button', { class: 'btn pri big wide', disabled: graded < items.length, onclick: async () => {
      if (!(await ask('채점을 끝낼까요? 끝내면 고칠 수 없어요.'))) return;
      await api.tx(P(`run/T/${t}/gd`), cur => cur || api.now());
    } }, graded < items.length ? `채점 중 (${graded}/${items.length})` : '✅ 채점 끝내기'));
  return { el };
}

/* ================= 다 풀었음 · 기다리기 ================= */
function finView(r, t) {
  const fo = finishOrder(r.run), k = fo.indexOf(t) + 1, c = cfgOf(r);
  const el = h('div', { class: 'fin' }, teamHead(r, t), msgEl(k === 1 ? '🥇' : '🏁', `${k}번째로 완주!`, c.sg ? '채점도 끝! 모두 끝나면 📺 TV에서 채점 공개 쇼가 열려요.' : '다른 모둠을 응원하며 기다려요.'));
  return { el, after: () => { sfx.done(); if (k === 1) confetti(); } };
}

/* ================= 결과 ================= */
function endView(r, t) {
  const rows = results(r), c = cfgOf(r), me = rows.find(x => x.t === t), n = arr(r.teams).length;
  if (!me) return { el: msgEl('🏁', '경기 끝!', '다음 판에 함께해요.') };
  const T = teamsOf(r.run)[t], qs = arr(r.qs), A = T.a || {}, G = T.g || {};
  const el = h('div', { class: 'end', style: { '--c': teamColor(t, n) } }, teamHead(r, t),
    h('div', { class: 'rank-big' }, me.rank === 1 ? '🥇' : me.rank === 2 ? '🥈' : me.rank === 3 ? '🥉' : '🏅', h('b', {}, `${me.rank}등`), h('span', {}, `${me.total}점`)),
    h('div', { class: 'panel break' },
      h('div', {}, `정답 ${me.ok}/${me.N} × ${c.pt}`, h('b', {}, me.base)),
      h('div', {}, me.fr ? `${me.fr}번째 완주 시간 가점` : '시간 가점', h('b', {}, '+' + me.bonus)),
      c.sg ? h('div', {}, `자가 채점 (맞음 ${me.m} · 틀림 ${me.w})`, h('b', {}, (me.self >= 0 ? '+' : '') + me.self)) : null,
      feverOn(c) ? h('div', {}, `🔥 피버 (우리가 ${me.fvMade}번 · 맞은 ⬇${me.fvDrop}칸)`, h('b', {}, me.fvLoss ? '−' + me.fvLoss : '0')) : null,
      h('div', { class: 'tot' }, '합계', h('b', {}, me.total))),
    h('div', { class: 'panel' }, h('h3', {}, '📋 우리 모둠 답 돌아보기'), h('ol', { class: 'rev' }, arr(T.ord).map((qi, k) => {
      const a = A[k], q = qs[qi];
      const li = h('li', { class: a ? (a.ok ? 'ok' : 'no') : 'skip' }, h('div', { class: 'rq', html: q.t }),
        h('div', {}, a ? (a.ok ? '✅ ' : '❌ ') : '⬜ ', a ? (a.v === '' ? '(패스)' : a.v) : '(못 품)', a && a.h ? ' 💡' : '', a && a.ok ? null : h('b', { class: 'ans' }, ' → 정답 ' + q.a),
          c.sg && G[k] != null ? h('span', { class: 'sg' }, ` · 우리 채점 ${G[k] ? 'O' : 'X'} ${!!G[k] === !!(a && a.ok) ? '👍' : '🙈'}`) : null));
      pretty(li); return li;
    }))));
  return { el, after: () => { sfx.fanfare(); if (me.rank === 1) confetti(); } };
}

boot();

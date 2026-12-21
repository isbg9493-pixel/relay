// 🗣️ 이어말하기 — 학생(아이패드) 화면
// 🧩 한 글자씩: 내가 맡은 칸(몇 번째 글자)에 한 글자만 — 친구 글자는 안 보임(✔ 만). 다 모이면 모둠 완성
// 🔤 주제 이어대기: 우리 모둠이 댄 낱말이 보이고, 내 차례에 정한 초 안에 낱말 하나 → 다음 친구
// 모둠 아이패드 한 대 방식: 한 글자씩은 칸마다 '🙈 가리개', 이어대기는 차례 이름만 크게
import { howtoOnce, howtoBtn } from '../../js/howto.js';
import { GAMES, hrefTo, findGame } from '../../js/series.js';
import { connect, findCode } from '../../js/fb.js';
import { teamMembers, leaderKey, myKey, orderList } from '../../js/order.js';
import { $, h, clear, store, teamColor, sfx, confetti, toast, ask, unlockAudio, range } from '../../js/util.js';
import { arr, cfgOf, teamsOf, ONE, HD, isDup, okWord, chainKnown, wordState, totals, ranked } from './game.js';

const app = $('#app');
const ME = { api: null, code: '', room: null, sig: '', tick: null, view: null, cover: '' };
const P = (p = '') => 'say/' + ME.code + (p ? '/' + p : '');

/* ================= 시작 ================= */
async function boot() {
  addEventListener('pointerdown', unlockAudio, { once: true });
  if (!findCode()) { codeScreen(null, true); return; }
  try { ME.api = await connect(); } catch (e) { console.error(e); codeScreen('연결하지 못했어요. 인터넷을 확인하고 새로 고침해 주세요.', true); return; }
  ME.api.onConn(on => { if (on) markOn(); });
  const qr = new URLSearchParams(location.search).get('r') || store('sy_room') || '';
  if (/^\d{4}$/.test(qr)) enter(qr); else codeScreen();
}
function msg(e, t, s, extra) { clear(app); app.append(h('div', { class: 'msg' }, h('div', { class: 'm-e' }, e), h('h2', {}, t), s ? h('p', {}, s) : null, extra || null)); }
const msgEl = (e, t, s) => h('div', { class: 'msg' }, h('div', { class: 'm-e' }, e), h('h2', {}, t), s ? h('p', {}, s) : null);

function codeScreen(err, noFb) {
  stopWatch();
  const inp = h('input', { class: 'pin-inp', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 4, autocomplete: 'off', 'aria-label': '방 번호 4자리' });
  const cells = range(4).map(() => h('span', { class: 'pin-c' }));
  const goBtn = h('button', { class: 'btn pri big wide go', disabled: true, onclick: () => go() }, '🗣️ 들어가기');
  const paint = () => {
    const v = inp.value.replace(/\D/g, '').slice(0, 4); if (inp.value !== v) inp.value = v;
    cells.forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('on', i === v.length || (v.length === 4 && i === 3)); c.classList.toggle('fill', !!v[i]); });
    goBtn.disabled = v.length !== 4;
  };
  const go = () => { const c = inp.value.trim(); if (!/^\d{4}$/.test(c)) return toast('방 번호 4자리를 넣어요'); enter(c); };
  inp.addEventListener('input', () => { paint(); if (inp.value.length === 4) inp.blur(); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  paint();
  const art = h('div', { class: 'i-art sy-art', 'aria-hidden': 'true', html: GAMES.find(g => g.k === 'say').art });
  const box = noFb
    ? h('div', { class: 'i-card nofb' }, h('div', { class: 'i-qr' }, '📷'), h('div', {}, h('b', {}, '선생님 화면의 QR을 찍어서 들어와요'), h('p', {}, '방 번호는 QR로 한 번 들어온 기기에서 쓸 수 있어요.')))
    : h('div', { class: 'i-card' }, h('div', { class: 'i-lb' }, '방 번호'), h('label', { class: 'pin' }, cells, inp), goBtn);
  clear(app);
  // 넓은 화면: 왼쪽 = 그림·제목·하는 법 / 오른쪽 = 방 번호 · 좁은 화면: 제목 → 방 번호 → 하는 법 (css .intro.code)
  app.append(h('div', { class: 'intro code' },
    h('div', { class: 'i-left' },
      h('div', { class: 'i-hero' }, art, h('h1', { class: 'i-title' }, h('span', { class: 'i-badge' }, '🗣️'), '이어말하기'),
        h('p', { class: 'i-sub' }, '한 글자씩 맞춰 낱말을 만들거나, 주제에 맞는 낱말을 차례로 대요!')),
      h('div', { class: 'i-how' }, h('h3', {}, '🎲 이렇게 놀아요'),
        h('ol', { class: 'i-steps' },
          h('li', {}, h('i', {}, '🧩'), h('b', {}, '한 글자씩'), h('span', {}, '내가 맡은 칸에 한 글자만')),
          h('li', {}, h('i', {}, '🤫'), h('b', {}, '말하지 않기'), h('span', {}, '눈빛으로 같은 낱말을!')),
          h('li', {}, h('i', {}, '🔤'), h('b', {}, '이어대기'), h('span', {}, '주제에 맞는 낱말을 차례로')),
          h('li', { class: 'fv' }, h('i', {}, '⏰'), h('b', {}, '시간 안에!'), h('span', {}, '못 대면 우리 모둠 끝'))))),
    h('div', { class: 'i-right' },
      h('div', { class: 'i-toprow' }, h('a', { class: 'link i-back', href: hrefTo(GAMES[0], 'index.html', 'say') }, '← 다른 놀이 고르기'), howtoBtn('say')),
      err ? h('p', { class: 'i-err' }, err) : null, box,
      h('a', { class: 'btn i-solo', href: '../solo.html?g=say' }, '🎮 혼자 연습하기 — 봇 친구들과 함께'))));
  if (!noFb && !matchMedia('(pointer:coarse)').matches) setTimeout(() => inp.focus(), 60);
  howtoOnce('say');   // 📖 이 기기에서 처음이면 놀이 설명
}
let unsub = null;
function stopWatch() { if (unsub) { unsub(); unsub = null; } if (ME.tick) { clearInterval(ME.tick); ME.tick = null; } }
async function enter(code) {
  stopWatch();
  const r = await ME.api.get('say/' + code).catch(() => null);
  if (!r) {
    store('sy_room', null);
    const g = await findGame(ME.api, code, 'say');   // 다른 놀이 방 번호면 그쪽으로
    if (g) { location.href = hrefTo(g, 'index.html?r=' + code, 'say'); return; }
    return codeScreen('그런 방이 없어요. 번호를 확인해요.');
  }
  ME.code = code; store('sy_room', code); ME.sig = '';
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
  if (!r) { stopWatch(); store('sy_room', null); msg('👋', '방이 닫혔어요', '수고했어요!', h('button', { class: 'btn', onclick: () => codeScreen() }, '다른 방 들어가기')); ME.view = null; return; }
  const c = cfgOf(r), t = myTeam(r), uid = ME.api.uid;
  let sig, make;
  if (r.status === 'lobby') {
    if (t < 0) { sig = 'join|' + c.mode + '|' + JSON.stringify([r.cls ? Object.keys(r.cls).length : 0, arr(r.teams).map(x => x.n), r.seats || {}, Object.values(r.players || {}).map(p => p.hs || '')]); make = joinView; }
    else { const p = (r.players || {})[uid]; sig = 'wait|' + t + '|' + c.mode + '|' + c.kind + '|' + JSON.stringify([arr(r.teams)[t], (r.seats || {})[t], teamMembers(r, t, c.mode, c.repN), p && p.n, c.ssec, c.csec, c.rounds]); make = waitView; }
  } else if (r.status === 'play') {
    const T = teamsOf(r.run)[t];
    if (!T) { sig = 'spect'; make = () => ({ el: msgEl('👀', '이번 판은 구경해요', '다음 판에 함께해요!') }); }
    else if (r.run.kind === 'syl') {
      if (T.done) { sig = 'sdone|' + t + '|' + r.rn; make = sylDone; }
      else { sig = 'syl|' + t + '|' + r.rn + (c.mode === 'rep' ? '|' + nextSlot(T, r.run.q.n) : ''); make = sylView; }
    } else { sig = 'chain|' + t + '|' + r.rn + '|' + T.turn + '|' + (T.out ? 1 : 0); make = chainView; }
  } else if (r.status === 'show') { sig = 'show|' + t + '|' + r.rn; make = showView; }
  else { sig = 'end|' + t; make = endView; }
  if (sig === ME.sig) { ME.view && ME.view.update && ME.view.update(r); return; }
  ME.sig = sig;
  clear(app); ME.view = make(r, t) || null;
  if (ME.view && ME.view.el) app.append(ME.view.el);
  if (ME.view && ME.view.after) ME.view.after();
}
const nextSlot = (T, n) => { for (let j = 0; j < n; j++) if (!(T.v && T.v[j])) return j; return n; };

/* ================= 들어가기 · 기다리기 ================= */
function joinView(r) {
  const c = cfgOf(r), teams = arr(r.teams), n = teams.length, uid = ME.api.uid, api = ME.api;
  const el = h('div', { class: 'join' }, h('h1', { class: 'logo' }, '🗣️ 이어말하기'));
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
  const el = h('div', { class: 'wait' }, teamHead(r, t), howtoBtn('say', 's', 'link ht-btn ht-wait'));
  howtoOnce('say');   // QR 로 바로 들어온 친구도 처음 한 번
  // 🔢 순서 — 👑 대표(각자 아이패드) 또는 모둠 아이패드면 ▲▼ 로 바꿈 (js/order.js)
  const list = teamMembers(r, t, c.mode, c.repN, '번');
  const ld = c.mode === 'each' ? leaderKey(r, t, list) : null, me = c.mode === 'each' ? myKey(r, uid) : null;
  const canEdit = list.length > 1 && (c.mode === 'rep' || (me != null && String(me) === String(ld)));
  const onMove = ks => api.set(P('ord/' + t), ks).catch(() => toast('지금은 순서를 바꿀 수 없어요'));
  if (c.mode === 'rep') {
    const seat = (r.seats || {})[t] || {};
    el.append(msgEl('🙌', '우리 모둠 기기 준비 끝!', '차례마다 아이패드를 다음 친구에게 넘겨요.'),
      h('div', { class: 'panel' }, orderList({ list, canEdit, onMove, title: '🗣️ 순서', note: '판마다 첫 사람이 한 칸씩 바뀌어요. ▲▼ 로 순서를 바꿔요.' }),
        !r.cls ? h('button', { class: 'btn', onclick: () => editNames(arr(seat.names)) }, '✏️ 이름 쓰기') : null,
        h('button', { class: 'link', onclick: () => api.remove(P('seats/' + t)) }, '다른 모둠 고르기')));
    function editNames(cur) {
      const ta = h('textarea', { class: 'inp', rows: 6, placeholder: '한 줄에 한 명씩, 순서대로\n민지\n서준\n하윤' }); ta.value = (cur.length ? cur : list.map(m => m.n)).join('\n');
      const ov = h('div', { class: 'overlay mid' }, h('div', { class: 'dlg' }, h('h3', {}, '🗣️ 이름 (순서대로)'), ta,
        h('div', { class: 'row c' }, h('button', { class: 'btn', onclick: () => ov.remove() }, '취소'), h('button', { class: 'btn pri', onclick: async () => {
          const names = ta.value.split(/\r?\n/).map(s => s.trim().slice(0, 8)).filter(Boolean).slice(0, 12);
          await api.set(P('seats/' + t + '/names'), names.length ? names : null); api.set(P('ord/' + t), null).catch(() => { }); ov.remove();
        } }, '저장'))));
      document.body.append(ov);
    }
  } else {
    const mine = (r.players || {})[uid];
    el.append(msgEl('✅', `${mine ? mine.n : ''}, 준비 끝!`, '선생님이 시작하면 TV를 봐요.'),
      canEdit ? h('p', { class: 'ord-lead' }, '👑 우리 모둠 대표! 아래에서 순서를 정해요.') : null,
      h('div', { class: 'panel' }, orderList({ list, ld, me, canEdit, onMove, title: '🗣️ 순서', note: canEdit ? '판마다 첫 사람이 한 칸씩 바뀌어요.' : null }),
        h('button', { class: 'link', onclick: async () => { if (await ask('나가서 다시 고를까요?')) { api.onDisconnectCancel(P('players/' + uid + '/on')); await api.remove(P('players/' + uid)); } } }, r.cls ? '이름 다시 고르기' : '모둠 바꾸기')));
  }
  el.append(h('div', { class: 'panel rules-card' }, h('h3', {}, c.kind === 'syl' ? '📜 🧩 한 글자씩 규칙' : '📜 🔤 주제 이어대기 규칙'), c.kind === 'syl'
    ? h('ul', {},
      h('li', {}, 'TV에 문제와 글자 수가 나와요. 모둠원마다 몇 번째 글자를 맡을지 정해져요.'),
      h('li', {}, '내 칸에는 한 글자만! 친구가 무슨 글자를 썼는지는 안 보여요.'),
      h('li', {}, '🤫 말하지 말고 눈빛으로 같은 낱말을 떠올려요.'),
      h('li', {}, `${c.ssec}초 안에 모두 쓰면 완성! 빨리 완성할수록 점수가 더 많아요.`))
    : h('ul', {},
      h('li', {}, 'TV에 주제가 나와요. 모든 모둠이 같은 주제예요.'),
      h('li', {}, `내 차례가 되면 ${c.csec}초 안에 주제에 맞는 낱말 하나!`),
      h('li', {}, '이미 우리 모둠이 말한 낱말은 다시 못 써요.'),
      h('li', {}, '시간 안에 못 대면 우리 모둠은 끝. 낱말을 많이 댈수록, 오래 버틸수록 점수!'))));
  return { el };
}

/* ================= 🙈 가리개 (모둠 아이패드 한 대) ================= */
function coverEl(sig, name, role, onGo) {
  return h('div', { class: 'dr-cover' }, h('div', { class: 'dc-in' }, h('div', { class: 'm-e' }, '🙈'),
    h('h2', {}, `${name} 차례!`), h('p', {}, role), h('p', { class: 'hint' }, '다른 친구는 화면을 보지 않기!'),
    h('button', { class: 'btn pri big', onclick: () => { ME.cover = sig; onGo(); } }, `👆 내가 ${name}! 시작`)));
}
const tbar = () => h('div', { class: 'tbar' }, h('div', { class: 'tfill' }), h('span', { class: 'tnum' }));
function paintBar(el, left, total) {
  el.firstChild.style.width = Math.max(0, Math.min(100, left / total * 100)) + '%';
  el.lastChild.textContent = Math.max(0, Math.ceil(left)) + '초';
  el.classList.toggle('hurry', left < 6);
}

/* ================= 🧩 한 글자씩 ================= */
function sylView(r, t) {
  const api = ME.api, c = cfgOf(r), uid = api.uid, run = r.run, q = run.q, n = arr(r.teams).length, sig = ME.sig;
  let T = teamsOf(run)[t];
  const mem = arr(T.mem), sl = arr(T.slots), rep = c.mode === 'rep';
  // 내가 맡은 칸: 각자 아이패드 = 내 이름 칸 · 모둠 아이패드 = 아직 안 쓴 첫 칸(한 칸씩)
  const mine = rep ? [nextSlot(T, q.n)].filter(j => j < q.n) : sl.map((k, j) => [k, j]).filter(([k]) => mem[k] && mem[k].u === uid).map(([, j]) => j);
  const el = h('div', { class: 'sy-run syl', style: { '--c': teamColor(t, n) } });
  const view = { el, tick: null, update: null };
  const timeEl = tbar(), slotsEl = h('div', { class: 'sy-slots big' }), inputs = {};
  const stateEl = h('div', { class: 'sy-state' }), actEl = h('div', { class: 'sy-act' });
  const passOv = h('div', { class: 'pass-ov' });
  let editing = false;   // 냈다가 [고치기]를 누른 동안
  const sentAll = () => mine.length && mine.every(j => T.v && T.v[j]);
  const go = () => {
    clear(el);
    el.append(teamHead(r, t, h('div', { class: 'prog' }, `🧩 ${r.rn}판`)), timeEl,
      h('div', { class: 'sy-qbox' }, h('div', { class: 'sy-q' }, q.t), h('div', { class: 'sy-n' }, `${q.n}글자 · 말하지 말고 눈빛으로! 🤫`)),
      h('div', { class: 'sy-board' }, slotsEl, stateEl, actEl), passOv);
    paint();
    if (mine.length && !matchMedia('(pointer:coarse)').matches) setTimeout(() => { const f = inputs[mine[0]]; f && f.focus(); }, 80);
  };
  function paint() {
    const sent = !rep && sentAll() && !editing;
    const cnt = sl.filter((_, j) => T.v && T.v[j]).length;
    clear(slotsEl);
    sl.forEach((k, j) => {
      const who = rep ? `${j + 1}번째` : (mem[k] || {}).n || '';
      if (mine.includes(j) && !sent) {
        const inp = inputs[j] || (inputs[j] = h('input', { class: 'sy-in', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': `${j + 1}번째 글자` }));
        if (!inp.value && T.v && T.v[j] && document.activeElement !== inp) inp.value = T.v[j];
        inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } };
        slotsEl.append(h('div', { class: 'sy-slot me' }, inp, h('small', {}, '👉 ' + (rep ? `${j + 1}번째` : '나'))));
      } else if (mine.includes(j)) {
        // 낸 내 칸: 내 글자는 나만 보임(초록)
        slotsEl.append(h('div', { class: 'sy-slot mine-in' }, h('div', { class: 'sy-box' }, T.v[j]), h('small', {}, '✔ 나')));
      } else slotsEl.append(h('div', { class: 'sy-slot' + (T.v && T.v[j] ? ' in' : '') }, h('div', { class: 'sy-box' }, T.v && T.v[j] ? '✔' : '?'), h('small', {}, who)));
    });
    clear(stateEl); clear(actEl);
    if (!mine.length) {
      stateEl.append(h('div', { class: 'sy-big' }, '😴 이번 문제는 쉬어요'), h('div', { class: 'sy-sub' }, `친구들을 눈빛으로 응원해요! (말하면 안 돼요 🤫) · ${cnt} / ${q.n}칸 썼어요`));
    } else if (sent) {
      stateEl.className = 'sy-state sent';
      stateEl.append(h('div', { class: 'sy-big' }, '✔ 냈어요! 친구들 기다리는 중'), h('div', { class: 'w-prog' }, h('i', { style: { width: cnt / q.n * 100 + '%' } }), h('span', {}, `${cnt} / ${q.n}칸 썼어요`)),
        h('div', { class: 'sy-sub' }, '모두 쓰면 우리 모둠 완성! 그 전까지는 고칠 수 있어요.'));
      actEl.append(h('button', { class: 'btn big wide sy-edit', onclick: () => { editing = true; paint(); setTimeout(() => { const f = inputs[mine[0]]; if (f) { f.focus(); f.select(); } }, 50); } }, '✏️ 고치기'));
    } else {
      stateEl.className = 'sy-state';
      stateEl.append(h('div', { class: 'sy-sub' }, mine.length > 1 ? `내 칸이 ${mine.length}개예요 — 칸마다 한 글자씩!` : '내 칸에 한 글자만 써요'));
      actEl.append(h('button', { class: 'btn pri big wide', onclick: submit }, rep ? '✍️ 다 썼어요 ▶ 다음 친구' : editing ? '✍️ 다시 내기' : '✍️ 냈어요'));
    }
  }
  let busy = false;
  async function submit() {
    if (busy) return;
    const vals = {};
    for (const j of mine) {
      const v = (inputs[j] && inputs[j].value || '').trim();
      if (!ONE.test(v)) { toast(`${mine.length > 1 ? (j + 1) + '번째 칸에 ' : ''}한 글자만 써요 (예: 스)`); inputs[j] && inputs[j].focus(); return; }
      vals[j] = v;
    }
    if (api.now() < run.at) return toast('조금만 기다려요!');
    busy = true;
    const res = await api.tx(P('run/T/' + t), cur => {
      if (!cur || cur.done) return;
      cur.v = Object.assign({}, cur.v || {}, vals);
      // 다 차면 완성(잠금)
      let all = true; for (let j = 0; j < q.n; j++) if (!cur.v[j]) all = false;
      if (all) cur.done = api.now();
      return cur;
    }).catch(() => ({ committed: false }));
    busy = false;
    if (!res.committed) return toast('이미 완성됐어요');
    sfx.ok(); editing = false;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    T = teamsOf((ME.room || r).run)[t] || T; T.v = Object.assign({}, T.v || {}, vals); paint();
  }
  view.update = rr => { T = teamsOf(rr.run)[t] || T; if (document.activeElement && document.activeElement.classList.contains('sy-in')) { refreshOthers(); return; } paint(); };
  // 내가 쓰는 중이면 입력칸은 그대로 두고 친구 칸(✔/?)만 바꿈 — 아이패드 키보드가 닫히지 않게
  function refreshOthers() {
    const boxes = slotsEl.querySelectorAll('.sy-slot:not(.me)');
    let b = 0; sl.forEach((k, j) => { if (mine.includes(j)) return; const el2 = boxes[b++]; if (!el2) return; const on = !!(T.v && T.v[j]); el2.classList.toggle('in', on); el2.firstChild.textContent = on ? '✔' : '?'; });
  }
  view.tick = () => {
    const now = api.now();
    if (now < run.at) { passOv.className = 'pass-ov on'; passOv.innerHTML = `<div>준비!</div><b>${Math.ceil((run.at - now) / 1000)}</b><span>TV를 봐요</span>`; }
    else passOv.className = 'pass-ov';
    paintBar(timeEl, (run.end - Math.max(now, run.at)) / 1000, (run.end - run.at) / 1000);
  };
  ME.view = view;
  if (rep && mine.length && ME.cover !== sig) {
    const k = sl[mine[0]], nm = (mem[k] || {}).n || `${mine[0] + 1}번`;
    el.append(coverEl(sig, nm, `🧩 ${mine[0] + 1}번째 글자를 써요. 앞 친구 글자는 안 보여요!`, go));
    view.tick = () => { };
  } else go();
  return view;
}
function sylDone(r, t) {
  return { el: h('div', { class: 'fin' }, teamHead(r, t), msgEl('🔒', '우리 모둠 완성!', '어떤 낱말이 됐을까? TV에서 한 글자씩 공개해요 🥁')), after: () => sfx.done() };
}

/* ================= 🔤 주제 이어대기 ================= */
function chainView(r, t) {
  const api = ME.api, c = cfgOf(r), uid = api.uid, run = r.run, tp = run.tp, n = arr(r.teams).length;
  let T = teamsOf(run)[t];
  const mem = arr(T.mem), M = Math.max(1, mem.length), k = T.turn, cur = mem[k % M] || {};
  const mine = !T.out && (c.mode === 'rep' || cur.u === uid);
  const el = h('div', { class: 'sy-run chain', style: { '--c': teamColor(t, n) } });
  const timeEl = tbar(), list = h('div', { class: 'sy-words big' }), passOv = h('div', { class: 'pass-ov' });
  const cnt = h('span', { class: 'sy-cnt' });
  el.append(teamHead(r, t, h('div', { class: 'prog' }, `🔤 ${r.rn}판`)),
    h('div', { class: 'sy-qbox' }, h('div', { class: 'sy-q' }, `${tp.ico} ${tp.name}`), h('div', { class: 'sy-n' }, '이미 나온 낱말은 안 돼요')));
  let inp = null;
  if (T.out) el.append(msgEl('⏰', '우리 모둠 끝!', `낱말 ${arr(T.ws).length}개를 댔어요. TV에서 다른 모둠을 응원해요!`));
  else if (mine) {
    inp = h('input', { class: 'inp big', placeholder: `${tp.name} 하나!`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'send' });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); submit(); } });
    el.append(h('div', { class: 'wait-card sy-wcard mine' }, h('div', { class: 'lock-who' }, `🗣️ ${cur.n} 차례!`), timeEl, h('div', { class: 'text-row' }, inp, h('button', { class: 'btn pri', onclick: submit }, '내기!')),
      h('div', { class: 'sy-sub' }, `${tp.name}에 맞는 낱말 하나 · 이미 나온 낱말은 안 돼요`)), passOv);
    setTimeout(() => inp.focus(), 80);
  } else {
    // 기다리는 친구: 지금 누구 차례 · 남은 시간 · 내 차례까지 · 순서 줄 (같은 카드 모양)
    const me = mem.findIndex(m => m.u === uid), d = me < 0 ? -1 : ((me - k) % M + M) % M;
    const chainEl = h('div', { class: 'w-chain' });
    for (let i = 0; i < M; i++) { const x = (k + i) % M; chainEl.append(h('span', { class: 'w-p' + (i === 0 ? ' cur' : '') + (x === me ? ' me' : '') }, i === 0 ? '🗣️ ' : '', (mem[x] || {}).n || '')); }
    el.append(h('div', { class: 'wait-card sy-wcard' }, h('div', { class: 'lock-who' }, `지금은 ${cur.n} 차례`), timeEl,
      d === 1 ? h('div', { class: 'lock-sub next' }, `⚡ 다음은 나! ${tp.name} 하나 미리 생각해 둬요 🤔`) : h('div', { class: 'lock-sub' }, d < 0 ? '이번 판은 구경해요.' : c.mode === 'rep' ? '' : `내 차례까지 ${d}명`),
      chainEl));
  }
  el.append(h('div', { class: 'sy-listh' }, '우리 모둠이 댄 낱말 ', cnt), list);
  function paintList() {
    const ws = arr(T.ws); cnt.textContent = ws.length + '개';
    clear(list); ws.slice().reverse().forEach((w, rk) => { const i = ws.length - 1 - rk, st = wordState(T, i); list.append(h('span', { class: 'sy-w ' + st }, w.v, h('i', {}, st === 'q' ? '❓' : st === 'no' ? '❌' : ''))); });
  }
  let busy = false;
  async function submit() {
    if (busy || !inp) return;
    const v = inp.value.trim().replace(/\s+/g, ' ');
    if (!okWord(v)) return toast('낱말을 써요 (14글자까지)');
    if (isDup(T, v)) { sfx.no(); toast('이미 나온 낱말이에요! 다른 낱말 🤔'); inp.select(); return; }
    const now = api.now(); if (now < T.ta) return toast('조금만 기다려요!');
    busy = true;
    let dup = false;
    const res = await api.tx(P('run/T/' + t), x => {
      dup = false;
      if (!x || x.out || x.turn !== k) return;
      if (now > x.ta + c.csec * 1000 + 1500) return;
      if (isDup(x, v)) { dup = true; return; }
      x.ws = arr(x.ws).concat([{ v, m: k % M, at: now, k: chainKnown(tp, v) ? 1 : 0 }]);
      x.turn = k + 1; x.ta = api.now() + HD;
      return x;
    }).catch(() => ({ committed: false }));
    busy = false;
    if (dup) { sfx.no(); toast('방금 친구가 같은 낱말을 냈어요!'); return; }
    if (!res.committed) return toast('시간이 끝났어요 ⏰');
    sfx.ok();
  }
  const view = {
    el,
    update: rr => { T = teamsOf(rr.run)[t] || T; paintList(); },
    tick: () => {
      const now = api.now();
      if (inp) { if (now < T.ta) { passOv.className = 'pass-ov on'; passOv.innerHTML = `<div>내 차례!</div><b>${cur.n}</b><span>${Math.ceil((T.ta - now) / 1000)}초 뒤 시작</span>`; } else passOv.className = 'pass-ov'; }
      if (!T.out) paintBar(timeEl, now < T.ta ? c.csec : (T.ta + c.csec * 1000 - now) / 1000, c.csec);
    },
  };
  paintList(); view.tick();
  return view;
}

/* ================= 공개 · 끝 ================= */
function showView(r, t) {
  return { el: h('div', { class: 'fin' }, t >= 0 ? teamHead(r, t) : null, msgEl('📺', 'TV를 봐요!', '모둠마다 어떤 낱말이 나왔는지 공개하고 있어요 🥁')) };
}
function endView(r, t) {
  const tot = totals(r), rk = ranked(tot), me = rk.find(x => x.t === t);
  if (!me) return { el: msgEl('🏁', '끝!', '다음에 함께해요.') };
  return { el: h('div', { class: 'end' }, teamHead(r, t), h('div', { class: 'rank-big' }, me.rank === 1 ? '🥇' : me.rank === 2 ? '🥈' : me.rank === 3 ? '🥉' : '🏅', h('b', {}, `${me.rank}등`), h('span', {}, `${me.v}점`)),
    msgEl('🗣️', '이어말하기 끝!', '말 없이도 마음이 통했나요? 😉')), after: () => { if (me.rank === 1) confetti(); } };
}

boot();

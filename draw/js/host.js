// 🎨 이어그리기 — 진행(교사·TV) 화면
// 흐름: 대기실(QR·모둠·제시어 주제·규칙) → 판 진행(모둠별 진행 막대 — TV 에는 그림을 안 보여 줌, 👀 몰래 보기는 선생님만)
//      → 🎬 그림 공개 쇼(모둠마다 그림을 그린 차례대로 다시 그리기 → 맞힌 답 → 제시어 공개) → 다음 판 … → 🏆 최종 결과·💰 MKL
// 데이터: draw/{방} (방·판 진행), drawS/{방}/{판}/{모둠}/{획} (그림 — 크기가 커서 따로 둠, 필요할 때만 듣는다)
import { howtoOnce, howtoBtn } from '../../js/howto.js';
import { GAMES, hrefTo } from '../../js/series.js';
import { connect, findCode, configFromCode, saveCode, isDemo } from '../../js/fb.js';
import { $, h, clear, esc, shuffle, range, store, teamColor, sfx, confetti, toast, ask, modal, unlockAudio } from '../../js/util.js';
import * as MKL from '../../js/mkl.js';
import { teamMembers, leaderKey, hostMems, keepOrd } from '../../js/order.js';
import { TOPICS, TOPIC_KEYS, poolOf } from './words.js';
import { DEFAULT_CFG, HD, arr, cfgOf, teamsOf, isGuessTurn, turnSec, okOf, roundScores, totals, ranked, strokesOf, closeGuess, guessesOf, judge } from './game.js';
import { makeBoard, replay } from './canvas.js';
import * as DEMO from './demo.js';

const app = $('#app');
const H = { api: null, code: '', room: null, unsub: null, view: '', timers: [], draw: null };
const RP = (p = '') => 'draw/' + H.code + (p ? '/' + p : '');
const SP = (r, t) => 'drawS/' + H.code + '/' + r + (t != null ? '/' + t : '');

function stopTimers() { H.timers.forEach(t => (t && t.off ? t.off() : clearInterval(t))); H.timers = []; }
function screen(name) { stopTimers(); H.view = name; H.draw = null; clear(app); document.body.dataset.view = name; window.scrollTo(0, 0); }

/* ================= 시작 ================= */
async function boot() {
  addEventListener('pointerdown', unlockAudio, { once: true });
  if (isDemo()) { H.api = await connect(); document.body.classList.add('demo'); return createRoom(); }
  if (!findCode()) return needCode();
  try { H.api = await connect(); } catch (e) { console.error(e); return needCode('Firebase 에 연결하지 못했어요. 연결 코드를 확인해 주세요.'); }
  const saved = JSON.parse(store('dr_host_room') || 'null');
  if (saved && saved.code) {
    const r = await H.api.get('draw/' + saved.code).catch(() => null);
    if (r && r.hostUid === H.api.uid && r.status !== 'end') { if (await ask(`진행 중이던 방 ${saved.code}이 있어요. 이어서 할까요?`, '이어서', '새로 만들기')) return openRoom(saved.code); }
  }
  createRoom();
}
function needCode(msg) {
  screen('code');
  const inp = h('input', { class: 'inp', placeholder: 'apiKey.projectId.region' });
  app.append(h('div', { class: 'center-box' }, h('div', { class: 'panel narrow' },
    h('h2', {}, '🔌 Firebase 연결 코드가 필요해요'), msg ? h('p', { class: 'warn' }, msg) : null,
    h('p', { class: 'hint' }, '이어달리기와 같은 연결 코드를 써요. 처음이면 ', h('a', { href: '../setup.html' }, '연결 안내'), '를 따라 만들어요.'),
    inp, h('button', { class: 'btn pri wide', onclick: () => { const c = inp.value.trim(); if (!configFromCode(c)) return toast('코드 모양이 달라요'); saveCode(c); location.reload(); } }, '연결하기'),
    h('button', { class: 'btn wide', onclick: () => { location.href = 'host.html?demo=1'; } }, '🤖 연결 없이 체험해 보기 (가상 학생)'))));
}
async function createRoom() {
  const api = H.api;
  let code = '';
  for (let k = 0; k < 20; k++) { code = String(1000 + Math.floor(Math.random() * 9000)); if (isDemo() || !(await api.get('draw/' + code).catch(() => null))) break; }
  const saved = JSON.parse(store('dr_cfg') || '{}');
  await api.set('draw/' + code, { hostUid: api.uid, at: api.now(), status: 'lobby', cfg: Object.assign({}, DEFAULT_CFG, saved), teams: range(4).map(i => ({ n: (i + 1) + '모둠' })) });
  openRoom(code);
}
function openRoom(code) {
  H.code = code; if (!isDemo()) store('dr_host_room', JSON.stringify({ code }));
  if (H.unsub) H.unsub();
  let first = true;
  H.unsub = H.api.on('draw/' + code, room => {
    H.room = room;
    if (!room) { store('dr_host_room', null); toast('방이 닫혔어요'); createRoom(); return; }
    const want = room.status || 'lobby';
    if (want !== H.view || first) { first = false; ({ lobby: lobbyScreen, play: playScreen, show: showScreen, end: endScreen })[want](); }
    else if (H.draw) H.draw();
  });
}
function header(title, sub, code) {
  return h('header', { class: 'hd' }, h('div', { class: 'hd-left' }, h('h1', {}, title), sub ? h('span', { class: 'hd-sub' }, sub) : null),
    h('div', { class: 'hd-right' }, code ? h('span', { class: 'code-pill' }, '방 ', h('b', {}, code)) : null));
}

/* ================= ① 대기실 ================= */
function lobbyScreen() {
  screen('lobby');
  const api = H.api, code = H.code;
  const url = new URL('index.html?r=' + code + (api.fbParam ? '&fb=' + encodeURIComponent(api.fbParam) : ''), location.href).href;
  const qr = h('div', { class: 'qr' });
  try { new window.QRCode(qr, { text: url, width: 340, height: 340, correctLevel: window.QRCode.CorrectLevel.M }); } catch (e) { qr.textContent = '아래 주소로 접속'; }
  const teamsBox = h('div', { class: 'teams' }), rulesBox = h('div', { class: 'rules' }), topicBox = h('div', { class: 'dr-topics' });
  const nTeam = h('span'); let manualN = arr(H.room.teams).length || 4;
  const back = isDemo() ? null : h('button', { class: 'link i-back', onclick: async () => {
    if (!(await ask('이 방을 닫고 놀이 고르기로 갈까요?'))) return;
    if (H.unsub) { H.unsub(); H.unsub = null; } await H.api.remove(RP()).catch(() => { }); store('dr_host_room', null); location.href = hrefTo(GAMES[0], 'host.html', 'draw');
  } }, '← 다른 놀이 고르기');
  const how = howtoBtn('draw', 't');
  howtoOnce('draw', 't');
  app.append(...[header('🎨 이어그리기 · 대기실', '이어하기 시리즈', code), h('div', { class: 'i-toprow' }, back, how),
    h('div', { class: 'lobby' },
      h('section', { class: 'panel join' }, qr, h('div', { class: 'big-code' }, code), h('div', { class: 'url' }, url),
        h('p', { class: 'hint' }, '아이패드로 QR을 찍거나 주소로 들어와요.'), isDemo() ? h('div', { class: 'demo-note' }, '🤖 체험 모드 — 가상 학생이 그리고 맞혀요.',
          h('button', { class: 'btn small', onclick: () => DEMO.addBots(api, code, H.room) }, '🤖 가상 학생 다시 넣기')) : null),
      h('section', { class: 'panel' },
        h('h3', {}, '👥 모둠 ', nTeam),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onclick: () => fromMkl('groups') }, '📋 체크보드 모둠 그대로'),
          h('button', { class: 'btn', onclick: () => fromMkl('random') }, '🎲 체크보드 명단 무작위'),
          h('span', { class: 'sep' }),
          h('button', { class: 'btn', onclick: () => manual(manualN - 1) }, '−'),
          h('button', { class: 'btn', onclick: () => manual(manualN) }, '✏️ 직접 모둠 정하기'),
          h('button', { class: 'btn', onclick: () => manual(manualN + 1) }, '+')),
        teamsBox,
        h('h3', { class: 'mt' }, '🖍️ 제시어'), topicBox),
      h('section', { class: 'panel' }, h('h3', {}, '⚙️ 규칙'), rulesBox,
        h('button', { class: 'btn pri big wide', onclick: start }, '🎨 시작!')))].filter(Boolean));

  async function manual(n) {
    n = Math.max(2, Math.min(8, n)); manualN = n;
    const r = H.room, old = arr(r.teams), teams = range(n).map(i => ({ n: (old[i] && !r.cls ? old[i].n : (i + 1) + '모둠') }));
    const up = { teams, cls: null, ord: null };
    Object.entries(r.players || {}).forEach(([u, p]) => { if (p.hs || (p.t != null && p.t >= n)) up['players/' + u + '/t'] = -1; if (p.hs) up['players/' + u + '/hs'] = null; });
    Object.keys(r.seats || {}).forEach(t => { if (+t >= n) up['seats/' + t] = null; });
    await api.update(RP(), up);
  }
  async function fromMkl(kind) {
    toast('체크보드에 연결하는 중…');
    const g = kind === 'groups' ? await MKL.loadGroups() : await MKL.loadRandom(manualN);
    if (!g) return;
    if (!g.teams.length) return toast(kind === 'groups' ? '체크보드에 이번 달 모둠이 없어요. 무작위로 나눠 보세요.' : '체크보드 명단이 비어 있어요.');
    const cls = {}; g.teams.forEach((t, ti) => t.mem.forEach((m, o) => { cls[m.s] = { n: m.n, t: ti, o }; }));
    const up = { teams: g.teams.map(t => ({ n: t.n })), cls, seats: null, ord: null };
    Object.entries(H.room.players || {}).forEach(([u, p]) => { up['players/' + u + '/t'] = p.hs && cls[p.hs] ? cls[p.hs].t : -1; if (p.hs && !cls[p.hs]) up['players/' + u + '/hs'] = null; });
    await api.update(RP(), up);
    manualN = g.teams.length;
    toast(`${g.teams.length}모둠 · ${Object.keys(cls).length}명을 불러왔어요`, 3500);
  }
  const set = (k, v) => { api.update(RP('cfg'), { [k]: v }); const p = JSON.parse(store('dr_cfg') || '{}'); p[k] = v; store('dr_cfg', JSON.stringify(p)); };
  function drawTopics() {
    const c = cfgOf(H.room), sel = arr(c.topics);
    const on = k => sel.includes(k);
    const flip = k => {
      let next = k === 'mix' ? ['mix'] : (on(k) ? sel.filter(x => x !== k) : sel.filter(x => x !== 'mix').concat([k]));
      if (!next.length) next = ['mix'];
      set('topics', next);
    };
    clear(topicBox);
    const custom = String(c.custom || '').trim();
    topicBox.append(
      h('div', { class: 'chips' + (custom ? ' dim' : '') },
        h('button', { class: 'chip' + (on('mix') ? ' on' : ''), onclick: () => flip('mix') }, '🎲 랜덤 (모든 주제)'),
        TOPIC_KEYS.map(k => h('button', { class: 'chip' + (on(k) ? ' on' : ''), onclick: () => flip(k) }, TOPICS[k].ico + ' ' + TOPICS[k].name))),
      h('details', { class: 'own', open: !!custom },
        h('summary', {}, '✏️ 제시어 직접 쓰기 (지정 출제)' + (custom ? ` — ${custom.split(/\r?\n/).filter(s => s.trim()).length}개, 이것만 나와요` : '')),
        (() => {
          const ta = h('textarea', { class: 'inp', rows: 4, placeholder: '한 줄에 하나씩\n눈사람\n산타 할아버지|산타\n고래 싸움에 새우 등 터진다#고래,새우' });
          ta.value = c.custom || '';
          ta.addEventListener('change', () => set('custom', ta.value.slice(0, 4000)));
          return ta;
        })(),
        h('p', { class: 'hint' }, '‘정답|다른 정답’ 으로 인정 답안을, 속담처럼 긴 말은 ‘#핵심어,핵심어’ 를 붙이면 핵심어가 다 들어간 답도 정답이에요. 비우면 위 주제에서 골라요.')),
      h('p', { class: 'hint' }, `모둠마다 다른 제시어가 나와요 · 후보 ${poolOf(sel, c.custom).length}개`));
  }
  function drawRules() {
    const c = cfgOf(H.room); clear(rulesBox);
    rulesBox.append(...[
      seg('방식', c.mode, [['each', '📱 각자 아이패드', '내 차례인 사람만 그림, 나머지는 기다림'], ['rep', '🙌 모둠 아이패드 1대', '차례마다 다음 친구에게 넘겨요']], v => set('mode', v)),
      seg('제시어', c.same ? 'same' : 'diff', [['diff', '🔀 모둠마다 다른 제시어', '모둠끼리 서로 다른 낱말'], ['same', '🟰 모든 모둠 같은 제시어', '같은 낱말을 모둠마다 어떻게 그렸나 비교']], v => set('same', v === 'same')),
      stepper('몇 판', c.rounds, 1, 10, v => set('rounds', v)),
      stepper('그리는 시간(초, 한 명 — 시간을 다 채워야 넘어가요)', c.sec, 10, 120, v => set('sec', v), 5),
      stepper('맞히는 시간(초)', c.gsec, 15, 120, v => set('gsec', v), 5),
      stepper('맞히는 친구 답 개수(하나라도 맞으면 정답)', c.tries, 1, 5, v => set('tries', v)),
      h('div', { class: 'score-rule' },
        stepper('맞히면', c.pt, 1, 50, v => set('pt', v)),
        stepper('가장 빨리 맞히면 +', c.sb, 0, 30, v => set('sb', v)),
        stepper('초성 힌트 쓰면 −', c.hp, 0, 20, v => set('hp', v)),
        h('p', { class: 'hint' }, `빨리 맞힌 순서로 1등 +${c.sb} · 2등 +${Math.round(c.sb * 2 / 3)} · 3등 +${Math.round(c.sb / 3)}`)),
      c.mode === 'rep' && !H.room.cls ? stepper('사람 수(이름을 안 쓴 모둠)', c.repN, 2, 10, v => set('repN', v)) : null,
      h('p', { class: 'hint' }, '🖍️ 모둠의 1번만 제시어를 보고 그려요 → 다음 친구가 이어 그리고 → 마지막 친구가 맞혀요. 그리는 동안 다른 친구 화면에는 그림이 안 보여요.')].filter(Boolean));
  }
  function drawTeams() {
    const r = H.room, c = cfgOf(r), teams = arr(r.teams), players = r.players || {}, cls = r.cls || null, n = teams.length;
    nTeam.textContent = `${n}모둠` + (cls ? ' · 체크보드 명단' : ''); clear(teamsBox);
    teams.forEach((t, i) => {
      const seat = (r.seats || {})[i];
      // 🔢 순서(◀▶)·👑 대표 (js/order.js) — 판마다 첫 사람은 여기서 한 칸씩 돌아간다
      const list = teamMembers(r, i, c.mode, c.repN, '번'), ld = c.mode === 'each' ? leaderKey(r, i, list) : null;
      teamsBox.append(h('div', { class: 'tcard', style: { '--c': teamColor(i, n) } },
        h('input', { class: 'tname', value: t.n, maxlength: 8, onchange: e => api.update(RP('teams/' + i), { n: e.target.value.trim().slice(0, 8) || (i + 1) + '모둠' }) }),
        c.mode === 'rep' ? h('div', { class: 'seat' + (seat ? ' on' : '') }, seat ? '📱 기기 연결됨' : '📱 기기 기다리는 중') : null,
        hostMems({ list, ld, showLd: c.mode === 'each',
          onMove: ks => api.set(RP('ord/' + i), ks),
          onLeader: k => api.update(RP('teams/' + i), { ld: k }),
          onKick: async m => { if (await ask(`${m.n} 학생을 내보낼까요?`)) api.remove(RP('players/' + m.u)); } })));
    });
    teamsBox.append(h('p', { class: 'hint ord-help' }, c.mode === 'each' ? '◀▶ 로 그리는 순서를 바꿔요 · ♡ 를 누르면 👑 대표 — 대표 학생도 자기 아이패드에서 순서를 정할 수 있어요.' : '◀▶ 로 그리는 순서를 바꿔요 — 모둠 아이패드에서도 바꿀 수 있어요.'));
    const loose = Object.entries(players).filter(([, p]) => p.t == null || p.t < 0 || p.t >= n);
    if (loose.length && c.mode === 'each') teamsBox.append(h('div', { class: 'hint' }, '모둠을 고르는 중: ' + loose.map(([, p]) => p.n).join(', ')));
  }
  H.draw = () => { drawRules(); drawTeams(); if (!(topicBox.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA')) drawTopics(); };   // 칩을 누른 뒤에도 다시 그림(예전엔 누른 칩에 초점이 남아 안 바뀌었다) — 직접 쓰는 중일 때만 건너뜀
  H.draw();
  if (isDemo() && !Object.keys(H.room.players || {}).length) DEMO.addBots(api, code, H.room);

  async function start() {
    const r = H.room, c = cfgOf(r), teams = arr(r.teams), players = r.players || {}, cls = r.cls || null;
    const mem0 = [], keep = [];
    teams.forEach((t, i) => {
      let mem;
      const list = teamMembers(r, i, c.mode, c.repN, '번');   // 🔢 정한 순서 그대로
      if (c.mode === 'each') mem = list.filter(m => m.u && players[m.u]).map(m => ({ u: m.u, n: players[m.u].n }));
      else { if (!(r.seats || {})[i]) return; mem = list.map(m => ({ n: m.n })); }
      if (mem.length < 2) return;   // 한 명이면 그릴 사람과 맞힐 사람이 같아져서 뺀다
      keep.push(i); mem0.push(mem);
    });
    if (!keep.length) return toast(c.mode === 'each' ? '두 명 이상 들어온 모둠이 없어요' : '모둠 아이패드가 연결되지 않았어요');
    if (keep.length < teams.length && !(await ask(`두 명이 안 되는 모둠 ${teams.length - keep.length}개는 빼고 시작할까요?`))) return;
    const up = { mem0, hist: null, used: r.used || null, mklSent: null };
    if (keep.length < teams.length) {
      up.teams = keep.map(i => teams[i]);
      Object.entries(players).forEach(([u, p]) => { up['players/' + u + '/t'] = keep.indexOf(p.t); });
      if (cls) { const nc = {}; Object.entries(cls).forEach(([s, m]) => { const k = keep.indexOf(m.t); if (k >= 0) nc[s] = Object.assign({}, m, { t: k }); }); up.cls = nc; }
      const seats = {}; keep.forEach((i, k) => { if ((r.seats || {})[i]) seats[k] = r.seats[i]; }); up.seats = seats;
      up.ord = keepOrd(r, keep);
    }
    Object.assign(up, roundUp(1, mem0, c, r.used));
    await api.update(RP(), up);
  }
}
// 새 판 만들기: 모둠마다 다른 제시어 / 🟰 같은 제시어 모드면 한 낱말을 모든 모둠에(지난 판에 나온 것은 피함), 그리는 순서는 판마다 한 칸씩 돌려서 다른 친구가 제시어를 봄
function roundUp(rn, mem0, c, usedIn) {
  const pool = shuffle(poolOf(arr(c.topics), c.custom));
  let used = arr(usedIn), fresh = pool.filter(o => !used.includes(o.w));
  if (fresh.length < (c.same ? 1 : mem0.length)) { used = []; fresh = pool; }
  const at = H.api.now() + 4000;
  const T = mem0.map((mem, i) => {
    const m = arr(mem), sh = (rn - 1) % m.length, o = fresh[c.same ? 0 : i % fresh.length] || { w: '사과', x: [], k: null };
    return { mem: m.slice(sh).concat(m.slice(0, sh)), turn: 0, ta: at, w: o.w, wx: o.x && o.x.length ? o.x : null, wk: o.k || null, tp: o.tp || '', done: 0 };
  });
  return { status: 'play', rn, run: { at, T }, used: used.concat([...new Set(T.map(t => t.w))]).slice(-300) };
}

/* ================= ② 판 진행 ================= */
function playScreen() {
  screen('play');
  const api = H.api, c0 = cfgOf(H.room);
  const head = header('🎨 이어그리기', `${H.room.rn} / ${c0.rounds}판`, H.code);
  head.querySelector('.hd-right').prepend(
    h('button', { class: 'btn small', onclick: peekWin }, '👀 몰래 보기 (새 창)'),
    h('button', { class: 'btn small', onclick: async () => { if (await ask('이번 판을 지금 끝내고 그림을 공개할까요? (아직 못 맞힌 모둠은 틀린 것으로)')) finish(true); } }, '🏁 이번 판 끝내기'),
    h('button', { class: 'btn small ghost', onclick: async () => { if (await ask('대기실로 돌아갈까요? (이번 게임 기록은 지워져요)')) api.update(RP(), { status: 'lobby', run: null, hist: null, rn: null }); } }, '↺ 대기실'));
  const grid = h('div', { class: 'dr-grid' }), cd = h('div', { class: 'countdown' });
  const note = h('p', { class: 'dr-note' }, '🤫 TV에는 그림이 안 보여요. 다 끝나면 모둠마다 그림이 어떻게 바뀌었는지 함께 봐요!');
  app.append(head, note, grid, cd);
  const last = {}; let ended = false, lastCount = null;

  function draw() {
    const r = H.room; if (!r || !r.run) return;
    const c = cfgOf(r), T = teamsOf(r.run), n = arr(r.teams).length, now = api.now();
    const toGo = (r.run.at - now) / 1000;
    if (toGo > 0) { const k = Math.ceil(toGo); cd.textContent = k > 3 ? '준비' : k; cd.className = 'countdown on'; if (lastCount !== k) { lastCount = k; k <= 3 && sfx.count(); } }
    else if (toGo > -0.9) { cd.textContent = '그려요!'; cd.className = 'countdown on go'; if (lastCount !== 0) { lastCount = 0; sfx.go(); } }
    else cd.className = 'countdown';
    clear(grid);
    T.forEach((t, i) => {
      const mem = arr(t.mem), L = mem.length, guess = isGuessTurn(t), wait = now < t.ta;
      const sec = turnSec(t, c), left = Math.max(0, (t.ta + sec * 1000 - now) / 1000), pct = Math.max(0, Math.min(1, left / sec));
      const Lt = last[i] || (last[i] = { turn: t.turn, done: 0 });
      if (Lt.turn !== t.turn && !t.done) { Lt.turn = t.turn; sfx.whistle(); }
      if (t.done && !Lt.done) { Lt.done = 1; sfx.done(); }
      const cur = mem[Math.min(t.turn, L - 1)] || {};
      const state = t.done ? '🏁 맞히기 끝! 공개를 기다려요' : wait ? (t.turn ? '🔔 다음 친구에게 넘겨요!' : '곧 시작') :
        guess ? `🔍 ${cur.n} 맞히는 중${t.hint ? ' · 💡힌트' : ''} · 답 ${t.tr || 0}/${c.tries}개 냄` : `✏️ ${cur.n} 그리는 중 (${t.turn + 1}/${L - 1})`;
      grid.append(h('div', { class: 'dr-card' + (t.done ? ' fin' : '') + (wait && !t.done ? ' pass' : ''), style: { '--c': teamColor(i, n) } },
        h('div', { class: 'dc-top' }, h('b', {}, (arr(r.teams)[i] || {}).n || (i + 1) + '모둠'), h('span', { class: 'dc-tp' }, `${t.turn < L - 1 ? t.turn + 1 : L - 1} / ${L - 1}번째 그림`)),   // 주제는 TV 에 안 씀(맞히는 친구 힌트가 되니까)
        h('div', { class: 'dc-chain' }, mem.map((m, k) => h('span', { class: 'dc-p' + (k < t.turn || t.done ? ' done' : k === t.turn ? ' cur' : '') + (k === L - 1 ? ' last' : '') },
          h('i', {}, k === L - 1 ? '🔍' : k === 0 ? '🖍️' : '✏️'), h('span', {}, m.n)))),
        h('div', { class: 'dc-state' }, state),
        h('div', { class: 'dc-time' }, h('div', { class: 'dc-bar', style: { width: (t.done || wait ? 0 : pct * 100) + '%' } }), h('span', {}, t.done ? '' : wait ? '' : Math.ceil(left) + '초')),
        !t.done ? h('button', { class: 'sc-skip', title: '다음 사람으로', onclick: () => advance(i, true) }, '⏭') : null));
    });
  }
  function advance(i, force) {
    const c = cfgOf(H.room), now = api.now(), seen = teamsOf(H.room.run)[i]; if (!seen) return;
    api.tx(RP('run/T/' + i), cur => {
      if (!cur) return cur;
      if (cur.done || cur.ta !== seen.ta || cur.turn !== seen.turn) return;
      if (!force && now < cur.ta + turnSec(cur, c) * 1000) return;
      if (isGuessTurn(cur)) closeGuess(cur, now, true);   // 시간 끝 — 그때까지 낸 답 중 맞은 것이 있으면 정답
      else { cur.turn += 1; cur.ta = now + HD; }
      return cur;
    }).catch(() => { });
  }
  function tick() {
    const r = H.room; if (!r || r.status !== 'play' || !r.run) return;
    const c = cfgOf(r), now = api.now(), players = r.players || {};
    teamsOf(r.run).forEach((t, i) => {
      if (t.done || now < t.ta) return;
      if (now >= t.ta + turnSec(t, c) * 1000 + 400) return advance(i);
      if (c.mode === 'each') { const m = arr(t.mem)[t.turn]; const p = m && m.u ? players[m.u] : null; if (m && m.u && (!p || p.on === false) && now > t.ta + 4000) advance(i, true); }
    });
    if (!ended && teamsOf(r.run).length && teamsOf(r.run).every(t => t.done)) { ended = true; setTimeout(() => finish(false), 1500); }
  }
  async function finish(forced) {
    const r = H.room; if (!r || r.status !== 'play') return;
    const now = api.now(), T = teamsOf(r.run).map(t => (t.done ? t : closeGuess(JSON.parse(JSON.stringify(t)), now, true)));
    await api.update(RP(), { status: 'show', ['hist/r' + r.rn]: { T, at: now, forced: !!forced } });
  }
  // 👀 몰래 보기: 선생님 기기에서만 — 모둠마다 지금 그림(바로 보임) + 제시어(🤫 한 번 더 눌러야 보임, 2026-12-21). 닫으면 그림 듣기를 끈다
  // 👀 몰래 보기 = 새 창(draw/peek.html)에서 크게 — 선생님 화면에만 (2026-12-21). 창이 막히면 예전처럼 이 화면 위 창
  function peekWin() {
    const u = 'peek.html?r=' + H.code + (isDemo() ? '&demo=1&peek=1' : '');
    const w = window.open(u, 'dr-peek-' + H.code, 'popup=yes,width=1280,height=860');
    if (!w) { toast('새 창이 막혀 있어서 이 화면에서 열어요 — 브라우저에서 팝업을 허용하면 새 창으로 떠요', 3000); return peek(); }
    try { w.focus(); } catch (e) { }
  }
  function peek() {
    const r = H.room, T = teamsOf(r.run), n = arr(r.teams).length;
    const boards = T.map(() => makeBoard());
    const wordBtn = w => { const b = h('button', { class: 'pk-w', 'aria-label': '제시어 보기', onclick: () => { const on = b.classList.toggle('on'); b.textContent = on ? '🤫 ' + w : '🤫 제시어 보기'; } }, '🤫 제시어 보기'); return b; };
    const body = h('div', { class: 'peek' }, h('p', { class: 'hint' }, '⚠️ 교실 TV에 비치면 맞히는 친구가 볼 수 있어요!'),
      h('div', { class: 'peek-grid' }, T.map((t, i) => h('div', { class: 'pk', style: { '--c': teamColor(i, n) } },
        h('div', { class: 'pk-h' }, h('b', {}, (arr(r.teams)[i] || {}).n), wordBtn(t.w)), boards[i].el))));
    const off = api.on(SP(r.rn), all => { T.forEach((t, i) => boards[i].set(strokesOf((all || {})[i]))); });
    const close = modal('👀 몰래 보기', body, [{ label: '닫기', fn: () => { off && off(); boards.forEach(b => b.destroy()); } }]);
    return close;
  }
  H.draw = draw; draw();
  H.timers.push(setInterval(() => { draw(); tick(); if (isDemo()) DEMO.botTick(api, H.code, H.room); }, 250));
}

/* ================= ③ 🎬 그림 공개 쇼 ================= */
function showScreen() {
  screen('show');
  const api = H.api, r0 = H.room, rn = r0.rn, c = cfgOf(r0);
  const Hs = (r0.hist || {})['r' + rn] || { T: [] };
  const T = arr(Hs.T), n = arr(r0.teams).length;
  const head = header('🎬 그림 공개', `${rn} / ${c.rounds}판`, H.code);
  const tabs = h('div', { class: 'sh-tabs' }), stage = h('div', { class: 'sh-stage' });
  app.append(head, tabs, stage);
  let strokesAll = {}, idx = 0, stopRep = null, revealed = {};
  api.get(SP(rn)).then(v => { strokesAll = v || {}; open(0); }).catch(() => open(0));

  function drawTabs() {
    clear(tabs);
    T.forEach((t, i) => tabs.append(h('button', { class: 'sh-tab' + (i === idx ? ' on' : '') + (revealed[i] ? ' seen' : ''), style: { '--c': teamColor(i, n) }, onclick: () => open(i) },
      (arr(H.room.teams)[i] || {}).n, revealed[i] ? (okOf(arr((H.room.hist || {})['r' + rn]?.T)[i]) ? ' ✅' : ' ❌') : '')));
    tabs.append(h('button', { class: 'sh-tab score' + (idx === -1 ? ' on' : ''), onclick: board }, '📊 점수판'));
  }
  function open(i) {
    if (stopRep) stopRep();
    idx = i; drawTabs(); clear(stage);
    const t = T[i], mem = arr(t.mem), L = mem.length, team = (arr(H.room.teams)[i] || {}).n;
    const bd = makeBoard(), who = h('div', { class: 'sh-who' }), chain = h('div', { class: 'sh-chain' }), right = h('div', { class: 'sh-info' });
    mem.forEach((m, k) => chain.append(h('span', { class: 'sh-p', 'data-k': k }, h('i', {}, k === L - 1 ? '🔍' : k === 0 ? '🖍️' : '✏️'), m.n)));
    stage.append(h('div', { class: 'sh-left', style: { '--c': teamColor(i, n) } }, h('div', { class: 'sh-team' }, team), chain, h('div', { class: 'sh-board' }, bd.el, who),
      h('div', { class: 'row c' }, h('button', { class: 'btn small', onclick: () => open(i) }, '↺ 다시 보기'))), right);
    const list = strokesOf(strokesAll[i]);
    const total = list.reduce((a, s) => a + (s.p.split(' ').length >> 1), 0);
    right.append(h('div', { class: 'sh-wait' }, '🖍️ 그림이 그려지는 중…'));
    stopRep = replay(bd, list, {
      speed: Math.max(140, total / 9),   // 그림이 많아도 9초 안에
      onTurn: m => { who.textContent = m != null && mem[m] ? `${m + 1}번 ${mem[m].n}의 그림` : ''; chain.querySelectorAll('.sh-p').forEach(el => el.classList.toggle('on', +el.dataset.k === m)); sfx.climb(); },
      onDone: () => { who.textContent = list.length ? '완성!' : '(아무것도 안 그렸어요 😅)'; chain.querySelectorAll('.sh-p').forEach(el => el.classList.remove('on')); setTimeout(() => answer(), 700); },
    });
    function answer() {
      clear(right);
      // 🔍 낸 답을 모두 보여 주고(맞았는지는 아직), 🥁 제시어 공개 때 맞은 답에 ⭕ (2026-12-21)
      const g = t.g || {}, gl = guessesOf(t);
      const chips = gl.map((v, j) => h('span', { class: 'sh-gc' }, h('i', {}, j + 1), v));
      right.append(h('div', { class: 'sh-guess' }, h('small', {}, `🔍 ${mem[L - 1].n}의 답 ${gl.length}개`),
        gl.length ? h('div', { class: 'sh-gl' }, chips) : h('div', { class: 'sh-gv' }, g.to ? '⏰ 시간 초과' : '…'),
        t.hint ? h('div', { class: 'sh-hint' }, '💡 초성 힌트 썼어요') : null));
      const btn = h('button', { class: 'btn gold big', onclick: () => reveal() }, '🥁 제시어 공개!');
      right.append(btn);
      if (revealed[i]) reveal(true);
      function reveal(quiet) {
        btn.remove(); revealed[i] = 1; drawTabs();
        const cur = arr((H.room.hist || {})['r' + rn]?.T)[i] || t, ok = okOf(cur);
        gl.forEach((v, j) => chips[j].classList.add(judge(t, v) ? 'ok' : 'no'));
        const verdict = h('div', { class: 'sh-verdict ' + (ok ? 'ok' : 'no') }, ok ? '⭕ 정답!' : '❌ 아쉬워요');
        right.append(h('div', { class: 'sh-word' }, h('small', {}, `제시어 (${t.tp || ''})`), h('div', {}, t.w)), verdict,
          h('div', { class: 'row c' },
            h('button', { class: 'btn small', onclick: async () => { await api.set(RP('hist/r' + rn + '/T/' + i + '/okT'), !ok); open(i); } }, ok ? '❌ 틀린 걸로' : '✅ 정답으로 인정'),
            i < T.length - 1 ? h('button', { class: 'btn pri', onclick: () => open(i + 1) }, '다음 모둠 ▶') : h('button', { class: 'btn pri', onclick: board }, '📊 점수판 ▶')));
        if (!quiet) { (ok ? sfx.fanfare : sfx.no)(); if (ok) confetti(90); }
      }
    }
  }
  // 📊 이번 판 점수 + 합계
  function board() {
    if (stopRep) stopRep();
    idx = -1; drawTabs(); clear(stage);
    const r = H.room, rows = roundScores(arr((r.hist || {})['r' + rn]?.T), c), tot = totals(r), rk = ranked(tot), teams = arr(r.teams);
    stage.append(h('div', { class: 'panel sh-board-tbl' },
      h('table', { class: 'res' }, h('thead', {}, h('tr', {}, h('th', {}, '순위'), h('th', {}, '모둠'), h('th', {}, `${rn}판`), h('th', {}, '합계'))),
        h('tbody', {}, rk.map(x => { const rw = rows[x.t] || {}; return h('tr', { style: { '--c': teamColor(x.t, n) } },
          h('td', { class: 'rk' }, x.rank === 1 ? '🥇' : x.rank === 2 ? '🥈' : x.rank === 3 ? '🥉' : x.rank + '등'),
          h('td', {}, h('b', { class: 'tchip' }, (teams[x.t] || {}).n)),
          h('td', {}, rw.ok ? `⭕ ${c.pt}` + (rw.rank && rw.rank <= 3 && c.sb ? ` + 빠름 ${Math.round(c.sb * (rw.rank === 1 ? 1 : rw.rank === 2 ? 2 / 3 : 1 / 3))}` : '') + (rw.hint ? ` − 힌트 ${c.hp}` : '') + ' = ' : '❌ ', h('b', {}, rw.pts || 0)),
          h('td', { class: 'tot' }, x.v)); }))),
      h('div', { class: 'row c' },
        rn < c.rounds ? h('button', { class: 'btn pri big', onclick: async () => { const r2 = H.room; await api.update(RP(), roundUp(rn + 1, arr(r2.mem0), cfgOf(r2), r2.used)); } }, `▶ ${rn + 1}판 시작`) : null,
        h('button', { class: rn < c.rounds ? 'btn' : 'btn pri big', onclick: () => api.update(RP(), { status: 'end' }) }, '🏆 최종 결과'))));
    sfx.done();
  }
  H.draw = () => { drawTabs(); };
}

/* ================= ④ 최종 결과 ================= */
function endScreen() {
  screen('end');
  const api = H.api, r = H.room, c = cfgOf(r), teams = arr(r.teams), n = teams.length, tot = totals(r), rk = ranked(tot);
  const hist = Object.entries(r.hist || {}).filter(e => e[1]).map(([k, v]) => [String(k).replace(/^r/, ''), v]).sort((a, b) => a[0] - b[0]);   // 판 키는 'r1'·'r2'(숫자 키면 Firebase 가 배열로 바꿔서)
  sfx.fanfare(); confetti();
  const podium = h('div', { class: 'dr-podium' }, [1, 0, 2].map(k => rk[k] ? h('div', { class: 'pd pd' + (k + 1), style: { '--c': teamColor(rk[k].t, n) } },
    h('div', { class: 'pd-m' }, ['🥇', '🥈', '🥉'][rk[k].rank - 1] || rk[k].rank + '등'), h('b', {}, (teams[rk[k].t] || {}).n), h('span', {}, rk[k].v + '점'), h('div', { class: 'pd-s' })) : null));
  const tbl = h('table', { class: 'res' }, h('thead', {}, h('tr', {}, h('th', {}, '순위'), h('th', {}, '모둠'), hist.map(([k]) => h('th', {}, k + '판')), h('th', {}, '합계'))),
    h('tbody', {}, rk.map(x => h('tr', { style: { '--c': teamColor(x.t, n) } },
      h('td', { class: 'rk' }, x.rank === 1 ? '🥇' : x.rank === 2 ? '🥈' : x.rank === 3 ? '🥉' : x.rank + '등'), h('td', {}, h('b', { class: 'tchip' }, (teams[x.t] || {}).n)),
      hist.map(([, Hh]) => { const s = roundScores(Hh.T, c)[x.t] || {}; const tt = arr(Hh.T)[x.t] || {}; return h('td', { title: tt.w || '' }, (s.ok ? '⭕ ' : '❌ ') + (s.pts || 0)); }),
      h('td', { class: 'tot' }, x.v)))));
  const mklBtn = r.cls ? h('button', { class: 'btn gold', onclick: mklOpen }, r.mklSent ? '💰 MKL 보냄' : '💰 MKL 주기') : null;
  app.append(header('🏆 이어그리기 최종 결과', '', H.code), h('div', { class: 'result dr-end' }, podium, h('div', { class: 'panel' }, tbl,
    h('p', { class: 'hint' }, `맞히면 ${c.pt}점 · 빨리 맞힌 순서로 +${c.sb}/${Math.round(c.sb * 2 / 3)}/${Math.round(c.sb / 3)} · 초성 힌트 −${c.hp}`),
    h('div', { class: 'row c' }, mklBtn,
      h('button', { class: 'btn pri', onclick: () => api.update(RP(), { status: 'lobby', run: null, hist: null, rn: null, mklSent: null }) }, '🔁 같은 모둠으로 다시'),
      h('button', { class: 'btn', onclick: async () => { if (await ask('처음 화면으로 갈까요? (방이 닫혀요)')) { await api.remove(RP()); await api.remove('drawS/' + H.code).catch(() => { }); store('dr_host_room', null); } } }, '🏠 처음으로')))));
  H.draw = () => { if (mklBtn) mklBtn.textContent = H.room.mklSent ? '💰 MKL 보냄' : '💰 MKL 주기'; };

  function mklOpen() {
    const cls = r.cls || {}, byT = {}; rk.forEach(x => { byT[x.t] = x; });
    const players = r.players || {}, joined = new Set(Object.values(players).map(p => p.hs).filter(Boolean));
    const plan = Object.entries(cls).filter(([sid]) => c.mode === 'rep' || joined.has(sid)).map(([sid, m]) => {
      const x = byT[m.t]; if (!x) return null;
      const b = x.v > 0 ? MKL.rankBonus(x.rank, rk.length) : 0;
      return { sid, n: m.n, t: m.t, team: (teams[m.t] || {}).n, amt: MKL.MKL_RULE.join + b, why: '참가 1' + (b ? ` · ${x.rank}등 +${b}` : '') };
    }).filter(Boolean).sort((a, b) => b.amt - a.amt || a.t - b.t);
    if (!plan.length) return toast('체크보드 명단에서 이름을 고르고 들어온 학생이 없어요');
    const inputs = [], cells = [];
    const body = h('div', { class: 'mkl' }, h('p', { class: 'hint' }, `참가 ${MKL.MKL_RULE.join} · 1등 모둠 +${MKL.MKL_RULE.first} · 2등 +${MKL.MKL_RULE.second} · 3등 +${MKL.MKL_RULE.third}. 이어달리기와 같은 하루 상한을 함께 써요.` + (c.mode === 'rep' ? ' 모둠 아이패드 방식이라 모둠원 모두가 나와요 — 결석한 친구는 0으로.' : '')),
      h('div', { class: 'mkl-rows' }, plan.map(p => {
        const inp = h('input', { type: 'number', min: 0, max: 5, value: p.amt, class: 'num' }), res = h('span', { class: 'mres' });
        inputs.push(inp); cells.push(res);
        return h('div', { class: 'mrow', style: { '--c': teamColor(p.t, n) } }, h('span', { class: 'tchip' }, p.team), h('b', {}, p.n), h('small', {}, p.why),
          h('button', { class: 'link', onclick: () => { inp.value = 0; } }, '결석 0'), inp, res);
      })));
    modal('💰 MKL 주기', body, [{ label: '닫기' }, { label: '보내기', kind: 'pri', keep: true, fn: async () => {
      const ref = `draw:${H.code}:${r.at}`, why = `🎨 이어그리기 ${n}모둠`.slice(0, 40);
      for (let k = 0; k < plan.length; k++) {
        const amt = Math.max(0, Math.min(5, +inputs[k].value || 0)); if (!amt) { cells[k].textContent = '—'; continue; }
        cells[k].textContent = '…';
        const res = await MKL.give(plan[k].sid, amt, why, ref).catch(() => null);
        cells[k].textContent = !res ? '❌' : res.reason === 'ok' ? '✅ +' + res.got : res.reason === 'dup' ? '이미 받음' : res.reason === 'cap' ? (res.got ? '✅ +' + res.got + ' (상한)' : '오늘 상한') : res.reason === 'off' ? '꺼짐' : '❌';
      }
      api.update(RP(), { mklSent: true });
    } }]);
  }
}

/* ================= 작은 도구 ================= */
function stepper(label, val, min, max, onChange, step = 1) {
  const num = h('b', { class: 'st-v' }, val);
  const set = v => { val = Math.max(min, Math.min(max, v)); num.textContent = val; onChange(val); };
  return h('div', { class: 'stepper' }, h('span', {}, label), h('div', { class: 'st-c' }, h('button', { class: 'btn icon', onclick: () => set(val - step) }, '−'), num, h('button', { class: 'btn icon', onclick: () => set(val + step) }, '+')));
}
function seg(label, val, opts, onChange) {
  return h('div', { class: 'seg-row' }, h('span', { class: 'seg-l' }, label), h('div', { class: 'seg' }, opts.map(([v, t, tip]) => h('button', { class: 'seg-b' + (val === v ? ' on' : ''), title: tip, onclick: () => onChange(v) }, t, h('small', {}, tip)))));
}

boot();

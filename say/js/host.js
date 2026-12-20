// 🗣️ 이어말하기 — 진행(교사·TV) 화면
// 대기실(QR·모둠·놀이 고르기·문제/주제·규칙) → 판 진행(모둠 카드) → 🎬 공개(한 글자씩: 글자 카드가 한 장씩 뒤집힘 / 이어대기: 모둠마다 댄 낱말)
// → 📊 점수판 → 다음 판 … → 🏆 최종·💰 MKL
// 데이터: say/{방}
import { howtoOnce, howtoBtn } from '../../js/howto.js';
import { GAMES, hrefTo } from '../../js/series.js';
import { connect, findCode, configFromCode, saveCode, isDemo } from '../../js/fb.js';
import { $, h, clear, shuffle, range, store, teamColor, sfx, confetti, toast, ask, modal, unlockAudio } from '../../js/util.js';
import * as MKL from '../../js/mkl.js';
import { CHAIN, CHAIN_KEYS, QUIZ_CAT, sylPool, topicKeyOf } from './words.js';
import { DEFAULT_CFG, HD, arr, cfgOf, teamsOf, slotsOf, sylSec, wordOf, filled, sylOk, wordState, roundScores, totals, ranked, speedBonus } from './game.js';
import * as DEMO from './demo.js';

const app = $('#app');
const H = { api: null, code: '', room: null, unsub: null, view: '', timers: [], draw: null };
const RP = (p = '') => 'say/' + H.code + (p ? '/' + p : '');
const KIND = { syl: { ico: '🧩', name: '한 글자씩', tip: '모둠원이 한 글자씩 맡아 말없이 낱말 완성' }, chain: { ico: '🔤', name: '주제 이어대기', tip: '주제에 맞는 낱말을 차례로 하나씩' } };

function stopTimers() { H.timers.forEach(t => (t && t.off ? t.off() : clearInterval(t))); H.timers = []; }
function screen(name) { stopTimers(); H.view = name; H.draw = null; clear(app); document.body.dataset.view = name; window.scrollTo(0, 0); }

/* ================= 시작 ================= */
async function boot() {
  addEventListener('pointerdown', unlockAudio, { once: true });
  if (isDemo()) { H.api = await connect(); document.body.classList.add('demo'); return createRoom(); }
  if (!findCode()) return needCode();
  try { H.api = await connect(); } catch (e) { console.error(e); return needCode('Firebase 에 연결하지 못했어요. 연결 코드를 확인해 주세요.'); }
  const saved = JSON.parse(store('sy_host_room') || 'null');
  if (saved && saved.code) {
    const r = await H.api.get('say/' + saved.code).catch(() => null);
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
  for (let k = 0; k < 20; k++) { code = String(1000 + Math.floor(Math.random() * 9000)); if (isDemo() || !(await api.get('say/' + code).catch(() => null))) break; }
  const saved = JSON.parse(store('sy_cfg') || '{}');
  await api.set('say/' + code, { hostUid: api.uid, at: api.now(), status: 'lobby', cfg: Object.assign({}, DEFAULT_CFG, saved), teams: range(4).map(i => ({ n: (i + 1) + '모둠' })) });
  openRoom(code);
}
function openRoom(code) {
  H.code = code; if (!isDemo()) store('sy_host_room', JSON.stringify({ code }));
  if (H.unsub) H.unsub();
  let first = true;
  H.unsub = H.api.on('say/' + code, room => {
    H.room = room;
    if (!room) { store('sy_host_room', null); toast('방이 닫혔어요'); createRoom(); return; }
    const want = room.status || 'lobby';
    if (want !== H.view || first) { first = false; ({ lobby: lobbyScreen, play: playScreen, show: showScreen, end: endScreen })[want](); }
    else if (H.draw) H.draw();
  });
}
function header(title, sub, code) {
  return h('header', { class: 'hd' }, h('div', { class: 'hd-left' }, h('h1', {}, title), sub ? h('span', { class: 'hd-sub' }, sub) : null),
    h('div', { class: 'hd-right' }, code ? h('span', { class: 'code-pill' }, '방 ', h('b', {}, code)) : null));
}
const tName = (r, i) => (arr(r.teams)[i] || {}).n || (i + 1) + '모둠';

/* ================= ① 대기실 ================= */
function lobbyScreen() {
  screen('lobby');
  const api = H.api, code = H.code;
  const url = new URL('index.html?r=' + code + (api.fbParam ? '&fb=' + encodeURIComponent(api.fbParam) : ''), location.href).href;
  const qr = h('div', { class: 'qr' });
  try { new window.QRCode(qr, { text: url, width: 340, height: 340, correctLevel: window.QRCode.CorrectLevel.M }); } catch (e) { qr.textContent = '아래 주소로 접속'; }
  const teamsBox = h('div', { class: 'teams' }), rulesBox = h('div', { class: 'rules' }), srcBox = h('div', { class: 'dr-topics' }), kindBox = h('div', { class: 'sy-kinds' });
  const nTeam = h('span'); let manualN = arr(H.room.teams).length || 4;
  const back = isDemo() ? null : h('button', { class: 'link i-back', onclick: async () => {
    if (!(await ask('이 방을 닫고 놀이 고르기로 갈까요?'))) return;
    if (H.unsub) { H.unsub(); H.unsub = null; } await H.api.remove(RP()).catch(() => { }); store('sy_host_room', null); location.href = hrefTo(GAMES[0], 'host.html', 'say');
  } }, '← 다른 놀이 고르기');
  const how = howtoBtn('say', 't');
  howtoOnce('say', 't');
  app.append(...[header('🗣️ 이어말하기 · 대기실', '이어하기 시리즈', code), h('div', { class: 'i-toprow' }, back, how),
    h('div', { class: 'lobby' },
      h('section', { class: 'panel join' }, qr, h('div', { class: 'big-code' }, code), h('div', { class: 'url' }, url),
        h('p', { class: 'hint' }, '아이패드로 QR을 찍거나 주소로 들어와요.'), isDemo() ? h('div', { class: 'demo-note' }, '🤖 체험 모드 — 가상 학생이 함께해요.',
          h('button', { class: 'btn small', onclick: () => DEMO.addBots(api, code, H.room) }, '🤖 가상 학생 다시 넣기')) : null),
      h('section', { class: 'panel' },
        h('h3', {}, '🎮 놀이'), kindBox,
        h('h3', { class: 'mt' }, '👥 모둠 ', nTeam),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onclick: () => fromMkl('groups') }, '📋 체크보드 모둠 그대로'),
          h('button', { class: 'btn', onclick: () => fromMkl('random') }, '🎲 체크보드 명단 무작위'),
          h('span', { class: 'sep' }),
          h('button', { class: 'btn', onclick: () => manual(manualN - 1) }, '−'),
          h('button', { class: 'btn', onclick: () => manual(manualN) }, '✏️ 직접 모둠 정하기'),
          h('button', { class: 'btn', onclick: () => manual(manualN + 1) }, '+')),
        teamsBox,
        h('h3', { class: 'mt sy-srcT' }), srcBox),
      h('section', { class: 'panel' }, h('h3', {}, '⚙️ 규칙'), rulesBox,
        h('button', { class: 'btn pri big wide', onclick: start }, '🗣️ 시작!')))].filter(Boolean));

  async function manual(n) {
    n = Math.max(2, Math.min(8, n)); manualN = n;
    const r = H.room, old = arr(r.teams), teams = range(n).map(i => ({ n: (old[i] && !r.cls ? old[i].n : (i + 1) + '모둠') }));
    const up = { teams, cls: null };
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
    const up = { teams: g.teams.map(t => ({ n: t.n })), cls, seats: null };
    Object.entries(H.room.players || {}).forEach(([u, p]) => { up['players/' + u + '/t'] = p.hs && cls[p.hs] ? cls[p.hs].t : -1; if (p.hs && !cls[p.hs]) up['players/' + u + '/hs'] = null; });
    await api.update(RP(), up);
    manualN = g.teams.length;
    toast(`${g.teams.length}모둠 · ${Object.keys(cls).length}명을 불러왔어요`, 3500);
  }
  const set = (k, v) => { api.update(RP('cfg'), { [k]: v }); const p = JSON.parse(store('sy_cfg') || '{}'); p[k] = v; store('sy_cfg', JSON.stringify(p)); };
  function drawKind() {
    const c = cfgOf(H.room); clear(kindBox);
    Object.entries(KIND).forEach(([k, o]) => kindBox.append(h('button', { class: 'sy-kind' + (c.kind === k ? ' on' : ''), onclick: () => set('kind', k) },
      h('b', {}, o.ico + ' ' + o.name), h('span', {}, o.tip))));
  }
  // 문제(한 글자씩) / 주제(이어대기) 고르기
  function drawSrc() {
    const c = cfgOf(H.room), syl = c.kind === 'syl';
    app.querySelector('.sy-srcT').textContent = syl ? '❓ 문제' : '🏷️ 주제';
    const key = syl ? 'qsel' : 'ctop', cKey = syl ? 'qcustom' : 'ccustom', sel = arr(c[key]);
    const on = k => sel.includes(k);
    const flip = k => { let next = k === 'mix' ? ['mix'] : (on(k) ? sel.filter(x => x !== k) : sel.filter(x => x !== 'mix').concat([k])); if (!next.length) next = ['mix']; set(key, next); };
    const chips = syl
      ? Object.entries(QUIZ_CAT).map(([k, o]) => [k, o.ico + ' ' + o.name + ' 퀴즈']).concat([['open', '🎲 주제만 주고 아무 낱말']])
      : CHAIN_KEYS.map(k => [k, CHAIN[k].ico + ' ' + CHAIN[k].name]);
    const custom = String(c[cKey] || '').trim(), nCustom = custom ? custom.split(/\r?\n/).filter(s => s.trim()).length : 0;
    clear(srcBox);
    srcBox.append(
      h('div', { class: 'chips' + (custom ? ' dim' : '') },
        h('button', { class: 'chip' + (on('mix') ? ' on' : ''), onclick: () => flip('mix') }, '🎲 랜덤 (전부)'),
        chips.map(([k, t]) => h('button', { class: 'chip' + (on(k) ? ' on' : ''), onclick: () => flip(k) }, t))),
      h('details', { class: 'own', open: !!custom },
        h('summary', {}, (syl ? '✏️ 문제 직접 쓰기' : '✏️ 주제 직접 쓰기') + (nCustom ? ` — ${nCustom}개, 이것만 나와요` : '')),
        (() => {
          const ta = h('textarea', { class: 'inp', rows: 4, placeholder: syl ? '문제|정답|다른 정답 (한 줄에 하나)\n이탈리아의 전통 음식은?|스파게티\n우리 반 담임 선생님 성함은?|박광호' : '한 줄에 주제 하나\n과일 이름\nㄱ으로 시작하는 낱말\n빨간색인 것' });
          ta.value = c[cKey] || '';
          ta.addEventListener('change', () => set(cKey, ta.value.slice(0, 4000)));
          return ta;
        })(),
        h('p', { class: 'hint' }, syl ? '정답 글자 수만큼 모둠원이 한 글자씩 맡아요(2~8글자). 다른 정답은 쉼표로 — 글자 수가 같아야 해요.'
          : '목록에 있는 주제 이름(예: 과일)이면 낱말을 저절로 확인해요. 그 밖의 주제는 낱말마다 ❓ 로 들어오고 선생님이 ⭕/❌ 을 눌러요.')),
      h('p', { class: 'hint' }, syl ? `문제 후보 ${sylPool(arr(c.qsel), c.qcustom).length}개` : '판마다 다른 주제가 나와요 · 모든 모둠이 같은 주제'));
  }
  function drawRules() {
    const c = cfgOf(H.room); clear(rulesBox);
    const syl = c.kind === 'syl';
    rulesBox.append(...[
      seg('방식', c.mode, [['each', '📱 각자 아이패드', '내 칸·내 차례만 내 기기에서'], ['rep', '🙌 모둠 아이패드 1대', '차례마다 다음 친구에게 넘겨요']], v => set('mode', v)),
      stepper('몇 판', c.rounds, 1, 12, v => set('rounds', v)),
      syl ? stepper('생각하고 쓰는 시간(초)', c.ssec, 10, 90, v => set('ssec', v), 5) : stepper('한 사람 시간(초)', c.csec, 4, 30, v => set('csec', v)),
      syl ? null : stepper('한 판 최대(초)', c.lim, 30, 300, v => set('lim', v), 10),
      syl ? h('div', { class: 'score-rule' },
        stepper('맞히면', c.pt, 1, 50, v => set('pt', v)),
        stepper('가장 빨리 맞히면 +', c.sb, 0, 30, v => set('sb', v)),
        h('p', { class: 'hint' }, `빨리 완성한 순서로 1등 +${c.sb} · 2등 +${Math.round(c.sb * 2 / 3)} · 3등 +${Math.round(c.sb / 3)}`))
        : h('div', { class: 'score-rule' },
          stepper('낱말 하나에', c.wp, 1, 10, v => set('wp', v)),
          stepper('오래 버티면 +', c.cb, 0, 30, v => set('cb', v)),
          h('p', { class: 'hint' }, `끝까지 살아남은 모둠(또는 가장 늦게 끝난 모둠) +${c.cb} · 2등 +${Math.round(c.cb * 2 / 3)} · 3등 +${Math.round(c.cb / 3)} · 선생님이 ❌ 한 낱말은 −${c.wp}`)),
      c.mode === 'rep' && !H.room.cls ? stepper('사람 수(이름을 안 쓴 모둠)', c.repN, 2, 10, v => set('repN', v)) : null,
      h('p', { class: 'hint' }, syl ? '🧩 문제의 글자 수만큼 모둠원이 한 글자씩 맡아요. 친구가 무슨 글자를 썼는지는 안 보여요 — 말하지 말고 눈빛으로! 🤫'
        : `🔤 같은 주제로 모둠 안에서 차례대로 낱말 하나씩. ${c.csec}초 안에 못 대면 그 모둠은 끝! 이미 나온 낱말은 다시 못 써요.`)].filter(Boolean));
  }
  function drawTeams() {
    const r = H.room, c = cfgOf(r), teams = arr(r.teams), players = r.players || {}, cls = r.cls || null, n = teams.length;
    nTeam.textContent = `${n}모둠` + (cls ? ' · 체크보드 명단' : ''); clear(teamsBox);
    teams.forEach((t, i) => {
      const inTeam = Object.entries(players).filter(([, p]) => p.t === i).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
      const seat = (r.seats || {})[i];
      let mem;
      if (cls) mem = Object.entries(cls).filter(([, m]) => m.t === i).sort((a, b) => a[1].o - b[1].o).map(([sid, m]) => ({ n: m.n, on: c.mode === 'each' ? inTeam.some(([, p]) => p.hs === sid && p.on !== false) : !!seat }));
      else if (c.mode === 'rep') mem = (arr(seat && seat.names).length ? arr(seat.names) : range(c.repN).map(k => (k + 1) + '번')).map(nm => ({ n: nm, on: !!seat }));
      else mem = inTeam.map(([u, p]) => ({ n: p.n, on: p.on !== false, u }));
      teamsBox.append(h('div', { class: 'tcard', style: { '--c': teamColor(i, n) } },
        h('input', { class: 'tname', value: t.n, maxlength: 8, onchange: e => api.update(RP('teams/' + i), { n: e.target.value.trim().slice(0, 8) || (i + 1) + '모둠' }) }),
        c.mode === 'rep' ? h('div', { class: 'seat' + (seat ? ' on' : '') }, seat ? '📱 기기 연결됨' : '📱 기기 기다리는 중') : null,
        h('div', { class: 'mems' }, mem.length ? mem.map((m, k) => h('span', { class: 'mem' + (m.on ? ' on' : '') }, (cls || c.mode === 'rep' ? (k + 1) + '. ' : '') + m.n,
          m.u ? h('button', { class: 'x', title: '내보내기', onclick: async () => { if (await ask(`${m.n} 학생을 내보낼까요?`)) api.remove(RP('players/' + m.u)); } }, '✕') : null)) : h('span', { class: 'hint' }, '아직 없어요'))));
    });
    const loose = Object.entries(players).filter(([, p]) => p.t == null || p.t < 0 || p.t >= n);
    if (loose.length && c.mode === 'each') teamsBox.append(h('div', { class: 'hint' }, '모둠을 고르는 중: ' + loose.map(([, p]) => p.n).join(', ')));
  }
  H.draw = () => { drawKind(); drawRules(); drawTeams(); if (!(srcBox.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA')) drawSrc(); };   // 칩을 누른 뒤에도 다시 그림 — 직접 쓰는 중일 때만 건너뜀
  H.draw();
  if (isDemo() && !Object.keys(H.room.players || {}).length) DEMO.addBots(api, code, H.room);

  async function start() {
    const r = H.room, c = cfgOf(r), teams = arr(r.teams), players = r.players || {}, cls = r.cls || null;
    const mem0 = [], keep = [];
    teams.forEach((t, i) => {
      let mem = [];
      if (c.mode === 'each') {
        const ps = Object.entries(players).filter(([, p]) => p.t === i);
        if (cls) ps.sort((a, b) => ((cls[a[1].hs] || {}).o ?? 99) - ((cls[b[1].hs] || {}).o ?? 99) || (a[1].at || 0) - (b[1].at || 0));
        else ps.sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
        mem = ps.map(([u, p]) => ({ u, n: p.n }));
      } else {
        const seat = (r.seats || {})[i]; if (!seat) return;
        if (cls) mem = Object.values(cls).filter(m => m.t === i).sort((a, b) => a.o - b.o).map(m => ({ n: m.n }));
        else if (arr(seat.names).length) mem = arr(seat.names).map(nm => ({ n: nm }));
        else mem = range(c.repN).map(k => ({ n: (k + 1) + '번' }));
      }
      if (!mem.length) return;
      keep.push(i); mem0.push(mem);
    });
    if (!keep.length) return toast(c.mode === 'each' ? '들어온 학생이 있는 모둠이 없어요' : '모둠 아이패드가 연결되지 않았어요');
    if (c.kind === 'syl' && !sylPool(arr(c.qsel), c.qcustom).length) return toast('문제가 없어요. 직접 쓴 문제는 ‘문제|정답’ 모양으로 써요.');
    if (keep.length < teams.length && !(await ask(`아무도 없는 모둠 ${teams.length - keep.length}개는 빼고 시작할까요?`))) return;
    const up = { mem0, hist: null, used: r.used || null, mklSent: null };
    if (keep.length < teams.length) {
      up.teams = keep.map(i => teams[i]);
      Object.entries(players).forEach(([u, p]) => { up['players/' + u + '/t'] = keep.indexOf(p.t); });
      if (cls) { const nc = {}; Object.entries(cls).forEach(([s, m]) => { const k = keep.indexOf(m.t); if (k >= 0) nc[s] = Object.assign({}, m, { t: k }); }); up.cls = nc; }
      const seats = {}; keep.forEach((i, k) => { if ((r.seats || {})[i]) seats[k] = r.seats[i]; }); up.seats = seats;
    }
    Object.assign(up, roundUp(1, mem0, c, r.used));
    await api.update(RP(), up);
  }
}
// 새 판 만들기 — 모든 모둠이 같은 문제·주제. 앞 판에 나온 것은 피함. 모둠 안 순서는 판마다 한 칸씩 돌린다
function roundUp(rn, mem0, c, usedIn) {
  let used = arr(usedIn);
  const at = H.api.now() + 4000;
  const rot = m => { const a = arr(m), sh = (rn - 1) % Math.max(1, a.length); return a.slice(sh).concat(a.slice(0, sh)); };
  if (c.kind === 'chain') {
    const lines = String(c.ccustom || '').split(/\r?\n/).map(s => s.trim().slice(0, 30)).filter(Boolean);
    const all = lines.length ? lines.map(nm => { const k = topicKeyOf(nm); return { name: nm, k: k || null, ico: k ? CHAIN[k].ico : '🗣️' }; })
      : (arr(c.ctop).includes('mix') ? CHAIN_KEYS : arr(c.ctop)).map(k => ({ name: CHAIN[k].name, k, ico: CHAIN[k].ico }));
    let fresh = all.filter(o => !used.includes('c:' + o.name)); if (!fresh.length) { used = []; fresh = all; }
    const tp = shuffle(fresh)[0] || { name: '음식', k: 'food', ico: '🍔' };
    const T = mem0.map(mem => ({ mem: rot(mem), turn: 0, ta: at, out: 0 }));
    return { status: 'play', rn, run: { at, kind: 'chain', tp, end: at + c.lim * 1000, T }, used: used.concat(['c:' + tp.name]).slice(-300) };
  }
  const pool = sylPool(arr(c.qsel), c.qcustom), key = o => 'q:' + o.t + o.n;
  let fresh = pool.filter(o => !used.includes(key(o))); if (!fresh.length) { used = []; fresh = pool; }
  const q = shuffle(fresh)[0];
  const qq = { t: q.t, n: q.n }; if (q.a) { qq.a = q.a; if (arr(q.x).length) qq.x = arr(q.x); } if (q.tk) qq.tk = q.tk;
  const T = mem0.map(mem => { const m = rot(mem); return { mem: m, slots: slotsOf(m.length, q.n, 0), done: 0 }; });
  return { status: 'play', rn, run: { at, kind: 'syl', q: qq, end: at + sylSec(c, q.n) * 1000, T }, used: used.concat([key(q)]).slice(-300) };
}

/* ================= ② 판 진행 ================= */
function playScreen() {
  screen('play');
  const api = H.api, r0 = H.room, c0 = cfgOf(r0), kind = r0.run.kind;
  const head = header('🗣️ 이어말하기', `${r0.rn} / ${c0.rounds}판 · ${KIND[kind].ico} ${KIND[kind].name}`, H.code);
  head.querySelector('.hd-right').prepend(
    h('button', { class: 'btn small', onclick: async () => { if (await ask('이번 판을 지금 끝내고 공개할까요?')) finish(true); } }, '🏁 이번 판 끝내기'),
    h('button', { class: 'btn small ghost', onclick: async () => { if (await ask('대기실로 돌아갈까요? (이번 게임 기록은 지워져요)')) api.update(RP(), { status: 'lobby', run: null, hist: null, rn: null }); } }, '↺ 대기실'));
  const prompt = h('div', { class: 'sy-prompt' }), grid = h('div', { class: 'dr-grid sy-grid' }), cd = h('div', { class: 'countdown' });
  app.append(head, prompt, grid, cd);
  const run = r0.run;
  if (kind === 'syl') prompt.append(h('div', { class: 'sy-q' }, run.q.t), h('div', { class: 'sy-n' }, `${run.q.n}글자`, h('span', {}, ' · 한 사람이 한 글자씩 · 말하지 말고 눈빛으로! 🤫')),
    h('div', { class: 'sy-tbar' }, h('div', { class: 'sy-tfill' }), h('span', {})));
  else prompt.append(h('div', { class: 'sy-q' }, `${run.tp.ico} ${run.tp.name}`, h('small', {}, run.tp.k ? '' : ' (낱말마다 선생님이 ⭕/❌)')),
    h('div', { class: 'sy-n' }, `한 사람 ${c0.csec}초 · 이미 나온 낱말은 안 돼요`), h('div', { class: 'sy-tbar' }, h('div', { class: 'sy-tfill' }), h('span', {})));
  let ended = false, lastCount = null;
  const last = {};

  function draw() {
    const r = H.room; if (!r || !r.run) return;
    const c = cfgOf(r), T = teamsOf(r.run), n = arr(r.teams).length, now = api.now(), q = r.run.q;
    const toGo = (r.run.at - now) / 1000;
    if (toGo > 0) { const k = Math.ceil(toGo); cd.textContent = k > 3 ? '준비' : k; cd.className = 'countdown on'; if (lastCount !== k) { lastCount = k; k <= 3 && sfx.count(); } }
    else if (toGo > -0.9) { cd.textContent = '시작!'; cd.className = 'countdown on go'; if (lastCount !== 0) { lastCount = 0; sfx.go(); } }
    else cd.className = 'countdown';
    // 위 시간 막대: 한 글자씩 = 남은 시간 · 이어대기 = 한 판 최대 시간
    const total = (r.run.end - r.run.at) / 1000, left = Math.max(0, (r.run.end - Math.max(now, r.run.at)) / 1000);
    const tb = prompt.querySelector('.sy-tbar'); tb.firstChild.style.width = (left / total * 100) + '%'; tb.lastChild.textContent = Math.ceil(left) + '초'; tb.classList.toggle('hurry', left < 8);
    clear(grid);
    T.forEach((t, i) => {
      const mem = arr(t.mem), col = teamColor(i, n), Lt = last[i] || (last[i] = {});
      if (kind === 'syl') {
        const sl = arr(t.slots), cnt = sl.filter((_, j) => t.v && t.v[j]).length;
        if (Lt.cnt != null && cnt > Lt.cnt) sfx.climb();
        if (t.done && !Lt.done) sfx.done();
        Lt.cnt = cnt; Lt.done = !!t.done;
        const resting = mem.filter((_, k) => !sl.includes(k)).map(m => m.n);
        grid.append(h('div', { class: 'dr-card sy-card' + (t.done ? ' fin' : ''), style: { '--c': col } },
          h('div', { class: 'dc-top' }, h('b', {}, tName(r, i)), h('span', { class: 'dc-tp' }, t.done ? `🔒 완성! ${Math.max(0, Math.round((t.done - r.run.at) / 1000))}초` : `${cnt} / ${q.n}`)),
          h('div', { class: 'sy-slots' }, sl.map((k, j) => h('div', { class: 'sy-slot' + (t.v && t.v[j] ? ' in' : '') },
            h('div', { class: 'sy-box' }, t.v && t.v[j] ? '✔' : '?'), h('small', {}, (mem[k] || {}).n || '')))),
          resting.length ? h('div', { class: 'hint' }, '😴 이번엔 쉬어요: ' + resting.join(', ')) : null));
      } else {
        const ws = arr(t.ws), cur = mem[t.turn % Math.max(1, mem.length)] || {}, wait = now < t.ta;
        const sec = c.csec, l = Math.max(0, (t.ta + sec * 1000 - now) / 1000), pct = wait ? 1 : Math.max(0, Math.min(1, l / sec));
        if (Lt.n != null && ws.length > Lt.n) sfx.ok();
        if (t.out && !Lt.out) sfx.no();
        Lt.n = ws.length; Lt.out = !!t.out;
        grid.append(h('div', { class: 'dr-card sy-card' + (t.out ? ' out' : ''), style: { '--c': col } },
          h('div', { class: 'dc-top' }, h('b', {}, tName(r, i)), h('span', { class: 'sy-cnt' }, ws.length, h('small', {}, '개'))),
          t.out ? h('div', { class: 'dc-state' }, `⏰ ${cur.n} 시간 끝! 우리 모둠 끝`) : h('div', { class: 'dc-state' }, wait ? `🔔 다음: ${cur.n}` : `🗣️ ${cur.n} 차례`),
          t.out ? null : h('div', { class: 'dc-time' }, h('div', { class: 'dc-bar', style: { width: pct * 100 + '%' } }), h('span', {}, wait ? '' : Math.ceil(l) + '초')),
          h('div', { class: 'sy-words' }, ws.slice().reverse().map((w, rk) => { const idx = ws.length - 1 - rk; return wordChip(w, idx, t, 'run/T/' + i); })),
          !t.out ? h('button', { class: 'sc-skip', title: '다음 사람으로', onclick: () => skip(i) }, '⏭') : null));
      }
    });
  }
  // 이어대기 낱말 칩: 누르면 ⭕/❌ 판정을 바꿈(❓ → ❌ → ⭕ → ❌ …)
  function wordChip(w, idx, t, path) {
    const st = wordState(t, idx);
    return h('button', { class: 'sy-w ' + st, title: '눌러서 ⭕/❌', onclick: () => api.set(RP(path + '/x/' + idx), st === 'no' ? 1 : 0) }, w.v, h('i', {}, st === 'ok' ? '' : st === 'q' ? '❓' : '❌'));
  }
  function skip(i) {
    const now = api.now(), seen = teamsOf(H.room.run)[i]; if (!seen) return;
    api.tx(RP('run/T/' + i), cur => { if (!cur || cur.out || cur.turn !== seen.turn) return; cur.turn += 1; cur.ta = now + HD; return cur; }).catch(() => { });
  }
  function tick() {
    const r = H.room; if (!r || r.status !== 'play' || !r.run) return;
    const c = cfgOf(r), now = api.now(), T = teamsOf(r.run), players = r.players || {};
    if (kind === 'syl') {
      if (!ended && (now >= r.run.end + 600 || (T.length && T.every(t => t.done)))) { ended = true; setTimeout(() => finish(false), now >= r.run.end ? 200 : 1500); }
      return;
    }
    T.forEach((t, i) => {
      if (t.out || now < t.ta) return;
      if (now >= t.ta + c.csec * 1000 + 600) return api.tx(RP('run/T/' + i), cur => { if (!cur || cur.out || cur.turn !== t.turn || cur.ta !== t.ta) return; cur.out = now; return cur; }).catch(() => { });
      // 각자 아이패드: 지금 차례 친구 기기가 꺼져 있으면 다음 친구로(탈락 아님)
      if (c.mode === 'each') { const m = arr(t.mem)[t.turn % arr(t.mem).length]; const p = m && m.u ? players[m.u] : null; if (m && m.u && (!p || p.on === false) && now > t.ta + 3000) skip(i); }
    });
    if (!ended && T.length && (T.every(t => t.out) || now >= r.run.end)) { ended = true; setTimeout(() => finish(false), 1500); }
  }
  async function finish(forced) {
    const r = H.room; if (!r || r.status !== 'play') return;
    const now = api.now(), run = r.run;
    const T = teamsOf(run).map(t => (run.kind === 'syl' ? t : (t.out ? t : Object.assign({}, t, { out: 0, alive: 1 }))));
    const Hs = { kind: run.kind, T, at: now, forced: !!forced, s: run.at };
    if (run.q) Hs.q = run.q; if (run.tp) Hs.tp = run.tp;
    await api.update(RP(), { status: 'show', ['hist/r' + r.rn]: Hs });
  }
  H.draw = draw; draw();
  H.timers.push(setInterval(() => { draw(); tick(); if (isDemo()) DEMO.botTick(api, H.code, H.room); }, 250));
}

/* ================= ③ 🎬 공개 ================= */
function showScreen() {
  screen('show');
  const api = H.api, r0 = H.room, rn = r0.rn, c = cfgOf(r0);
  const Hs0 = (r0.hist || {})['r' + rn] || { T: [] }, kind = Hs0.kind;
  const T = arr(Hs0.T), n = arr(r0.teams).length;
  const head = header(kind === 'syl' ? '🎬 한 글자씩 공개' : '🎬 낱말 공개', `${rn} / ${c.rounds}판`, H.code);
  const tabs = h('div', { class: 'sh-tabs' }), stage = h('div', { class: 'sy-stage' });
  app.append(head, tabs, stage);
  const cur = () => ((H.room.hist || {})['r' + rn]) || Hs0;
  let idx = 0, timers = [], revealed = {};
  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.push(t); };
  const stopAll = () => { timers.forEach(clearTimeout); timers = []; };
  H.timers.push({ off: stopAll });

  function drawTabs() {
    clear(tabs);
    if (kind === 'syl') T.forEach((t, i) => tabs.append(h('button', { class: 'sh-tab' + (i === idx ? ' on' : '') + (revealed[i] ? ' seen' : ''), style: { '--c': teamColor(i, n) }, onclick: () => openSyl(i) },
      tName(H.room, i), revealed[i] ? (sylOk(arr(cur().T)[i], Hs0.q) ? ' ✅' : ' ❌') : '')));
    else tabs.append(h('button', { class: 'sh-tab' + (idx === 0 ? ' on' : ''), onclick: openChain }, '🔤 모둠별 낱말'));
    tabs.append(h('button', { class: 'sh-tab score' + (idx === -1 ? ' on' : ''), onclick: board }, '📊 점수판'));
  }
  // 🧩 한 모둠씩: 글자 카드가 한 장씩 뒤집힘 → 낱말 → 판정 → (정해진 정답이면) 정답 공개
  function openSyl(i, quiet) {
    stopAll(); idx = i; drawTabs(); clear(stage);
    const t = T[i], q = Hs0.q, mem = arr(t.mem), sl = arr(t.slots);
    const cards = sl.map((k, j) => h('div', { class: 'sy-flip' }, h('small', {}, (mem[k] || {}).n || ''), h('div', { class: 'sy-fc' }, h('div', { class: 'f back' }, j + 1), h('div', { class: 'f front' }, (t.v && t.v[j]) || '□'))));
    const info = h('div', { class: 'sy-res' });
    stage.append(h('div', { class: 'sy-team', style: { '--c': teamColor(i, n) } }, tName(H.room, i)),
      h('div', { class: 'sy-q small' }, q.t, h('span', {}, ` (${q.n}글자)`)),
      h('div', { class: 'sy-cards' }, cards), info);
    const step = quiet || revealed[i] ? 0 : 900;
    cards.forEach((cEl, j) => later(() => { cEl.classList.add('on'); if (step) sfx.climb(); }, step * (j + 1)));
    later(() => {
      revealed[i] = 1; drawTabs();
      const now = arr(cur().T)[i] || t, ok = sylOk(now, q), word = wordOf(t, q.n);
      clear(info);
      info.append(...[h('div', { class: 'sh-verdict ' + (ok ? 'ok' : 'no') }, ok ? '⭕ 정답!' : '❌ 아쉬워요'),
        !ok && q.a ? h('div', { class: 'sh-word' }, h('small', {}, '정답'), h('div', {}, q.a)) : null,
        !q.a ? h('p', { class: 'hint' }, ok ? `“${word}” — ${(CHAIN[q.tk] || {}).name || ''} 목록에 있어요` : `“${word}” 는 목록에 없어요. 맞는 낱말이면 ✅ 를 눌러요`) : null,
        h('div', { class: 'row c' },
          h('button', { class: 'btn small', onclick: async () => { await api.set(RP('hist/r' + rn + '/T/' + i + '/okT'), !ok); openSyl(i, true); } }, ok ? '❌ 틀린 걸로' : '✅ 정답으로 인정'),
          i < T.length - 1 ? h('button', { class: 'btn pri', onclick: () => openSyl(i + 1) }, '다음 모둠 ▶') : h('button', { class: 'btn pri', onclick: board }, '📊 점수판 ▶'))].filter(Boolean));
      if (step) { (ok ? sfx.fanfare : sfx.no)(); if (ok) confetti(90); }
    }, step * (sl.length + 1) + (step ? 400 : 0));
  }
  // 🔤 모둠별 낱말: 낱말을 눌러 ⭕/❌ — 점수는 바로 바뀜
  function openChain() {
    stopAll(); idx = 0; drawTabs(); clear(stage);
    const tp = Hs0.tp || {}, rows = roundScores(cur(), c);
    const rankWord = x => (x.alive ? '🏁 끝까지 버팀!' : x.rank === 1 ? '🥇 가장 오래 버팀' : x.rank ? `${x.rank}번째로 오래 버팀` : '');
    stage.append(h('div', { class: 'sy-q small' }, `${tp.ico || '🗣️'} ${tp.name || ''}`, h('span', {}, ' — 낱말을 누르면 ⭕/❌ 이 바뀌어요')),
      h('div', { class: 'sy-cols' }, arr(cur().T).map((t, i) => {
        const ws = arr(t.ws), x = rows[i] || {};
        return h('div', { class: 'sy-col', style: { '--c': teamColor(i, n) } },
          h('div', { class: 'sy-colh' }, h('b', {}, tName(H.room, i)), h('span', { class: 'sy-cnt' }, x.n || 0, h('small', {}, '개'))),
          h('div', { class: 'hint' }, rankWord(x)),
          h('div', { class: 'sy-words' }, ws.length ? ws.map((w, k) => { const st = wordState(t, k); return h('button', { class: 'sy-w ' + st, onclick: async () => { await api.set(RP(`hist/r${rn}/T/${i}/x/${k}`), st === 'no' ? 1 : 0); } }, w.v, h('i', {}, st === 'ok' ? '' : st === 'q' ? '❓' : '❌')); }) : h('span', { class: 'hint' }, '(하나도 못 댔어요 😅)')));
      })),
      h('div', { class: 'row c' }, h('button', { class: 'btn pri big', onclick: board }, '📊 점수판 ▶')));
    sfx.done();
  }
  // 📊 이번 판 점수 + 합계
  function board() {
    stopAll(); idx = -1; drawTabs(); clear(stage);
    const r = H.room, rows = roundScores(cur(), c), tot = totals(r), rk = ranked(tot), teams = arr(r.teams);
    const detail = rw => kind === 'syl'
      ? (rw.ok ? `⭕ ${c.pt}` + (rw.rank && rw.rank <= 3 && c.sb ? ` + 빠름 ${speedBonus(rw.rank, c.sb)}` : '') + ' = ' : '❌ ')
      : `${rw.n || 0}개 × ${c.wp}` + (rw.rank && rw.rank <= 3 && c.cb ? ` + 버티기 ${speedBonus(rw.rank, c.cb)}` : '') + ' = ';
    stage.append(h('div', { class: 'panel sh-board-tbl' },
      h('table', { class: 'res' }, h('thead', {}, h('tr', {}, h('th', {}, '순위'), h('th', {}, '모둠'), h('th', {}, `${rn}판`), h('th', {}, '합계'))),
        h('tbody', {}, rk.map(x => { const rw = rows[x.t] || {}; return h('tr', { style: { '--c': teamColor(x.t, n) } },
          h('td', { class: 'rk' }, x.rank === 1 ? '🥇' : x.rank === 2 ? '🥈' : x.rank === 3 ? '🥉' : x.rank + '등'),
          h('td', {}, h('b', { class: 'tchip' }, (teams[x.t] || {}).n)),
          h('td', {}, detail(rw), h('b', {}, rw.pts || 0)),
          h('td', { class: 'tot' }, x.v)); }))),
      h('div', { class: 'row c' },
        rn < c.rounds ? h('button', { class: 'btn pri big', onclick: async () => { const r2 = H.room; await api.update(RP(), roundUp(rn + 1, arr(r2.mem0), cfgOf(r2), r2.used)); } }, `▶ ${rn + 1}판 시작`) : null,
        h('button', { class: rn < c.rounds ? 'btn' : 'btn pri big', onclick: () => api.update(RP(), { status: 'end' }) }, '🏆 최종 결과'))));
    sfx.done();
  }
  // 판정을 고치면 지금 보고 있는 화면만 다시
  H.draw = () => { if (idx === -1) board(); else if (kind === 'chain') openChain(); else drawTabs(); };
  if (kind === 'syl') openSyl(0); else openChain();
}

/* ================= ④ 최종 결과 ================= */
function endScreen() {
  screen('end');
  const api = H.api, r = H.room, c = cfgOf(r), teams = arr(r.teams), n = teams.length, tot = totals(r), rk = ranked(tot);
  const hist = Object.entries(r.hist || {}).filter(e => e[1]).map(([k, v]) => [String(k).replace(/^r/, ''), v]).sort((a, b) => a[0] - b[0]);   // 판 키는 'r1'·'r2'
  sfx.fanfare(); confetti();
  const podium = h('div', { class: 'dr-podium' }, [1, 0, 2].map(k => rk[k] ? h('div', { class: 'pd pd' + (k + 1), style: { '--c': teamColor(rk[k].t, n) } },
    h('div', { class: 'pd-m' }, ['🥇', '🥈', '🥉'][rk[k].rank - 1] || rk[k].rank + '등'), h('b', {}, (teams[rk[k].t] || {}).n), h('span', {}, rk[k].v + '점'), h('div', { class: 'pd-s' })) : null));
  const tbl = h('table', { class: 'res' }, h('thead', {}, h('tr', {}, h('th', {}, '순위'), h('th', {}, '모둠'), hist.map(([k, Hs]) => h('th', { title: Hs.q ? Hs.q.t : (Hs.tp || {}).name }, k + '판')), h('th', {}, '합계'))),
    h('tbody', {}, rk.map(x => h('tr', { style: { '--c': teamColor(x.t, n) } },
      h('td', { class: 'rk' }, x.rank === 1 ? '🥇' : x.rank === 2 ? '🥈' : x.rank === 3 ? '🥉' : x.rank + '등'), h('td', {}, h('b', { class: 'tchip' }, (teams[x.t] || {}).n)),
      hist.map(([, Hs]) => { const s = roundScores(Hs, c)[x.t] || {}; return h('td', {}, (Hs.kind === 'syl' ? (s.ok ? '⭕ ' : '❌ ') : `${s.n || 0}개 `) + (s.pts || 0)); }),
      h('td', { class: 'tot' }, x.v)))));
  const mklBtn = r.cls ? h('button', { class: 'btn gold', onclick: mklOpen }, r.mklSent ? '💰 MKL 보냄' : '💰 MKL 주기') : null;
  app.append(header('🏆 이어말하기 최종 결과', '', H.code), h('div', { class: 'result dr-end' }, podium, h('div', { class: 'panel' }, tbl,
    h('div', { class: 'row c' }, mklBtn,
      h('button', { class: 'btn pri', onclick: () => api.update(RP(), { status: 'lobby', run: null, hist: null, rn: null, mklSent: null }) }, '🔁 같은 모둠으로 다시'),
      h('button', { class: 'btn', onclick: async () => { if (await ask('처음 화면으로 갈까요? (방이 닫혀요)')) { if (H.unsub) { H.unsub(); H.unsub = null; } await api.remove(RP()); store('sy_host_room', null); location.href = hrefTo(GAMES[0], 'host.html', 'say'); } } }, '🏠 처음으로')))));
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
      const ref = `say:${H.code}:${r.at}`, why = `🗣️ 이어말하기 ${n}모둠`.slice(0, 40);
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

// 🪜 이어달리기 — 진행(교사·TV) 화면
// 흐름: ① 문제 범위 고르기 → ② 방 열기(대기실: QR·모둠·규칙) → ③ 경기(3D 사다리 현황) → ④ 결과(시상대·점수표·💰 MKL)
import { GAMES, gameCard, hrefTo } from './series.js';
import { connect, findCode, configFromCode, saveCode, isDemo } from './fb.js';
import * as DEMO from './demo.js';
import { $, h, clear, esc, shuffle, range, store, teamColor, sfx, confetti, toast, ask, modal, mmss, unlockAudio } from './util.js';
import { SUBJECTS, listUnits, build, gbInfo, gbReset, mySets, saveMySets, parseLines, toLines } from './bank.js';
import { howtoOnce, howtoBtn } from './howto.js';
import { DEFAULT_CFG, results, stats, teamsOf, finishOrder, teamFinished, feverAll, feverOn, feverLive, cutRun, selfPts, stepWord, rungPts, livePts, runSec, helpUsed } from './score.js';
import * as MKL from './mkl.js';
import { teamMembers, leaderKey, hostMems, keepOrd } from './order.js';

const app = $('#app');
const HD = 1800;                // 바통 터치 시간(ms) — 다음 주자가 기기를 받거나 준비하는 사이
const H = { api: null, code: '', room: null, unsub: null, view: '', sel: [], selName: {}, nq: 20, qs: null, subj: 'math', grade: 5, timers: [] };
const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
const cfgOf = room => Object.assign({}, DEFAULT_CFG, (room && room.cfg) || {});
const roomPath = (p = '') => 'rooms/' + H.code + (p ? '/' + p : '');
const S3 = () => (window.Stage3D && window.Stage3D.on ? window.Stage3D : null);

function stopTimers() { H.timers.forEach(t => (t && t.off ? t.off() : clearInterval(t))); H.timers = []; }
function screen(name) { stopTimers(); H.view = name; clear(app); document.body.dataset.view = name; window.scrollTo(0, 0); }

/* ================= 시작 ================= */
async function boot() {
  addEventListener('pointerdown', unlockAudio, { once: true });
  addEventListener('stage3d', () => { if (H.view === 'play' || H.view === 'result' || H.view === 'lobby') redraw(); else S3() && S3().idle(); });
  if (isDemo()) { H.api = await connect(); H.subj = 'voca'; document.body.classList.add('demo'); return pickScreen(); }
  if (!findCode()) return needCode();
  try { H.api = await connect(); } catch (e) { console.error(e); return needCode('Firebase 에 연결하지 못했어요. 연결 코드를 확인해 주세요.'); }
  const saved = JSON.parse(store('rl_host_room') || 'null');
  if (saved && saved.code) {
    const r = await H.api.get('rooms/' + saved.code).catch(() => null);
    if (r && r.hostUid === H.api.uid && r.status !== 'end') { if (await ask(`진행 중이던 방 ${saved.code}이 있어요. 이어서 할까요?`, '이어서', '새로 만들기')) return openRoom(saved.code); }
  }
  if (new URLSearchParams(location.search).get('g') === 'relay') return pickScreen();
  gameScreen();
}

/* ================= ⓪ 놀이 고르기 (이어하기 시리즈) =================
   카드를 누르면 그 놀이의 선생님 화면으로. 카드 아래 = 그 놀이의 선생님 메뉴 */
function gameScreen() {
  screen('games'); S3() && S3().idle();
  const tools = g => h('div', { class: 'gm-tools' },
    h('button', { class: 'btn pri small', onclick: () => open(g) }, '🖥️ 게임 열기'),
    h('a', { class: 'btn small', href: hrefTo(GAMES[0], 'solo.html?g=' + g.k) }, '🎮 봇이랑 혼자 하기'),
    h('a', { class: 'btn small', href: hrefTo(g, 'host.html?demo=1') }, '🤖 봇끼리 구경'),
    h('a', { class: 'btn small', href: hrefTo(g, 'index.html?g=' + g.k + '&t=1'), target: '_blank', rel: 'noopener' }, '📱 학생 화면 보기'),
    howtoBtn(g.k, 't', 'btn small ghost'));
  const open = g => { if (g.k === 'relay') pickScreen(); else location.href = hrefTo(g, 'host.html'); };
  app.append(header('🔗 이어하기 놀이', '선생님 화면 — 오늘 할 놀이를 골라요'),
    h('div', { class: 'center-box gm-host' },
      h('div', { class: 'gm-list' }, GAMES.map(g => gameCard(g, { onclick: () => open(g), extra: tools(g) }))),
      h('p', { class: 'hint' }, '학생은 같은 주소(QR)로 들어와 놀이를 고른 뒤 방 번호를 넣어요. 방 번호를 잘못된 놀이에 넣어도 맞는 놀이로 옮겨 줘요.'),
      /* 🔧 연결은 세 놀이가 같은 Firebase·같은 연결 코드라 한 번만 안내 (2026-12-20) */
      h('div', { class: 'gm-common' }, h('span', {}, '🔧 세 놀이는 ', h('b', {}, '같은 연결 코드 하나'), '를 함께 써요. 다른 반·다른 선생님은 한 번만 연결하면 세 놀이 모두 돼요.'),
        h('a', { class: 'btn small', href: hrefTo(GAMES[0], 'setup.html') }, '🔧 연결 안내 (공통)'))));
}
function needCode(msg) {
  screen('code');
  const inp = h('input', { class: 'inp', placeholder: 'apiKey.projectId.region' });
  app.append(h('div', { class: 'center-box' }, h('div', { class: 'panel narrow' },
    h('h2', {}, '🔌 Firebase 연결 코드가 필요해요'),
    msg ? h('p', { class: 'warn' }, msg) : null,
    h('p', { class: 'hint' }, '처음이면 ', h('a', { href: 'setup.html' }, '연결 안내 보기'), '를 따라 Firebase 를 만들고, 마지막에 나오는 연결 코드를 붙여 넣어요.'),
    inp, h('button', { class: 'btn pri wide', onclick: () => { const c = inp.value.trim(); if (!configFromCode(c)) return toast('코드 모양이 달라요 (점 두 개로 나뉜 세 덩어리)'); saveCode(c); location.reload(); } }, '연결하기'),
    h('button', { class: 'btn wide', onclick: () => { location.href = 'host.html?demo=1'; } }, '🤖 연결 없이 체험해 보기 (가상 학생)'))));
}

/* ================= ① 문제 범위 고르기 ================= */
async function pickScreen() {
  screen('pick'); S3() && S3().idle();
  const body = h('div', { class: 'pick' });
  app.append(header('🪜 이어달리기', '문제 범위 고르기'), body);
  if (!isDemo()) body.before(h('div', { class: 'i-toprow pk-back' }, h('button', { class: 'link i-back', onclick: () => gameScreen() }, '← 다른 놀이 고르기'), howtoBtn('relay', 't')));
  else body.before(h('div', { class: 'i-toprow pk-back' }, howtoBtn('relay', 't')));
  howtoOnce('relay', 't');
  const tabs = h('div', { class: 'tabs' }), grades = h('div', { class: 'chips' }), units = h('div', { class: 'units' });
  const basket = h('div', { class: 'basket' }), preview = h('div', { class: 'preview' });
  const nq = stepper('모둠별 문제 수', H.nq, 5, 60, v => { H.nq = v; H.qs = null; drawBasket(); }, 5);
  body.append(
    h('section', { class: 'panel' }, tabs, grades, units),
    h('section', { class: 'panel side' }, h('h3', {}, '🎯 고른 범위'), basket, nq,
      h('p', { class: 'hint' }, '모든 모둠이 같은 문제를 순서만 다르게 받아요. 여러 단원·과목을 섞을 수 있어요.'),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: makePreview }, '👀 문제 미리 만들기'), h('button', { class: 'btn pri', onclick: next }, '다음 ▶ 방 열기')),
      preview));

  function drawTabs() {
    clear(tabs);
    SUBJECTS.forEach(s => tabs.append(h('button', { class: 'tab' + (H.subj === s.id ? ' on' : ''), onclick: () => { H.subj = s.id; if (s.grades.length && !s.grades.includes(H.grade)) H.grade = s.grades[0]; drawTabs(); drawGrades(); drawUnits(); } }, s.icon + ' ' + s.name)));
  }
  function drawGrades() {
    clear(grades); const s = SUBJECTS.find(x => x.id === H.subj);
    if (s.id === 'gb') {
      // 🔔 골든벨 문제은행 함께 쓰기 — 불러온 문제 수·선생님 문제 연결 상태
      const info = h('span', { class: 'hint' }, s.note);
      grades.append(h('button', { class: 'btn small', onclick: () => { gbReset(); drawUnits(); } }, '🔄 다시 불러오기'), info);
      H.gbInfo = () => {
        const f = gbInfo.fb === 'ok' ? `골든벨에서 올린 문제 ${gbInfo.custom}개` : gbInfo.fb === 'off' ? '골든벨에서 올린 문제는 아직 없어요(또는 골든벨 [📚 문제은행] → ‘혼자 연습에 내 문제도 열기’가 꺼짐)' : gbInfo.fb === 'fail' ? '골든벨에 연결하지 못해 기본 문제만 보여요' : '';
        info.textContent = `기본 문제 ${gbInfo.base}개` + (f ? ' · ' + f : '');
      };
      return;
    }
    if (s.id === 'quiz') { grades.append(h('span', { class: 'hint' }, s.note)); return; }
    if (!s.grades.length) { grades.append(h('button', { class: 'btn small', onclick: setsEditor }, '✏️ 내 문제 세트 만들기·고치기')); return; }
    s.grades.forEach(g => grades.append(h('button', { class: 'chip' + (H.grade === g ? ' on' : ''), onclick: () => { H.grade = g; drawGrades(); drawUnits(); } }, g + '학년')));
    grades.append(h('span', { class: 'hint' }, s.note));
  }
  async function drawUnits() {
    clear(units); units.append(h('div', { class: 'hint' }, '불러오는 중…'));
    let list = [];
    try { list = await listUnits(H.subj, H.grade); } catch (e) { clear(units); units.append(h('p', { class: 'warn' }, H.subj === 'math' ? '원리 원정대 엔진(wonri-engine)을 못 불러왔어요. 같은 GitHub 계정의 wonri-engine Pages 가 켜져 있는지 확인해 주세요.' : '문제를 못 불러왔어요.')); return; }
    clear(units);
    if (H.subj === 'gb' && H.gbInfo) H.gbInfo();
    if (!list.length) { units.append(h('p', { class: 'hint' }, H.subj === 'my' ? '아직 만든 세트가 없어요. 위 단추로 만들어 보세요.' : '이 학년 문제는 아직 없어요.')); return; }
    const terms = [...new Set(list.map(u => u.term))];
    for (const term of terms) {
      const box = h('div', { class: 'term' }, h('h4', {}, typeof term === 'string' ? term : term ? term + '학기' : '내 세트',
        h('button', { class: 'link', onclick: () => { list.filter(u => u.term === term).forEach(u => addSel(u.id, label(u))); drawUnits(); drawBasket(); } }, '모두 고르기')));
      list.filter(u => u.term === term).forEach(u => {
        const on = H.sel.includes(u.id);
        const row = h('div', { class: 'unit' + (on ? ' on' : '') },
          h('button', { class: 'unit-btn', onclick: () => { toggleSel(u.id, label(u)); drawUnits(); drawBasket(); } },
            h('span', { class: 'ck' }, on ? '✔' : ''), h('span', { class: 'un' }, u.name), h('span', { class: 'cnt' }, u.n ? u.n + '문제' : '♾️ 새로 생성')));
        if (u.parts && u.parts.length) row.append(h('div', { class: 'parts' }, u.parts.map(p => {
          const pon = H.sel.includes(p.id);
          return h('button', { class: 'chip sm' + (pon ? ' on' : ''), onclick: () => { H.sel = H.sel.filter(x => x !== u.id); toggleSel(p.id, `🔔 ${u.pl} ${p.name}`); drawUnits(); drawBasket(); } }, p.name + ' ' + p.n);
        })));
        box.append(row);
      });
      units.append(box);
    }
  }
  const label = u => { const s = SUBJECTS.find(x => x.id === H.subj); if (u.pl) return `${s.icon} ${u.pl}`; return `${s.icon} ${s.grades.length ? H.grade + '학년 ' + (u.term ? u.term + '학기 ' : '') : ''}${u.name}`; };
  function addSel(id, name) { if (!H.sel.includes(id)) H.sel.push(id); H.selName[id] = name; H.qs = null; }
  // 단원과 그 조각(차시)은 함께 고르지 않는다: 조각을 고르면 단원이, 단원을 고르면 조각들이 빠짐
  function toggleSel(id, name) {
    if (H.sel.includes(id)) H.sel = H.sel.filter(x => x !== id);
    else { H.sel = H.sel.filter(x => !(id.startsWith(x + '|') || x.startsWith(id + '|'))); addSel(id, name); }
    H.qs = null;
  }
  function drawBasket() {
    clear(basket); clear(preview);
    if (!H.sel.length) { basket.append(h('p', { class: 'hint' }, '왼쪽에서 단원을 골라요.')); return; }
    H.sel.forEach(id => basket.append(h('div', { class: 'bk' }, h('span', {}, H.selName[id] || id), h('button', { class: 'x', onclick: () => { H.sel = H.sel.filter(x => x !== id); H.qs = null; drawBasket(); drawUnits(); } }, '✕'))));
  }
  async function makePreview() {
    if (!H.sel.length) return toast('단원을 먼저 골라요');
    clear(preview); preview.append(h('p', { class: 'hint' }, '만드는 중…'));
    try { H.qs = await build(H.sel, H.nq); } catch (e) { console.error(e); H.qs = null; clear(preview); preview.append(h('p', { class: 'warn' }, '문제를 만들지 못했어요: ' + e.message)); return; }
    clear(preview);
    preview.append(h('div', { class: 'row' }, h('b', {}, `${H.qs.length}문제`), H.qs.length < H.nq ? h('span', { class: 'warn' }, ` (고른 범위에 문제가 ${H.qs.length}개뿐이에요)`) : null, h('button', { class: 'link', onclick: makePreview }, '🔀 다시 만들기')),
      h('ol', { class: 'qlist' }, H.qs.map(q => h('li', {}, h('span', { class: 'qt', html: q.t }), h('b', { class: 'qa' }, q.a)))));
  }
  async function next() {
    if (!H.sel.length) return toast('단원을 먼저 골라요');
    if (!H.qs) { await makePreview(); if (!H.qs) return; }
    if (!H.qs.length) return toast('문제가 없어요');
    await createRoom();
  }
  drawTabs(); drawGrades(); drawUnits(); drawBasket();
}

/* ✏️ 내 문제 세트 */
function setsEditor(editId) {
  const list = mySets(), ed = typeof editId === 'string' ? list.find(s => s.id === editId) : null;
  const title = h('input', { class: 'inp', placeholder: '세트 이름 (예: 5-2 과학 · 산과 염기)', value: ed ? ed.title : '' });
  const ta = h('textarea', { class: 'inp mono', rows: 10, placeholder: '한 줄에 한 문제:  문제 | 정답 | 인정 답안(쉼표)\n산성 용액에 리트머스 종이를 넣으면 무슨 색? | 붉은색 | 빨간색\n엑셀에서 [문제][정답] 두 칸을 복사해 붙여도 돼요.' });
  ta.value = ed ? toLines(ed.items) : '';
  const cnt = h('span', { class: 'hint' }); const upd = () => { cnt.textContent = `인식된 문제 ${parseLines(ta.value).length}개`; }; ta.addEventListener('input', upd); upd();
  const rows = h('div', { class: 'setlist' }, list.map(s => h('div', { class: 'bk' }, h('span', {}, `${s.title} (${s.items.length})`),
    h('button', { class: 'link', onclick: () => { close(); setsEditor(s.id); } }, '고치기'),
    h('button', { class: 'x', onclick: async () => { if (await ask(`"${s.title}" 세트를 지울까요?`)) { saveMySets(mySets().filter(x => x.id !== s.id)); close(); setsEditor(); pickScreen(); } } }, '✕'))));
  const close = modal(ed ? '✏️ 세트 고치기' : '✏️ 내 문제 세트', h('div', { class: 'col' }, title, ta, cnt, list.length ? h('h4', {}, '내가 만든 세트') : null, rows), [
    { label: '닫기' },
    { label: '💾 저장', kind: 'pri', keep: true, fn: () => {
      const items = parseLines(ta.value);
      if (!title.value.trim()) return toast('세트 이름을 써 주세요');
      if (items.length < 2) return toast('문제를 2개 이상 넣어 주세요');
      const all = mySets(), obj = { id: ed ? ed.id : 'my' + Date.now().toString(36), title: title.value.trim().slice(0, 40), items };
      const i = all.findIndex(s => s.id === obj.id); if (i >= 0) all[i] = obj; else all.push(obj);
      saveMySets(all); toast('저장했어요 ✅'); close(); H.subj = 'my'; pickScreen();
    } }]);
}

/* ================= ② 방 만들기·대기실 ================= */
async function createRoom() {
  const api = H.api;
  let code = '';
  for (let i = 0; i < 40; i++) { const c = String(Math.floor(1000 + Math.random() * 9000)); if (!(await api.get('rooms/' + c).catch(() => null))) { code = c; break; } }
  if (!code) return toast('방 번호를 만들지 못했어요. 다시 눌러 주세요.');
  const prev = JSON.parse(store('rl_cfg') || '{}');
  const cfg = Object.assign({}, DEFAULT_CFG, prev);
  const label = H.sel.map(id => H.selName[id] || id).join(' · ').slice(0, 80);
  await api.set('rooms/' + code, { hostUid: api.uid, at: api.now(), status: 'lobby', cfg, qs: H.qs, label, sel: H.sel, selName: H.selName, nq: H.nq,
    teams: range(4).map(i => ({ n: (i + 1) + '모둠' })) });
  openRoom(code);
}

function openRoom(code) {
  H.code = code; if (!isDemo()) store('rl_host_room', JSON.stringify({ code }));
  if (H.unsub) H.unsub();
  let first = true;
  H.unsub = H.api.on('rooms/' + code, room => {
    H.room = room;
    if (!room) { store('rl_host_room', null); toast('방이 닫혔어요'); pickScreen(); return; }
    if (room.sel) { H.sel = room.sel; H.selName = room.selName || {}; H.nq = room.nq || H.nq; }
    const want = room.status === 'lobby' ? 'lobby' : room.status === 'play' ? 'play' : room.status === 'place' ? 'place' : 'result';
    if (want !== H.view || first) { first = false; ({ lobby: lobbyScreen, play: playScreen, place: placeScreen, result: resultScreen })[want](); }
    else redraw();
  });
}
function redraw() { if (H.draw) H.draw(); }

function lobbyScreen() {
  screen('lobby');
  const api = H.api, code = H.code;
  const url = new URL('index.html?r=' + code + (api.fbParam ? '&fb=' + encodeURIComponent(api.fbParam) : ''), location.href).href;
  const qr = h('div', { class: 'qr' });
  try { new window.QRCode(qr, { text: url, width: 360, height: 360, correctLevel: window.QRCode.CorrectLevel.M }); } catch (e) { qr.textContent = '아래 주소로 접속'; }
  const teamsBox = h('div', { class: 'teams' }), rulesBox = h('div', { class: 'rules' }), info = h('div', { class: 'qinfo' });
  const nTeam = h('span'); let manualN = arr(H.room.teams).length || 4;
  const plBox = h('div', { class: 'pl-row' });   // 📝 배치고사 → 실력이 고른 모둠 (골든벨 팀전과 같은 방식)
  app.append(header('🪜 이어달리기 · 대기실', '', code),
    h('div', { class: 'lobby' },
      h('section', { class: 'panel join' }, qr, h('div', { class: 'big-code' }, code), h('div', { class: 'url' }, url),
        h('p', { class: 'hint' }, '아이패드로 QR을 찍거나 주소로 들어와요.'), info),
      h('section', { class: 'panel' },
        h('h3', {}, '👥 모둠 ', nTeam),
        h('div', { class: 'row wrap' },
          h('button', { class: 'btn', onclick: () => fromMkl('groups') }, '📋 체크보드 모둠 그대로'),
          h('button', { class: 'btn', onclick: () => fromMkl('random') }, '🎲 체크보드 명단 무작위'),
          h('span', { class: 'sep' }),
          h('button', { class: 'btn', onclick: () => manual(manualN - 1) }, '−'),
          h('button', { class: 'btn', onclick: () => manual(manualN) }, '✏️ 직접 모둠 정하기'),
          h('button', { class: 'btn', onclick: () => manual(manualN + 1) }, '+')),
        plBox, teamsBox),
      h('section', { class: 'panel' }, h('h3', {}, '⚙️ 규칙'), rulesBox,
        h('button', { class: 'btn pri big wide', onclick: start }, '🏁 시작!'),
        h('div', { class: 'row c' }, h('button', { class: 'link', onclick: async () => { if (await ask('문제 범위를 다시 고를까요? (이 방은 닫혀요)')) { await api.remove(roomPath()); store('rl_host_room', null); } } }, '↩ 문제 다시 고르기')))));

  async function manual(n) {
    n = Math.max(2, Math.min(8, n)); manualN = n;
    const r = H.room, old = arr(r.teams), teams = range(n).map(i => ({ n: (old[i] && !r.cls ? old[i].n : (i + 1) + '모둠') }));
    const up = { teams, cls: null, clsM: null, ord: null };
    Object.entries(r.players || {}).forEach(([u, p]) => { if (p.hs || (p.t != null && p.t >= n)) up['players/' + u + '/t'] = -1; if (p.hs) up['players/' + u + '/hs'] = null; });
    Object.keys(r.seats || {}).forEach(t => { if (+t >= n) up['seats/' + t] = null; });
    await api.update(roomPath(), up);
  }
  async function fromMkl(kind) {
    toast('체크보드에 연결하는 중…');
    const g = kind === 'groups' ? await MKL.loadGroups() : await MKL.loadRandom(manualN);
    if (!g) return;
    if (!g.teams.length) return toast(kind === 'groups' ? '체크보드에 이번 달 모둠이 없어요. 무작위로 나눠 보세요.' : '체크보드 명단이 비어 있어요.');
    const cls = {}; g.teams.forEach((t, ti) => t.mem.forEach((m, o) => { cls[m.s] = { n: m.n, t: ti, o }; }));
    const up = { teams: g.teams.map(t => ({ n: t.n })), cls, clsM: g.month || '', ord: null };
    Object.entries(H.room.players || {}).forEach(([u, p]) => { up['players/' + u + '/t'] = p.hs && cls[p.hs] ? cls[p.hs].t : -1; if (p.hs && !cls[p.hs]) up['players/' + u + '/hs'] = null; });
    up.seats = null;
    await api.update(roomPath(), up);
    manualN = g.teams.length;
    toast(`${g.teams.length}모둠 · ${Object.keys(cls).length}명을 불러왔어요` + (g.left && g.left.length ? ` (모둠 없는 학생: ${g.left.join(', ')})` : ''), 4000);
  }

  function drawRules() {
    const c = cfgOf(H.room); clear(rulesBox);
    const set = (k, v) => { api.update(roomPath('cfg'), { [k]: v }); const p = JSON.parse(store('rl_cfg') || '{}'); p[k] = v; store('rl_cfg', JSON.stringify(p)); };
    rulesBox.append(...[
      seg('무대', c.stage, [['ladder', '🪜 사다리 오르기', 'TV: 정답률만큼 사다리를 오르락내리락'], ['track', '🏃 이어달리기 트랙', 'TV: 맞힌 만큼 운동장을 한 바퀴 돌아요']], v => set('stage', v)),
      seg('방식', c.mode, [['each', '📱 각자 아이패드', '내 차례인 사람만 입력, 나머지는 잠김'], ['rep', '🙌 모둠 대표 1대', '아이패드 한 대를 주자끼리 넘겨요']], v => set('mode', v)),
      stepper('주자 1명 시간(초)', c.sec, 10, 180, v => set('sec', v), 5),
      seg('정답 입력', c.ans, [['choice', '👆 보기 고르기', '보기가 있는 문제는 4지선다'], ['type', '⌨️ 직접 쓰기', '수는 숫자판, 글은 키보드']], v => set('ans', v)),
      toggle('🔤 글 답에 초성 힌트', c.hint, v => set('hint', v)),
      toggle('🖼 수학 그림 힌트 보이기', c.pic, v => set('pic', v)),
      toggle('🧐 자가 채점 모드', c.sg, v => set('sg', v), '다 푼 뒤 모둠이 스스로 O·X 채점 → 실제와 같으면 가점, 다르면 감점. 경기 중에는 정답 여부를 보여 주지 않아요(TV = 푼 문제 수). 모두 채점하면 TV 에서 🎬 채점 공개 쇼!'),
      toggle('🔥 피버타임', c.fv, v => set('fv', v), (c.sg ? '자가 채점 모드에서는 경기 중엔 숨었다가 마지막 🎬 채점 공개 쇼에서 터져요. ' : '') + `한 모둠이 ${c.fvN}·${c.fvN * 2}·${c.fvN * 3}…개 연속으로 맞힐 때마다 다른 모둠 모두 ${stepWord(c)} (한 번에 −${rungPts(arr(H.room.qs).length, c.pt)}점 = 만점의 5%)`),
      feverOn(c) ? h('div', { class: 'score-rule' },
        stepper('피버 연속 정답', c.fvN, 3, 10, v => set('fvN', v))) : null,
      h('div', { class: 'score-rule' },
        stepper('정답 1개', c.pt, 1, 50, v => set('pt', v)),
        stepper('1등 시간 가점', c.tb, 0, 100, v => set('tb', v), 5),
        c.sg ? stepper('채점 판단 맞음 +', c.sOk, 0, 20, v => set('sOk', v)) : null,
        c.sg ? stepper('채점 판단 틀림 −', c.sBad, 0, 20, v => set('sBad', v)) : null,
        h('p', { class: 'hint' }, `시간 가점: 문제를 먼저 다 푼 순서로 1등 ${c.tb} · 2등 ${Math.round(c.tb * 2 / 3)} · 3등 ${Math.round(c.tb / 3)} (꼴찌 모둠 제외)`)),
      c.mode === 'rep' && !H.room.cls ? stepper('주자 수(이름을 안 쓴 모둠)', c.repN, 2, 10, v => set('repN', v)) : null,
      // 🙋 모르는 친구 구제 (2026-12-21)
      h('div', { class: 'rule-sub' }, h('b', {}, '🙋 모르는 친구 돕기'),
        stepper('💡 도움 찬스(모둠당, 0 = 끔)', c.hl, 0, 10, v => set('hl', v)),
        c.mode === 'each' ? stepper('🆘 친구 찬스(모둠당, 0 = 끔)', c.sos, 0, 10, v => set('sos', v)) : null,
        c.mode === 'each' ? stepper('🌱 도움 모드 학생 시간 +초', c.ezS, 0, 30, v => set('ezS', v), 5) : null,
        h('p', { class: 'hint' }, `💡 보기 50:50 · 직접 쓰기면 첫 글자+초성 — 쓰고 맞히면 그 문제 ${Math.round(c.pt / 2)}점(반).` + (c.mode === 'each' ? ' 🆘 모둠 친구 아이패드로 문제를 보내 답을 추천받아요(감점 없음). 🌱 모둠 카드에서 학생마다 켜요 — 배치고사 하위권은 저절로 켜져요.' : '')))].filter(Boolean));
  }
  function drawTeams() {
    const r = H.room, c = cfgOf(r), teams = arr(r.teams), players = r.players || {}, cls = r.cls || null, n = teams.length;
    nTeam.textContent = `${n}모둠` + (cls ? ' · 체크보드 명단' : ''); clear(teamsBox);
    const subs = [], on = [];
    teams.forEach((t, i) => {
      const inTeam = Object.entries(players).filter(([, p]) => p.t === i);
      const seat = (r.seats || {})[i];
      // 🔢 순서(◀▶)·👑 대표 — 선생님이 바꾸거나, 각자 아이패드면 그 모둠 대표 학생 기기에서도 (js/order.js)
      const list = teamMembers(r, i, c.mode, c.repN, '번 주자'), ld = c.mode === 'each' ? leaderKey(r, i, list) : null;
      subs.push(list.map(m => ({ n: m.n, on: m.on }))); on.push(c.mode === 'rep' ? !!(seat && seat.on !== false) : inTeam.some(([, p]) => p.on !== false));
      const card = h('div', { class: 'tcard', style: { '--c': teamColor(i, n) } },
        h('input', { class: 'tname', value: t.n, maxlength: 8, onchange: e => api.update(roomPath('teams/' + i), { n: e.target.value.trim().slice(0, 8) || (i + 1) + '모둠' }) }),
        c.mode === 'rep' ? h('div', { class: 'seat' + (seat ? ' on' : '') }, seat ? '📱 기기 연결됨' : '📱 기기 기다리는 중') : null,
        r.plRes && c.mode === 'each' ? h('div', { class: 'pl-avg' }, `📝 배치고사 평균 ${plAvg(r, i)}점`) : null,
        hostMems({ list, ld, showLd: c.mode === 'each',
          onMove: ks => api.set(roomPath('ord/' + i), ks),
          onLeader: k => api.update(roomPath('teams/' + i), { ld: k }),
          onEz: c.mode === 'each' ? m => m.u && api.set(roomPath('players/' + m.u + '/ez'), m.ez ? null : 1) : null,
          onKick: async m => { if (await ask(`${m.n} 학생을 내보낼까요?`)) api.remove(roomPath('players/' + m.u)); } }));
      teamsBox.append(card);
    });
    teamsBox.append(h('p', { class: 'hint ord-help' }, c.mode === 'each' ? `◀▶ 로 달리는 순서를 바꿔요 · ♡ 를 누르면 👑 대표 — 대표 학생도 자기 아이패드에서 순서를 정할 수 있어요. · 🌱 = 도움 모드(보기로 풀고 시간 +${c.ezS}초, 그 학생 화면에만)` : '◀▶ 로 달리는 순서를 바꿔요 — 모둠 대표 기기에서도 바꿀 수 있어요.'));
    const loose = Object.entries(players).filter(([, p]) => p.t == null || p.t < 0 || p.t >= n);
    if (loose.length && c.mode === 'each') teamsBox.append(h('div', { class: 'hint' }, '모둠을 고르는 중: ' + loose.map(([, p]) => p.n).join(', ')));
    S3() && S3().lobby(teams.map(t => t.n), on, subs, c.stage);
  }
  function drawInfo() {
    const r = H.room; clear(info);
    info.append(h('div', { class: 'qi' }, h('b', {}, `📚 ${arr(r.qs).length}문제`), ' ', r.label || ''),
      h('button', { class: 'link', onclick: async () => { const qs = await build(H.sel, H.nq).catch(() => null); if (qs && qs.length) { await api.update(roomPath(), { qs }); toast('문제를 새로 만들었어요 🔀'); } } }, '🔀 같은 범위로 문제 새로 만들기'));
  }
  function drawPl() {
    const c = cfgOf(H.room), np = Object.keys(H.room.players || {}).length; clear(plBox);
    if (c.mode !== 'each') { plBox.append(h('span', { class: 'hint' }, '📝 배치고사는 📱 각자 아이패드 방식에서 할 수 있어요.')); return; }
    plBox.append(...[h('b', {}, '📝 배치고사'),
      stepper('문항', c.plN, 3, 30, v => { api.update(roomPath('cfg'), { plN: v }); const p = JSON.parse(store('rl_cfg') || '{}'); p.plN = v; store('rl_cfg', JSON.stringify(p)); }),
      h('button', { class: 'btn gold', onclick: startPlacement }, `배치고사 → ${manualN}모둠 자동 편성 ▶`),
      H.room.plRes ? h('button', { class: 'btn small', onclick: () => placeDone(H.room, true) }, '🔀 다시 섞기') : null,
      H.room.plRes ? h('button', { class: 'btn small ghost', onclick: () => teamReveal(true) }, '👥 팀 발표 다시 보기') : null,
      h('p', { class: 'hint' }, `들어온 학생(${np}명)이 각자 ${c.plN}문제를 풀어요(탈락 없음). 끝나면 점수 순으로 ㄹ자 배정해 실력이 고른 모둠을 만들고, 모둠 1등이 👑 대표 — 대표가 달리는 순서를 정해요. 아래 ¼ 친구는 🌱 도움 모드가 저절로 켜져요.`)].filter(Boolean));
  }
  async function startPlacement() {
    const r = H.room, c = cfgOf(r), ps = Object.entries(r.players || {}).filter(([, p]) => p.on !== false), n = arr(r.teams).length;
    if (ps.length < 2) return toast('학생이 2명 이상 들어와야 모둠을 나눌 수 있어요');
    if (ps.length < n) return toast(`학생 수(${ps.length}명)가 모둠 수(${n}모둠)보다 적어요. 모둠 수를 줄여 주세요.`);
    if (!(await ask(`배치고사 ${c.plN}문제를 풀고 ${n}모둠으로 자동 편성할까요?\n(지금 모둠은 새로 짜여요)`))) return;
    let pool = await build(H.sel, c.plN * 3).catch(() => null);
    if (!pool || !pool.length) return toast('문제를 만들지 못했어요');
    const inGame = new Set(arr(r.qs).map(q => q.t));
    const fresh = pool.filter(q => !inGame.has(q.t)), qs = fresh.concat(pool.filter(q => inGame.has(q.t))).slice(0, c.plN);   // 경기 문제와 겹치지 않는 것부터
    const at = api.now() + 3500, up = { status: 'place', pl: { at, end: at + plTime(qs.length) * 1000, qs }, plRes: null };
    Object.keys(r.players || {}).forEach(u => { up['players/' + u + '/pl'] = null; });
    await api.update(roomPath(), up);
  }
  H.draw = () => { drawRules(); drawPl(); drawTeams(); drawInfo(); if (H.room.plRes && H.room.plRes.at !== H.plSeen) { H.plSeen = H.room.plRes.at; if (api.now() - H.room.plRes.at < 60000) teamReveal(); } };
  H.draw();
  if (isDemo()) {
    info.parentNode.prepend(h('div', { class: 'demo-note' }, '🤖 체험 모드 — 아이패드는 들어올 수 없고, 가상 학생이 대신 풀어요.',
      h('button', { class: 'btn small', onclick: () => DEMO.addBots(api, code, H.room) }, '🤖 가상 학생 다시 넣기')));
    if (!Object.keys(H.room.players || {}).length) DEMO.addBots(api, code, H.room);
  }

  async function start() {
    const r = H.room, c = cfgOf(r), teams = arr(r.teams), players = r.players || {}, cls = r.cls || null, N = arr(r.qs).length;
    const T = [], keep = [];
    teams.forEach((t, i) => {
      let mem;
      const list = teamMembers(r, i, c.mode, c.repN, '번 주자');   // 🔢 정한 순서 그대로
      if (c.mode === 'each') mem = list.filter(m => m.u && players[m.u]).map(m => Object.assign({ u: m.u, n: players[m.u].n }, players[m.u].ez ? { ez: 1 } : {}));   // 🌱 도움 모드 학생은 ez
      else { if (!(r.seats || {})[i]) return; mem = list.map(m => ({ n: m.n })); }
      if (!mem.length) return;
      keep.push(i); T.push({ ord: shuffle(range(N)), mem, pos: 0, turn: 0, ta: 0, done: 0 });
    });
    if (T.length < 1) return toast(c.mode === 'each' ? '모둠에 들어온 학생이 없어요' : '모둠 대표 기기가 하나도 연결되지 않았어요');
    if (keep.length < teams.length && !(await ask(`아무도 없는 모둠 ${teams.length - keep.length}개는 빼고 시작할까요?`))) return;
    const at = api.now() + 4200;
    T.forEach(t => { t.ta = at; });
    const up = { status: 'play', run: { at, T }, res: null, mklSent: null };
    if (keep.length < teams.length) {   // 빈 모둠을 빼고 번호를 다시 매긴다
      up.teams = keep.map(i => teams[i]);
      Object.entries(players).forEach(([u, p]) => { up['players/' + u + '/t'] = keep.indexOf(p.t); });
      if (cls) { const nc = {}; Object.entries(cls).forEach(([s, m]) => { const k = keep.indexOf(m.t); if (k >= 0) nc[s] = Object.assign({}, m, { t: k }); }); up.cls = nc; }
      const seats = {}; keep.forEach((i, k) => { if ((r.seats || {})[i]) seats[k] = r.seats[i]; }); up.seats = seats;
      up.ord = keepOrd(r, keep);
    }
    await api.update(roomPath(), up);
  }
}

/* ================= 📝 배치고사 (2026-12-21, 골든벨 팀전과 같은 방식) =================
   들어온 학생이 각자 같은 문제를 푼다(탈락 없음, 내 속도로) → 시간이 끝나거나 모두 다 풀면 점수 순 ㄹ자(뱀) 배정 → 모둠 1등이 👑 대표.
   데이터: pl {at, end, qs[]} · players/{uid}/pl {k: 푼 수, s: 맞힌 수} · 끝나면 plRes {at, spread} · teams[i].ld · ord */
const plTime = n => Math.max(60, n * 15);   // 전체 시간(초) = 문제당 15초, 최소 1분
const plOf = p => (p && p.pl) || { k: 0, s: 0 };
function plAvg(r, i) { const ms = Object.values(r.players || {}).filter(p => p.t === i && p.pl); return ms.length ? (ms.reduce((a, p) => a + (p.pl.s || 0), 0) / ms.length).toFixed(1) : '0'; }
/* ㄹ자 배정(골든벨 balance 와 같은 식): 점수 순으로 1→n, n→1 … jitter 가 있으면 비슷한 점수끼리 섞는다 */
function balance(ps, n, jitter) {
  const order = ps.map(([u, p]) => ({ u, s: plOf(p).s || 0, k: (plOf(p).s || 0) + Math.random() * (jitter || 0.01) })).sort((a, b) => b.k - a.k);
  const asg = {}, sums = range(n).map(() => 0), cnt = range(n).map(() => 0);
  order.forEach((x, j) => { const row = Math.floor(j / n), col = j % n, t = row % 2 ? n - 1 - col : col; asg[x.u] = t; sums[t] += x.s; cnt[t]++; });
  const avgs = sums.map((v, t) => (cnt[t] ? v / cnt[t] : 0));
  return { asg, order, spread: Math.round((Math.max(...avgs) - Math.min(...avgs)) * 10) / 10 };
}
/* 배치고사 끝 → 모둠 편성 (again = 🔀 다시 섞기: 같은 점수로 비슷한 실력끼리 섞음) */
async function placeDone(r, again) {
  const api = H.api, n = arr(r.teams).length, ps = Object.entries(r.players || {});
  if (!ps.length) return;
  const res = balance(ps, n, again ? 1.5 : 0.01), up = { status: 'lobby', pl: null, plRes: { at: api.now(), spread: res.spread }, ord: null, seats: null };
  const teams = arr(r.teams).map(t => ({ n: t.n })), lead = {};
  res.order.forEach(x => { if (lead[res.asg[x.u]] == null) lead[res.asg[x.u]] = x.u; });   // 모둠 안 1등 = 👑 대표
  const cls = r.cls ? {} : null, ordT = range(n).map(() => []);
  res.order.forEach(x => { const t = res.asg[x.u], p = r.players[x.u]; up['players/' + x.u + '/t'] = t; ordT[t].push(cls && p.hs && r.cls[p.hs] ? p.hs : x.u); });
  teams.forEach((t, i) => { const u = lead[i]; if (u == null) return; const p = r.players[u]; t.ld = cls && p.hs && r.cls[p.hs] ? p.hs : u; });
  if (cls) {   // 📋 체크보드 명단: 들어온 학생은 새 모둠·순서로, 안 들어온 학생은 사람이 적은 모둠부터 하나씩
    const size = ordT.map(a => a.length);
    ordT.forEach((ks, t) => ks.forEach((k, o) => { if (r.cls[k]) cls[k] = Object.assign({}, r.cls[k], { t, o }); }));
    Object.entries(r.cls).forEach(([sid, m]) => { if (cls[sid]) return; const t = size.indexOf(Math.min(...size)); cls[sid] = Object.assign({}, m, { t, o: 50 + size[t] }); size[t]++; });
    up.cls = cls;
  }
  // 🌱 배치고사 하위권(아래 ¼, 평균보다 낮은 학생)은 도움 모드 자동 켜기 — 선생님이 모둠 카드 🌱 로 바꿀 수 있음
  const avg = res.order.reduce((a, x) => a + x.s, 0) / Math.max(1, res.order.length), cut = Math.ceil(res.order.length / 4);
  res.order.forEach((x, j) => { up['players/' + x.u + '/ez'] = j >= res.order.length - cut && x.s < avg ? 1 : null; });
  up.teams = teams;
  const ord = {}; ordT.forEach((ks, t) => { if (ks.length) ord[t] = ks; }); up.ord = ord;   // 처음 순서 = 배치고사 점수 순(대표가 바꿀 수 있음)
  await api.update(roomPath(), up);
  if (again) { sfx.whistle(); toast('실력 균형은 그대로 두고 다시 섞었어요 🔀'); }
}
/* 👥 팀 발표 (진행 화면 창) */
function teamReveal(quiet) {
  const r = H.room; if (!r || !r.plRes) return;
  const n = arr(r.teams).length, c = cfgOf(r);
  const body = h('div', { class: 'pl-reveal' }, h('p', { class: 'hint' }, '배치고사 실력에 맞춰 모둠을 고르게 나눴어요' + (r.plRes.spread != null ? ` · 모둠 평균 차이 ${r.plRes.spread}점` : '')),
    h('div', { class: 'pl-cards' }, arr(r.teams).map((t, i) => {
      const list = teamMembers(r, i, 'each', c.repN), ld = leaderKey(r, i, list), lm = list.find(m => String(m.k) === String(ld));
      return h('div', { class: 'pl-card' + (quiet ? '' : ' pop'), style: { '--c': teamColor(i, n), animationDelay: (quiet ? 0 : 0.9 + i * 0.18) + 's' } },
        h('div', { class: 'pl-tn' }, t.n), h('div', { class: 'pl-ld' }, '👑 대표 ', h('b', {}, lm ? lm.n : '-')),
        h('div', { class: 'pl-mem' }, list.filter(m => m.u).map(m => h('span', {}, m.n))), h('div', { class: 'hint' }, `${list.filter(m => m.u).length}명 · 평균 ${plAvg(r, i)}점`));
    })),
    h('p', { class: 'hint' }, '👑 대표 아이패드에서 달리는 순서를 정할 수 있어요. 선생님도 모둠 카드의 ◀▶ 로 바꿀 수 있어요.'));
  modal('👥 모둠 발표!', body, [{ label: '🔀 다시 섞기', keep: false, fn: () => placeDone(H.room, true) }, { label: '✅ 이 모둠으로!', kind: 'pri' }]);
  if (!quiet) { sfx.fanfare(); setTimeout(() => confetti(), 900); }
}
function placeScreen() {
  screen('place'); S3() && S3().idle();
  const api = H.api, r0 = H.room, N = arr((r0.pl || {}).qs).length;
  const clock = h('span', { class: 'clock' }, '0:00'), grid = h('div', { class: 'pl-grid' }), cd = h('div', { class: 'countdown' });
  const head = header('📝 배치고사', `${N}문제 · 끝나면 실력이 고르게 모둠을 나눠요`, H.code);
  head.querySelector('.hd-right').prepend(clock,
    h('button', { class: 'btn small gold', onclick: async () => { if (await ask('지금 끝내고 모둠을 나눌까요? (다 못 푼 문제는 틀린 것으로)')) placeDone(H.room); } }, '⏩ 지금 끝내고 모둠 나누기'),
    h('button', { class: 'btn small ghost', onclick: async () => { if (await ask('배치고사를 그만두고 대기실로 갈까요? (모둠은 그대로)')) api.update(roomPath(), { status: 'lobby', pl: null }); } }, '✕ 그만두기'));
  app.append(head, h('div', { class: 'pl-top' }, h('div', { class: 'pl-big' }, '📱 내 아이패드에서 문제를 풀어요'), h('div', { class: 'hint' }, '탈락 없음! 내 실력대로 차근차근. 점수는 모둠을 고르게 나누는 데만 써요.')), grid, cd);
  let ending = false, lastC = null;
  function draw() {
    const r = H.room; if (!r || r.status !== 'place' || !r.pl) return;
    const now = api.now(), pl = r.pl, N = arr(pl.qs).length, ps = Object.entries(r.players || {}).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
    const toGo = (pl.at - now) / 1000, left = Math.max(0, (pl.end - now) / 1000);
    clock.textContent = toGo > 0 ? '준비' : mmss(left);
    clock.classList.toggle('hurry', toGo <= 0 && left <= 10);
    if (toGo > 0) { const k = Math.ceil(toGo); cd.textContent = k > 3 ? '준비' : k; cd.className = 'countdown on'; if (lastC !== k) { lastC = k; k <= 3 && sfx.count(); } }
    else if (toGo > -0.9) { cd.textContent = '시작!'; cd.className = 'countdown on go'; if (lastC !== 0) { lastC = 0; sfx.go(); } }
    else cd.className = 'countdown';
    clear(grid);
    let done = 0;
    ps.forEach(([u, p]) => {
      const k = Math.min(N, plOf(p).k || 0); if (k >= N) done++;
      grid.append(h('div', { class: 'pl-tile' + (k >= N ? ' fin' : '') + (p.on === false ? ' off' : '') }, h('b', {}, p.n), h('div', { class: 'pl-bar' }, h('span', { style: { width: (k / Math.max(1, N) * 100) + '%' } })), h('small', {}, k >= N ? '✔ 다 풀었어요' : `${k}/${N}`)));
    });
    grid.prepend(h('div', { class: 'pl-sum' }, `✔ 다 푼 친구 ${done} / ${ps.length}명`));
    if (!ending && toGo <= 0 && ps.length && (done === ps.filter(([, p]) => p.on !== false || (plOf(p).k || 0) >= N).length || left <= 0)) {
      ending = true; toast(left <= 0 ? '⏰ 시간 끝! 모둠을 나눠요' : '🎉 모두 다 풀었어요! 모둠을 나눠요', 2000);
      setTimeout(() => placeDone(H.room), 1500);
    }
    if (isDemo()) DEMO.botPlace(api, H.code, r);
  }
  H.draw = draw; draw();
  H.timers.push(setInterval(draw, 300));
}

/* ================= ③ 경기 ================= */
function playScreen() {
  screen('play');
  const api = H.api;
  const head = header(cfgOf(H.room).stage === 'track' ? '🏃 이어달리기' : '🪜 이어달리기', H.room.label || '', H.code);
  const clock = h('span', { class: 'clock' }, '0:00');
  head.querySelector('.hd-right').prepend(clock,
    h('button', { class: 'btn small', onclick: async () => { if (await ask('지금 끝내고 결과를 볼까요? (못 푼 문제는 틀린 것으로)')) finish(true); } }, '🏁 끝내기'),
    h('button', { class: 'btn small ghost', onclick: async () => { if (await ask('대기실로 돌아갈까요? (이번 경기 기록은 지워져요)')) api.update(roomPath(), { status: 'lobby', run: null, res: null }); } }, '↺ 대기실'));
  const board2d = h('div', { class: 'bars2d' }), strip = h('div', { class: 'strip' }), cd = h('div', { class: 'countdown' });
  app.append(head, board2d, strip, cd);
  const last = {};        // 팀별 직전 상태(소리·방향)
  let ended = false, lastCount = null;
  let reveal = null;   // 🎬 채점 공개 쇼 {k: 지금까지 연 문제 수, step: 한 문제 ms}
  const rvBar = h('div', { class: 'rv-bar', hidden: true });
  app.append(rvBar);
  // 🎬 자가 채점 모드: 모두 채점을 끝내면 문제를 한 줄씩 열며 점수·판단·피버를 공개 → 끝나면 결과
  function startReveal() {
    const N = arr(H.room.qs).length; reveal = { k: 0, step: 1500 };
    rvBar.hidden = false; clear(rvBar);
    rvBar.append(h('b', {}, '🎬 채점 공개 쇼'), h('span', {}, '맞으면 한 칸 ⬆ · 우리 채점이 맞으면 👍 · 연속 정답이면 🔥'),
      h('button', { class: 'btn small', onclick: e => { reveal.step = reveal.step > 600 ? 450 : 1500; e.target.textContent = reveal.step > 600 ? '⏩ 빨리' : '▶ 보통'; } }, '⏩ 빨리'),
      h('button', { class: 'btn small ghost', onclick: () => { reveal.k = N; draw(); } }, '⏭ 한꺼번에'));
    sfx.fanfare(); toast('🎬 채점 공개 쇼! 이제 정답이 하나씩 열려요', 2600);
    const next = () => {
      if (!reveal || !H.room || H.room.status !== 'play') return;
      if (reveal.k >= N) { draw(); setTimeout(() => finish(false), 2600); return; }
      reveal.k++; draw(); setTimeout(next, reveal.step);
    };
    draw(); setTimeout(next, 2400);
  }
  const fever = h('div', { class: 'fever' }); app.append(fever);
  // (🏆 왼쪽 실시간 순위판은 2026-12-21 뺌 — 캐릭터 자리와 안 맞아 보이고 의미가 적었다. 순위는 이름표·아래 카드로)
  const shownP = {};   // 📈 모둠 카드 진행 막대 = 화면 속 캐릭터 자리(천천히 같이 움직임)
  // 📣 중계 자막 (3D 감독이 역전을 잡으면)
  const cue = h('div', { class: 'cue' }); app.append(cue);
  let cueT = 0;
  const onCue = e => { if (H.view !== 'play') return; cue.textContent = e.detail.text; cue.className = 'cue on'; sfx.whistle(); clearTimeout(cueT); cueT = setTimeout(() => { cue.className = 'cue'; }, 2200); };
  addEventListener('s3cue', onCue); H.timers.push({ off: () => removeEventListener('s3cue', onCue) });
  let fevSeen = null, fevTimer = 0;
  // 🔥 새 피버가 터졌는지 (처음 그릴 때는 이미 지난 것 → 소리 없이 기억만)
  function feverCheck(rows) {
    const made = rows.map(x => x.fv.made);
    if (!fevSeen) { fevSeen = made; return; }
    rows.forEach((x, i) => {
      if (made[i] <= (fevSeen[i] || 0)) return;
      const n = rows.length, k = (x.fv.fev[x.fv.fev.length - 1] || {}).n || 5;
      fever.style.setProperty('--c', teamColor(i, n));
      clear(fever); fever.append(h('div', { class: 'fv-in' }, h('div', { class: 'fv-t' }, '🔥 피버타임! 🔥'),
        h('div', { class: 'fv-s' }, h('b', {}, x.name), ` ${k}연속 정답!`), h('div', { class: 'fv-d' }, '다른 모둠 모두 ' + stepWord(cfgOf(H.room)))));
      fever.className = 'fever on'; sfx.fanfare(); confetti(); S3() && S3().cue && S3().cue('fever', i);
      clearTimeout(fevTimer); fevTimer = setTimeout(() => { fever.className = 'fever'; }, 2600);
    });
    fevSeen = made;
  }

  function rowsNow() {
    const r = H.room, c = cfgOf(r), N = arr(r.qs).length, teams = arr(r.teams), fo = finishOrder(r.run), now = api.now();
    const RV = reveal ? cutRun(r.run, reveal.k) : r.run, T = teamsOf(RV);   // 🎬 채점 공개 쇼: 앞에서 k 문제까지만
    const FV = feverAll(RV, c);
    return T.map((t, i) => {
      const s = stats(t, N), mem = arr(t.mem), runner = mem[t.turn % Math.max(1, mem.length)] || { n: '?' };
      const sec = runSec(c, t), left = Math.max(0, (t.ta + sec * 1000 - now) / 1000), wait = now < t.ta;   // 🌱 도움 모드 주자면 +ezS초
      const fv = FV[i] || { streak: 0, made: 0, drop: 0 };
      // 높이(사다리) = 정답률, 거리(트랙) = 맞힌 수 ÷ 문제 수. 자가 채점이면 둘 다 푼 문제 비율. 피버를 맞으면 10% 씩 뒤로
      // 사다리 높이·트랙 거리 = 지금 점수 ÷ 만점 (맞힌 점수 − 피버 감점). 자가 채점이면 푼 문제 비율
      const sp = reveal ? selfPts(t, c) : { pts: 0 };
      const pts = livePts(s.okEq, fv.drop, N, c.pt) + sp.pts, hv = c.sg && !reveal ? s.done / Math.max(1, N) : Math.max(0, pts) / Math.max(1, N * c.pt);
      const L = last[i] || (last[i] = { done: 0, ok: 0, turn: t.turn, ta: t.ta, h: 0, drop: fv.drop });
      let dir = 0;
      if (fv.drop > L.drop) dir = -1;   // 다른 모둠 피버로 한 칸 쭉
      L.drop = fv.drop;
      if (s.done > L.done) { const right = s.ok > L.ok; dir = dir < 0 ? -1 : c.sg && !reveal ? 1 : right ? 1 : -1; if (!c.sg || reveal) (right ? sfx.climb : sfx.slip)(); }
      if (t.turn !== L.turn && !t.done && !reveal) sfx.whistle();
      L.done = s.done; L.ok = s.ok; L.turn = t.turn; L.ta = t.ta;
      const fr = reveal && reveal.k < N ? 0 : fo.indexOf(i) + 1;   // 공개 쇼 중에는 깃발을 아껴 둔다
      // 공개 쇼: 방금 열린 답 → ⭕/❌ + 우리 채점 👍/🙈
      let rv = '';
      if (reveal && reveal.k > 0) {
        const p = reveal.k - 1, a = (t.a || {})[p], g = (t.g || {})[p];
        rv = !a ? '⬜ 못 품' : (a.ok ? '⭕' : '❌') + (g == null ? '' : !!g === !!a.ok ? ` 👍+${c.sOk}` : ` 🙈−${c.sBad}`);
      }
      if (fr && !L.fin) { L.fin = 1; sfx.done(); if (fr === 1) confetti(); }
      return { t, i, s, name: (teams[i] && teams[i].n) || (i + 1) + '모둠', runner, sec, left: reveal ? 0 : left, wait: reveal ? false : wait, h: hv, dir, fr, gd: !!t.gd, N, fv, pts, rv };
    });
  }
  function draw() {
    const r = H.room; if (!r || !r.run) return;
    const c = cfgOf(r), rows = rowsNow(), n = rows.length, now = api.now(), fvOn = reveal ? feverOn(c) : feverLive(c);
    if (fvOn) feverCheck(rows);
    const fvTag = x => !fvOn ? '' : (x.fv.drop ? ` <s>⬇${x.fv.drop}</s>` : '') + (x.fv.streak >= 2 && !x.fr ? ` <u>🔥${x.fv.streak}</u>` : '');
    clock.textContent = reveal ? `🎬 ${Math.min(reveal.k, rows[0] ? rows[0].N : 0)}/${rows[0] ? rows[0].N : 0}` : mmss((now - r.run.at) / 1000);
    // 3·2·1
    const toGo = (r.run.at - now) / 1000;
    if (toGo > 0) { const k = Math.ceil(toGo); cd.textContent = k > 3 ? '준비' : k; cd.className = 'countdown on'; if (lastCount !== k) { lastCount = k; k <= 3 && sfx.count(); } }
    else if (toGo > -0.9) { cd.textContent = '출발!'; cd.className = 'countdown on go'; if (lastCount !== 0) { lastCount = 0; sfx.go(); } }
    else cd.className = 'countdown';
    // 3D 사다리 / 2D 막대
    const S = S3();
    const showPts = !c.sg || !!reveal, title = showPts ? '점수' : '푼 문제', track = c.stage === 'track', max = showPts ? arr(r.qs).length * c.pt : arr(r.qs).length;
    if (S) {
      S.race(rows.map(x => ({ name: x.name, h: x.h, done: x.fr, dir: x.dir, pass: x.wait, html: track
        ? `<b>${esc(x.name)}</b><i>${showPts ? x.pts + '점' : x.s.done + '/' + x.N}${fvTag(x)}</i><em>${x.fr ? (x.fr === 1 ? '🥇' : x.fr === 2 ? '🥈' : x.fr === 3 ? '🥉' : '🏁') + ' 도착' : reveal ? (x.rv || '🎬') : x.wait ? '🔔 바통!' : '🏃 ' + esc(x.runner.n)}</em>` :
        `<em>${x.fr ? (x.fr === 1 ? '🥇' : x.fr === 2 ? '🥈' : x.fr === 3 ? '🥉' : '🏁') + ' 완주' : reveal ? (x.rv || '🎬') : '🏃 ' + esc(x.runner.n)}</em><i>${showPts ? x.pts + '점' : x.s.done + '/' + x.N}${fvTag(x)}</i><b>${esc(x.name)}</b>` })), { title, stage: c.stage, max, step: 1 / Math.max(1, arr(r.qs).length) });
      board2d.hidden = true;
    } else {
      board2d.hidden = false; clear(board2d);
      rows.forEach(x => board2d.append(h('div', { class: 'bar2d', style: { '--c': teamColor(x.i, n) } },
        h('div', { class: 'bar-pct', html: (showPts ? x.pts + '점' : `${x.s.done}/${x.N}`) + fvTag(x) }),
        h('div', { class: 'bar-col' }, h('div', { class: 'bar-fill', style: { height: Math.round(x.h * 100) + '%' } }, h('span', { class: 'bar-ch' }, x.fr ? '🏆' : x.dir < 0 ? '😵' : '🧗'))),
        h('div', { class: 'bar-name' }, x.name))));
    }
    // 아래 띠: 모둠 카드 — 진행 막대는 캐릭터가 지금 있는 자리(3D 면 Stage3D.shown, 2D 면 점수 자리로 천천히 따라감)
    const prog = x => { const sv = S && S.shown ? S.shown(x.i) : null; const p0 = shownP[x.i] || 0, v = sv != null ? sv : p0 + (x.h - p0) * 0.12; shownP[x.i] = Math.max(0, Math.min(1, x.fr ? Math.max(v, x.h) : v)); return shownP[x.i]; };
    clear(strip);
    rows.forEach(x => {
      const pct = Math.max(0, Math.min(1, x.left / Math.max(1, x.sec || c.sec)));
      const state = reveal ? (x.rv || '🎬 공개 준비') : x.fr ? (c.sg && !x.gd ? '🧐 채점 중' : `${x.fr}등 완주` + (c.sg ? ' · 채점 끝' : '')) : x.wait ? '🔔 바통 터치!' : `${Math.ceil(x.left)}초`;
      strip.append(h('div', { class: 'scard' + (x.fr ? ' fin' : '') + (x.wait && !x.fr ? ' pass' : ''), style: { '--c': teamColor(x.i, n) } },
        h('div', { class: 'sc-top' }, h('b', {}, x.name), h('span', { class: 'sc-prog' }, `${x.s.done}/${x.N}`), showPts ? h('span', { class: 'sc-acc' }, x.pts + '점') : null,
          fvOn && x.fv.streak >= 2 && !x.fr ? h('span', { class: 'sc-fire' + (x.fv.streak % c.fvN === c.fvN - 1 ? ' hot' : '') }, '🔥' + x.fv.streak) : null,
          fvOn && x.fv.drop ? h('span', { class: 'sc-drop' }, '⬇' + x.fv.drop) : null),
        h('div', { class: 'sc-pr', title: '진행' }, h('span', { style: { width: (prog(x) * 100).toFixed(1) + '%' } })),
        h('div', { class: 'sc-run' }, x.fr || reveal ? '' : '🏃 ' + x.runner.n),
        h('div', { class: 'sc-time' }, h('div', { class: 'sc-bar', style: { width: (x.fr || x.wait ? 0 : pct * 100) + '%' } }), h('span', {}, state)),
        !x.fr && !reveal ? h('button', { class: 'sc-skip', title: '다음 주자로', onclick: () => advance(x.i, true) }, '⏭') : null));
    });
  }
  // 차례 넘기기 (시간이 다 됐거나 진행자가 ⏭)
  function advance(i, force) {
    const c = cfgOf(H.room), now = api.now(), seenTa = teamsOf(H.room.run)[i].ta;
    api.tx(roomPath('run/T/' + i), cur => {
      if (!cur) return cur;
      if (cur.done || cur.ta !== seenTa) return;
      if (!force && now < cur.ta + runSec(c, cur) * 1000) return;
      const m = arr(cur.mem).length || 1;
      cur.turn = (cur.turn + 1) % m; cur.ta = now + HD;
      return cur;
    }).catch(() => { });
  }
  function tick() {
    const r = H.room; if (!r || r.status !== 'play' || !r.run) return;
    const c = cfgOf(r), now = api.now(), players = r.players || {};
    teamsOf(r.run).forEach((t, i) => {
      if (t.done || now < t.ta) return;
      if (now >= t.ta + runSec(c, t) * 1000 + 300) return advance(i);
      // 각자 접속: 지금 주자 기기가 끊겼으면(3초) 다음 주자로
      if (c.mode === 'each') { const m = arr(t.mem)[t.turn]; const p = m && m.u ? players[m.u] : null; if (m && m.u && (!p || p.on === false) && now > t.ta + 3000) advance(i, true); }
    });
    // 각자 접속: 경기 중 새로 들어온 학생은 그 모둠 주자 맨 뒤에
    if (c.mode === 'each') Object.entries(players).forEach(([u, p]) => {
      const t = teamsOf(r.run)[p.t]; if (!t || t.done || arr(t.mem).some(m => m.u === u)) return;
      api.tx(roomPath('run/T/' + p.t + '/mem'), mem => { mem = arr(mem); if (mem.some(m => m.u === u)) return; mem.push(Object.assign({ u, n: p.n }, p.ez ? { ez: 1 } : {})); return mem; }).catch(() => { });
    });
    // 모두 끝났으면 결과로
    if (!ended && teamsOf(r.run).length && teamsOf(r.run).every(t => teamFinished(t, c))) { ended = true; if (c.sg) setTimeout(startReveal, 1500); else setTimeout(() => finish(false), 1800); }
  }
  async function finish(forced) {
    const r = H.room; if (!r || r.status !== 'play') return;
    await api.update(roomPath(), { status: 'end', 'run/end': api.now(), 'run/forced': !!forced });
  }
  H.draw = draw;
  draw();
  H.timers.push(setInterval(() => { draw(); tick(); if (isDemo()) DEMO.botTick(api, H.code, H.room); }, 250));
}

/* ================= ④ 결과 ================= */
function resultScreen() {
  screen('result');
  const api = H.api, r = H.room, c = cfgOf(r), rows = results(r), teams = arr(r.teams), n = teams.length;
  const S = S3();
  if (S) {
    const top = rows.filter(x => x.rank <= 3).slice(0, 3).map(x => ({ t: x.t, r: x.rank, s: x.total }));
    const rest = rows.filter(x => !top.some(y => y.t === x.t)).map(x => ({ t: x.t, r: x.rank, s: x.total }));
    S.podium(teams.map(t => t.n), top, rest);
  }
  sfx.fanfare(); confetti();
  const head = header('🏆 결과', r.label || '', H.code);
  const tbl = h('table', { class: 'res' },
    h('thead', {}, h('tr', {}, h('th', {}, '순위'), h('th', {}, '모둠'), h('th', {}, '정답'), h('th', {}, '시간 가점'), c.sg ? h('th', {}, '자가 채점') : null, feverOn(c) ? h('th', {}, '🔥 피버') : null, h('th', {}, '합계'))),
    h('tbody', {}, rows.map(x => h('tr', { style: { '--c': teamColor(x.t, n) } },
      h('td', { class: 'rk' }, x.rank === 1 ? '🥇' : x.rank === 2 ? '🥈' : x.rank === 3 ? '🥉' : x.rank + '등'),
      h('td', {}, h('b', { class: 'tchip' }, x.name), h('button', { class: 'link', onclick: () => review(x.t) }, '답 보기')),
      h('td', {}, `${x.ok}/${x.N} × ${c.pt} = `, h('b', {}, x.base)),
      h('td', {}, x.fr ? `${x.fr}번째 완주 ` : '못 끝냄 ', h('b', {}, '+' + x.bonus)),
      c.sg ? h('td', {}, `맞음 ${x.m} · 틀림 ${x.w} `, h('b', { class: x.self < 0 ? 'neg' : '' }, (x.self >= 0 ? '+' : '') + x.self)) : null,
      feverOn(c) ? h('td', {}, `🔥 ${x.fvMade}번 · ⬇ ${x.fvDrop}칸 `, h('b', { class: x.fvLoss ? 'neg' : '' }, x.fvLoss ? '−' + x.fvLoss : '0')) : null,
      h('td', { class: 'tot' }, x.total)))));
  const mklBtn = r.cls ? h('button', { class: 'btn gold', onclick: mklOpen }, r.mklSent ? '💰 MKL 보냄' : '💰 MKL 주기') : null;
  app.append(head, h('div', { class: 'result' }, h('div', { class: 'panel' }, tbl,
    h('p', { class: 'hint' }, `정답 1개 ${c.pt}점 · 먼저 다 푼 순서로 시간 가점(1등 ${c.tb})` + (c.sg ? ` · 자가 채점 판단이 맞으면 +${c.sOk}, 틀리면 −${c.sBad}` : '') + (feverOn(c) ? ` · 🔥 다른 모둠 ${c.fvN}연속 정답마다 반 칸(만점의 5%) −${rungPts(arr(r.qs).length, c.pt)}` : '')),
    h('div', { class: 'row c' }, mklBtn,
      h('button', { class: 'btn pri', onclick: again }, '🔁 같은 모둠·새 문제로 한 판 더'),
      h('button', { class: 'btn', onclick: async () => { if (await ask('처음 화면으로 갈까요? (방이 닫혀요)')) { await api.remove(roomPath()); store('rl_host_room', null); } } }, '🏠 처음으로')))));
  H.draw = () => { if (mklBtn) mklBtn.textContent = H.room.mklSent ? '💰 MKL 보냄' : '💰 MKL 주기'; };

  function review(ti) {
    const t = teamsOf(r.run)[ti], qs = arr(r.qs), A = t.a || {}, G = t.g || {};
    modal(`📋 ${teams[ti].n} 답 보기`, h('ol', { class: 'rev' }, arr(t.ord).map((qi, k) => {
      const a = A[k], q = qs[qi];
      return h('li', { class: a ? (a.ok ? 'ok' : 'no') : 'skip' }, h('div', { class: 'rq', html: q.t }),
        h('div', {}, a ? (a.ok ? '✅ ' : '❌ ') : '⬜ ', h('span', {}, a ? (a.v === '' ? '(패스)' : a.v) : '(못 품)'), a && a.h ? ' 💡' : '', a && !a.ok ? h('b', { class: 'ans' }, ' → ' + q.a) : null,
          c.sg && G[k] != null ? h('span', { class: 'sg' }, ` · 우리 채점 ${G[k] ? 'O' : 'X'}${!!G[k] === !!(a && a.ok) ? ' 👍' : ' 🙈'}`) : null,
          a ? h('span', { class: 'who' }, ' · ' + ((arr(t.mem)[a.m] || {}).n || '')) : null));
    })));
  }
  async function again() {
    const qs = await build(H.sel, H.nq).catch(() => null);
    if (!qs || !qs.length) return toast('문제를 다시 만들지 못했어요');
    await api.update(roomPath(), { status: 'lobby', run: null, res: null, qs, mklSent: null });
  }
  function mklOpen() {
    const cls = r.cls || {}, rk = {}; rows.forEach(x => { rk[x.t] = x; });
    const players = r.players || {}, joined = new Set(Object.values(players).map(p => p.hs).filter(Boolean));
    const plan = Object.entries(cls).filter(([sid]) => c.mode === 'rep' || joined.has(sid)).map(([sid, m]) => {
      const x = rk[m.t]; if (!x) return null;
      const b = x.total > 0 ? MKL.rankBonus(x.rank, rows.length) : 0;
      return { sid, n: m.n, t: m.t, team: x.name, amt: MKL.MKL_RULE.join + b, why: '참가 1' + (b ? ` · ${x.rank}등 +${b}` : '') };
    }).filter(Boolean).sort((a, b) => b.amt - a.amt || a.t - b.t);
    if (!plan.length) return toast('체크보드 명단에서 이름을 고르고 들어온 학생이 없어요');
    const inputs = [], cells = [];
    const body = h('div', { class: 'mkl' }, h('p', { class: 'hint' }, `참가 ${MKL.MKL_RULE.join} · 1등 모둠 +${MKL.MKL_RULE.first} · 2등 +${MKL.MKL_RULE.second} · 3등 +${MKL.MKL_RULE.third} (꼴찌 모둠·0점은 순위 보너스 없음). 숫자를 고칠 수 있어요. 오늘 상한을 넘는 만큼은 체크보드가 덜 줘요.` + (r.mklSent ? ' ⚠️ 이미 보낸 경기예요 — 다시 보내도 받은 친구는 "이미 받음".' : '') + (c.mode === 'rep' ? ' 대표 기기 방식이라 모둠원 모두가 나와요 — 결석한 친구는 0으로.' : '')),
      h('div', { class: 'mkl-rows' }, plan.map(p => {
        const inp = h('input', { type: 'number', min: 0, max: 5, value: p.amt, class: 'num' }), res = h('span', { class: 'mres' });
        inputs.push(inp); cells.push(res);
        return h('div', { class: 'mrow', style: { '--c': teamColor(p.t, n) } }, h('span', { class: 'tchip' }, p.team), h('b', {}, p.n), h('small', {}, p.why),
          h('button', { class: 'link', onclick: () => { inp.value = 0; } }, '결석 0'), inp, res);
      })));
    let busy = false;
    modal('💰 MKL 주기', body, [{ label: '닫기' }, { label: '체크보드로 보내기', kind: 'pri', keep: true, fn: async () => {
      if (busy) return; busy = true;
      const ref = `relay:${H.code}:${r.run.at}`, why = `🪜 이어달리기 ${rows.length}모둠`.slice(0, 40);
      let okN = 0, sum = 0;
      for (let k = 0; k < plan.length; k++) {
        const amt = Math.max(0, Math.min(5, Math.floor(+inputs[k].value || 0)));
        if (!amt) { cells[k].textContent = '—'; continue; }
        const res = await MKL.give(plan[k].sid, amt, why, ref);
        cells[k].textContent = res.reason === 'ok' ? '✅ +' + res.got : res.reason === 'dup' ? '이미 받음' : res.reason === 'cap' ? '오늘 상한' : res.reason === 'off' ? '꺼짐' : '❌';
        if (res.reason === 'off' && k === 0) toast('체크보드 💰 MKL → 앱 상한에 "🪜 이어달리기(relay)"가 켜져 있어야 해요.', 5000);
        if (res.reason === 'ok') { okN++; sum += res.got; }
      }
      api.set(roomPath('mklSent'), true).catch(() => { });
      toast(`보냈어요: ${okN}명 · ${sum} MKL`); busy = false;
    } }]);
  }
}

/* ================= 작은 화면 조각 ================= */
function header(title, sub, code) {
  return h('header', { class: 'hd' }, h('div', { class: 'hd-left' }, h('h1', {}, title), sub ? h('span', { class: 'hd-sub' }, sub) : null),
    h('div', { class: 'hd-right' }, code ? h('span', { class: 'code-pill' }, '방 ', h('b', {}, code)) : null));
}
function stepper(label, val, min, max, onChange, step = 1) {
  const num = h('b', { class: 'st-v' }, val);
  const set = v => { val = Math.max(min, Math.min(max, v)); num.textContent = val; onChange(val); };
  return h('div', { class: 'stepper' }, h('span', {}, label), h('div', { class: 'st-c' }, h('button', { class: 'btn icon', onclick: () => set(val - step) }, '−'), num, h('button', { class: 'btn icon', onclick: () => set(val + step) }, '+')));
}
function seg(label, val, opts, onChange) {
  return h('div', { class: 'seg-row' }, h('span', { class: 'seg-l' }, label), h('div', { class: 'seg' }, opts.map(([v, t, tip]) => h('button', { class: 'seg-b' + (val === v ? ' on' : ''), title: tip, onclick: () => onChange(v) }, t, h('small', {}, tip)))));
}
function toggle(label, val, onChange, tip) {
  return h('label', { class: 'tog' }, h('input', { type: 'checkbox', checked: val, onchange: e => onChange(e.target.checked) }), h('span', { class: 'tog-s' }), h('span', {}, label, tip ? h('small', {}, tip) : null));
}

boot();

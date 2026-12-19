// 문제 범위 고르기 + 문제 만들기 (진행 화면 전용)
//   🔢 수학 드릴  : wonri-engine(원리 원정대 엔진) 단원 드릴 생성기 — 숫자는 엔진이 날마다 새로 만든다
//   📖 어휘 빈칸  : data/vocab.js (초1~6)
//   🏛 사회·역사  : data/social.js (초3~6)
//   🧠 상식 퀴즈  : data/quiz.js (이어말하기 한 글자씩과 같은 문제)
//   🔔 골든벨 문제 : 골든벨 문제은행을 함께 씀 — 기본 문제(../goldenbell/data/questions.js) + 골든벨 진행 화면에서 선생님이 올린 문제
//                   (골든벨 Firebase 의 practice/{custom, alts} 사본 — 골든벨 [📚 문제은행] '혼자 연습에 내 문제도 열기'가 켜져 있을 때)
//   ✏️ 내 문제    : 선생님이 만든 세트(이 기기 localStorage)
// 모든 문제는 같은 '표준 모양'으로 바뀐다: { t: 문제 HTML, a: 정답, x?: 인정 답안[], o?: 보기[], v?: 그림 HTML, h?: 초성 힌트, k: 'm'|'v'|'s'|'g'|'c'|'ox', u: 단원 이름 }
import { VOCAB } from './data/vocab.js';
import { SOCIAL } from './data/social.js';
import { QUIZ_SETS } from './data/quiz.js';
import { shuffle, esc, store } from './util.js';
import { configFromCode } from './fb.js';
import { normText, chosung } from './check.js';

export const SUBJECTS = [
  { id: 'math', icon: '🔢', name: '수학 드릴', grades: [1, 2, 3, 4, 5, 6], note: '원리 원정대 엔진 단원 드릴 · 할 때마다 새 숫자' },
  { id: 'voca', icon: '📖', name: '어휘 빈칸', grades: [1, 2, 3, 4, 5, 6], note: '뜻을 읽고 빈칸에 알맞은 낱말 쓰기' },
  { id: 'soc', icon: '🏛', name: '사회·역사', grades: [3, 4, 5, 6], note: '단답형 · 5학년 2학기 역사는 🔔 골든벨 문제 칸에' },
  { id: 'quiz', icon: '🧠', name: '상식 퀴즈', grades: [], note: '음식·나라·역사·과학·수학·우리말·사자성어·예체능·영어 — 이어말하기와 같은 문제' },
  { id: 'gb', icon: '🔔', name: '골든벨 문제', grades: [], note: '골든벨 문제은행 그대로 — 기본 문제 + 골든벨에서 선생님이 올린 문제' },
  { id: 'my', icon: '✏️', name: '내 문제', grades: [], note: '직접 만든 세트 (엑셀 두 칸 붙여넣기)' },
];
const GB_SUBNAME = { '1-1': '선사 시대와 고조선', '1-2': '고대 사람들의 생각과 생활', '1-3': '고려 사회와 사람들의 생활', '2-1': '유교 문화와 조선 사회', '2-2': '조선 후기 사회 변화', '3-1': '식민 통치와 저항', '3-2': '8·15 광복과 6·25 전쟁' };

/* ---------- 원리 원정대 엔진 ---------- */
let E = null, eBase = '';
export async function engine() {
  if (E) return E;
  const urls = [new URL('../../wonri-engine/v1/', import.meta.url).href, 'https://isbg9493-pixel.github.io/wonri-engine/v1/'];
  let last = null;
  for (const u of urls) {
    try { const m = await import(u + 'index.js'); await m.init(); E = m; eBase = u; break; } catch (e) { last = e; }
  }
  if (!E) throw last || new Error('ENGINE');
  if (!document.querySelector('link[data-wq]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = eBase + 'render/q.css'; l.dataset.wq = '1'; document.head.append(l); }
  return E;
}
export const engineBase = () => eBase;

/* ---------- 🔔 골든벨 문제은행 함께 쓰기 ---------- */
// 골든벨 bank.js 와 같은 방법으로 합친다: 기본 문제 → 선생님이 고친 문제(같은 ID)가 있으면 그것 / 지운 표시(del)면 뺌 → 선생님이 올린 문제 더함 → 추가 인정 답안
const GB_FB_FALLBACK = 'AIzaSyDqXbrvfwHuL4nmM_wwya_tsplb_OeiPZQ.goldenbell-2633f.asia-southeast1';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
let GB = null, GBP = null;
export const gbInfo = { base: 0, custom: 0, fb: '' };   // 화면 안내용: 기본 문제 수 · 선생님 문제 수 · 연결 상태(ok|off|fail)
const splitAlts = v => String(v == null ? '' : v).split(/[,，]/).map(s => s.trim()).filter(Boolean);
const safeImg = v => { const s = String(v || '').trim(); return /^(https:\/\/|data:image\/)/i.test(s) ? s : ''; };
function gbRow(r) {
  const g = i => (r[i] == null ? '' : String(r[i]).trim());
  return { id: g(0), sub: g(1), les: g(2), diff: g(4), type: g(5), q: g(6), ch: [g(7), g(8), g(9), g(10)], a: g(11), alts: splitAlts(g(12)), use: g(15).toUpperCase() !== 'N', subj: g(16) || '사회', cat: g(17), img: safeImg(g(18)) };
}
function gbCustom(c, k) {
  const ch = (Array.isArray(c.ch) ? c.ch : c.ch && typeof c.ch === 'object' ? Object.keys(c.ch).sort().map(x => c.ch[x]) : []).map(x => String(x == null ? '' : x)).concat(['', '', '', '']).slice(0, 4);
  return { id: c.id || k, sub: String(c.sub || ''), les: String(c.les || ''), diff: c.diff || '', type: c.type, q: String(c.q || ''), ch, a: String(c.a == null ? '' : c.a), alts: splitAlts(c.alts), use: c.use !== false, subj: c.subj || '사회', cat: c.cat || '', img: safeImg(c.img) };
}
const gbValid = x => x.use && x.q && x.a && ['OX', '객관식', '단답'].includes(x.type) && (x.type !== '객관식' || x.ch.filter(Boolean).length >= 2);
async function gbBase() {
  for (const u of [new URL('../../goldenbell/data/questions.js', import.meta.url).href, 'https://isbg9493-pixel.github.io/goldenbell/data/questions.js']) {
    try {
      const r = await fetch(u); if (!r.ok) continue;
      const w = {}; new Function('window', await r.text())(w);
      if (Array.isArray(w.QBANK)) return w.QBANK;
    } catch (e) { /* 다음 주소 */ }
  }
  return [];
}
// 골든벨 Firebase 에서 선생님이 열어 둔 문제 사본(practice) 읽기 — 두 번째 Firebase 앱으로 익명 로그인. 6초 안에 안 되면 기본 문제만
async function gbPractice() {
  if (GBP) return GBP;
  let code = GB_FB_FALLBACK;
  try { const t = await (await fetch(new URL('../../goldenbell/js/config.js', import.meta.url).href)).text(); const m = t.match(/DEFAULT_FB\s*=\s*['"]([^'"]+)['"]/); if (m && configFromCode(m[1])) code = m[1]; } catch (e) { }
  const cfg = configFromCode(code);
  const job = (async () => {
    const [{ initializeApp, getApps }, { getAuth, signInAnonymously }, { getDatabase, ref, get }] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
    const app = getApps().find(a => a.name === 'gb-share') || initializeApp(cfg, 'gb-share');
    const auth = getAuth(app); if (!auth.currentUser) await signInAnonymously(auth);
    const snap = await get(ref(getDatabase(app), 'practice'));
    return snap.val() || {};
  })();
  try { GBP = await Promise.race([job, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 6000))]); gbInfo.fb = GBP.custom ? 'ok' : 'off'; }
  catch (e) { console.warn('[relay] 골든벨 선생님 문제 못 읽음', e); GBP = {}; gbInfo.fb = 'fail'; }
  return GBP;
}
export function gbReset() { GB = null; GBP = null; }
async function goldenbell() {
  if (GB) return GB;
  const [rows, p] = await Promise.all([gbBase(), gbPractice()]);
  const custom = p.custom || {}, byId = {}, list = [], cus = {};
  Object.keys(custom).forEach(k => { if (custom[k]) cus[custom[k].id || k] = k; });
  let nBase = 0, nCus = 0;
  rows.forEach(r => {
    const x = gbRow(r); if (!x.id && !x.q) return;
    if (cus[x.id]) return;                 // 선생님이 고치거나 지운 기본 문제 → 아래에서 고친 것만 들어감
    if (gbValid(x) && !byId[x.id]) { byId[x.id] = x; list.push(x); nBase++; }
  });
  Object.keys(custom).forEach(k => {
    const c = custom[k]; if (!c || c.del) return;
    const x = gbCustom(c, k);
    if (gbValid(x) && !byId[x.id]) { byId[x.id] = x; list.push(x); nCus++; }
  });
  Object.entries(p.alts || {}).forEach(([id, v]) => { const x = byId[id]; if (x) splitAlts(v).forEach(a => { if (!x.alts.includes(a)) x.alts.push(a); }); });
  gbInfo.base = nBase; gbInfo.custom = nCus;
  GB = list.map(x => Object.assign(x, { gk: x.subj + (x.cat ? ' · ' + x.cat : '') }));
  return GB;
}
// 단원 id 는 Firebase 키로도 쓰이므로(문제 범위 이름표) 금지 글자를 피해 인코딩
const enc = s => encodeURIComponent(s).replace(/\./g, '%2E');
const dec = s => decodeURIComponent(s);
const cmpKo = (a, b) => String(a).localeCompare(String(b), 'ko', { numeric: true });
const gbSubName = x => (x.subj === '사회' && x.cat === '역사퀴즈' && GB_SUBNAME[x.sub] ? `${x.sub} ${GB_SUBNAME[x.sub]}` : x.sub || '(소단원 없음)');

/* ---------- 내 문제 세트 ---------- */
const MY = 'rl_sets';
export function mySets() { try { return JSON.parse(store(MY) || '[]'); } catch (e) { return []; } }
export function saveMySets(list) { store(MY, JSON.stringify(list)); }
// 한 줄에 '문제 | 정답 | 인정답안(쉼표)' (탭도 됨)
export function parseLines(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const p = (l.includes('\t') ? l.split('\t') : l.split('|')).map(s => s.trim());
    if (p.length < 2 || !p[0] || !p[1]) return null;
    const it = { q: p[0], a: p[1] };
    if (p[2]) it.x = p[2].split(/[,，]/).map(s => s.trim()).filter(Boolean);
    return it;
  }).filter(Boolean);
}
export const toLines = items => items.map(it => [it.q, it.a, (it.x || []).join(', ')].filter((v, i) => i < 2 || v).join(' | ')).join('\n');

/* ---------- 단원 목록 ---------- */
// → [{ id, term, name, n?, parts?:[{id, name, n}] }]   (n 없음 = 무한히 만들 수 있음)
export async function listUnits(subject, grade) {
  if (subject === 'math') {
    const M = await engine();
    const g = await M.listUnits('e' + grade);
    return Object.entries(g.terms).flatMap(([term, us]) => us.map(u => ({ id: 'm:' + u.id, term: +term, name: u.title })));
  }
  if (subject === 'voca') return (VOCAB[grade] || []).map(s => ({ id: 'v:' + grade + ':' + s.id, term: s.term, name: s.name, n: s.items.length }));
  if (subject === 'soc') {
    return (SOCIAL[grade] || []).map(s => ({ id: 's:' + grade + ':' + s.id, term: s.term, name: s.name, n: s.items.length }));
  }
  if (subject === 'quiz') return QUIZ_SETS.map(st => ({ id: 'q:' + st.id, term: '🧠 상식 퀴즈', name: `${st.icon} ${st.name}`, n: st.items.length, pl: `상식 퀴즈 ${st.name}` }));
  if (subject === 'gb') {
    // 과목·분류(묶음) → 소단원(단원) → 차시(조각). term = 묶음 이름(문자)
    const rows = await goldenbell(), G = {};
    rows.forEach(x => { const g = G[x.gk] || (G[x.gk] = {}), u = g[x.sub] || (g[x.sub] = { x, les: {} }); u.les[x.les] = (u.les[x.les] || 0) + 1; });
    const out = [];
    Object.keys(G).sort((a, b) => (a === '사회 · 역사퀴즈' ? -1 : b === '사회 · 역사퀴즈' ? 1 : cmpKo(a, b))).forEach(gk => {
      Object.keys(G[gk]).sort(cmpKo).forEach(sub => {
        const u = G[gk][sub], base = 'b:' + enc(gk) + '|' + enc(sub), name = gbSubName(u.x);
        const parts = Object.keys(u.les).sort(cmpKo).map(les => ({ id: base + '|' + enc(les), name: les || '(차시 없음)', n: u.les[les] }));
        out.push({ id: base, term: '🔔 ' + gk, name, n: parts.reduce((a, p) => a + p.n, 0), parts: parts.length > 1 ? parts : [], pl: `${gk} ${name}` });
      });
    });
    return out;
  }
  if (subject === 'my') return mySets().map(s => ({ id: 'c:' + s.id, term: 0, name: s.title, n: s.items.length, sub: s.sub || '' }));
  return [];
}

/* ---------- 문제 만들기 ---------- */
const blankHTML = s => esc(s).replace(/\(\s*\)/g, '<span class="blank">(&nbsp;&nbsp;&nbsp;&nbsp;)</span>');
// 같은 묶음의 다른 정답으로 보기 3개 + 정답 (글 문제용)
function choicesFrom(a, pool) {
  const seen = new Set([normText(a)]), out = [];
  for (const x of shuffle(pool)) { const k = normText(x); if (!k || seen.has(k)) continue; seen.add(k); out.push(x); if (out.length >= 3) break; }
  return out.length >= 1 ? shuffle([a, ...out]) : null;
}
function fromItem(it, pool, k, unitName) {
  const q = { t: blankHTML(it.q), a: String(it.a), k, u: unitName, h: chosung(it.a) };
  if (it.x && it.x.length) q.x = it.x.map(String);
  const o = choicesFrom(q.a, pool); if (o) q.o = o;
  return q;
}
function fromGB(r, poolAns, unitName) {
  const q = { t: esc(r.q) + (r.img ? `<div class="qimg"><img src="${esc(r.img)}" alt=""></div>` : ''), k: 'g', u: unitName };
  if (r.type === 'OX') { q.a = /^x$/i.test(r.a) ? 'X' : 'O'; q.o = ['O', 'X']; q.k = 'ox'; }
  else if (r.type === '객관식') {
    const ch = r.ch.filter(Boolean), i = parseInt(r.a, 10);
    q.a = ch[i - 1] != null ? ch[i - 1] : r.a; q.o = ch.length >= 2 ? ch : null; if (!q.o) delete q.o;
  } else { q.a = r.a; if (r.alts.length) q.x = r.alts; q.h = chosung(r.a); const o = choicesFrom(r.a, poolAns); if (o) q.o = o; }
  return q;
}

// 고른 단원들에서 고르게 n문제. sel = [단원 id 또는 'g:소단원|차시' 조각 id]
export async function build(sel, n) {
  const srcs = [];
  for (const id of sel) {
    const [kind] = id.split(':');
    if (kind === 'm') {
      const M = await engine(); const uid = id.slice(2); const u = await M.getUnit(uid);
      srcs.push({ cap: Infinity, take: k => mathQs(M, u, k) });
    } else if (kind === 'v' || kind === 's') {
      const [, g, sid] = id.split(':'); const set = ((kind === 'v' ? VOCAB : SOCIAL)[g] || []).find(s => s.id === sid);
      if (!set) continue;
      const pool = set.items.map(x => x.a), its = shuffle(set.items);
      srcs.push({ cap: its.length, take: k => its.splice(0, k).map(it => fromItem(it, pool, kind, `${g}학년 ${set.name}`)) });
    } else if (kind === 'g' || kind === 'b') {
      // b: 묶음|소단원(|차시) · g: 예전 방(5학년 역사 소단원|차시) — 같은 골든벨 문제은행
      const rows = await goldenbell(); const key = id.slice(2);
      let gk, sub, les;
      if (kind === 'b') [gk, sub, les] = key.split('|').map(dec); else { gk = '사회 · 역사퀴즈'; [sub, les] = key.split('|'); }
      const mine = shuffle(rows.filter(r => r.gk === gk && r.sub === sub && (les == null || r.les === les)));
      const poolAns = rows.filter(r => r.gk === gk && r.sub === sub && r.type === '단답').map(r => r.a);
      const un = mine[0] ? `${gbSubName(mine[0])}${les ? ' ' + les : ''}` : sub;
      srcs.push({ cap: mine.length, take: k => mine.splice(0, k).map(r => fromGB(r, poolAns, un)) });
    } else if (kind === 'q') {
      const st = QUIZ_SETS.find(x => x.id === id.slice(2)); if (!st) continue;
      const pool = st.items.map(x => x.a), its = shuffle(st.items);
      srcs.push({ cap: its.length, take: k => its.splice(0, k).map(it => fromItem(it, pool, 'c', `상식 퀴즈 ${st.name}`)) });
    } else if (kind === 'c') {
      const set = mySets().find(s => s.id === id.slice(2)); if (!set) continue;
      const pool = set.items.map(x => x.a), its = shuffle(set.items);
      srcs.push({ cap: its.length, take: k => its.splice(0, k).map(it => fromItem(it, pool, 'c', set.title)) });
    }
  }
  if (!srcs.length) return [];
  // 단원마다 고르게 나누기 (모자란 단원 몫은 다른 단원으로)
  const want = srcs.map(() => 0); let left = n, guard = 0;
  while (left > 0 && guard++ < n * srcs.length + 10) {
    let moved = false;
    for (let i = 0; i < srcs.length && left > 0; i++) if (want[i] < srcs[i].cap) { want[i]++; left--; moved = true; }
    if (!moved) break;
  }
  const out = [];
  for (let i = 0; i < srcs.length; i++) if (want[i]) out.push(...(await srcs[i].take(want[i])));
  return shuffle(out).slice(0, n);
}

function mathQs(M, u, k) {
  const types = (u.drill && u.drill.types) || [];
  if (!types.length) return [];
  const out = [], seen = new Set(); let guard = 0;
  while (out.length < k && guard++ < 6) {
    for (const q of M.genSet(types, Math.max(k - out.length, 4))) {
      const key = q.text + '|' + q.answer; if (seen.has(key)) continue; seen.add(key);
      out.push({ t: q.text, a: String(q.answer), o: q.options && q.options.length ? q.options.map(o => String(o.v)) : undefined, v: q.visual || '', k: 'm', u: u.title });
      if (out.length >= k) break;
    }
  }
  return out.map(q => { if (!q.o) delete q.o; if (!q.v) delete q.v; return q; });
}

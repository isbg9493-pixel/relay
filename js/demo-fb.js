// 🤖 체험 모드용 가짜 Firebase — 이 탭 안에서만 도는 메모리 저장소 (?demo=1). 실제 SDK 와 같은 이름의 함수만 흉내 낸다.
// 🎮 혼자 하기(solo.html — 진행 화면과 내 화면이 한 페이지의 두 칸)면 맨 위 창의 저장소를 같이 쓴다
const SOLO = /[?&]solo=1/.test(location.search);
let TOP = window; if (SOLO) { try { if (window.top.location.href) TOP = window.top; } catch (e) { } }
// 👀 몰래 보기 새 창(draw/peek.html?demo=1&peek=1)은 연 창의 저장소를 같이 본다
if (/[?&]peek=1/.test(location.search) && window.opener) { try { const o = window.opener; TOP = o.top.__FAKEDB ? o.top : o; } catch (e) { } }
const DB = TOP.__FAKEDB || (TOP.__FAKEDB = { root: {}, ls: [], seq: 0 });
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const parts = p => String(p || '').split('/').filter(Boolean);
function norm(v) { // 배열은 객체로, null/빈 것은 지움
  if (v === null || v === undefined) return undefined;
  if (typeof v !== 'object') return v;
  const o = {}; let any = false;
  for (const [k, x] of Object.entries(v)) { const y = norm(x); if (y !== undefined) { o[k] = y; any = true; } }
  return any ? o : undefined;
}
function toVal(v) { // 읽을 때 RTDB 처럼: 숫자 키가 절반 넘게 차 있으면 배열
  if (v === null || v === undefined) return null;
  if (typeof v !== 'object') return v;
  const ks = Object.keys(v);
  const ints = ks.every(k => /^(0|[1-9]\d*)$/.test(k));
  if (ints && ks.length) { const max = Math.max(...ks.map(Number)); if (ks.length * 2 > max + 1) { const a = []; for (let i = 0; i <= max; i++) a.push(v[i] === undefined ? null : toVal(v[i])); return a; } }
  const o = {}; for (const k of ks) o[k] = toVal(v[k]); return o;
}
function getAt(p) { let c = DB.root; for (const k of parts(p)) { if (c == null || typeof c !== 'object') return undefined; c = c[k]; } return c; }
function setAt(p, v) {
  const ks = parts(p); if (!ks.length) { DB.root = norm(v) || {}; return; }
  let c = DB.root; for (let i = 0; i < ks.length - 1; i++) { if (c[ks[i]] == null || typeof c[ks[i]] !== 'object') c[ks[i]] = {}; c = c[ks[i]]; }
  const nv = norm(clone(v)); if (nv === undefined) delete c[ks[ks.length - 1]]; else c[ks[ks.length - 1]] = nv;
  // 빈 부모 정리
  for (let i = ks.length - 1; i > 0; i--) { const par = getAt(ks.slice(0, i).join('/')); if (par && typeof par === 'object' && !Object.keys(par).length) setAt(ks.slice(0, i).join('/'), null); else break; }
}
function notify() {
  setTimeout(() => { for (const l of DB.ls.slice()) { if (l.dead) continue; try { if (l.win && l.win.closed) continue; } catch (e) { } const v = l.path.startsWith('.info') ? (l.path.includes('Offset') ? 0 : true) : toVal(clone(getAt(l.path))); const s = JSON.stringify(v); if (s === l.last) continue; l.last = s; try { l.cb({ val: () => clone(v) }); } catch (e) { console.error(e); } } }, 0);
}
export const _db = DB;
// --- app
const APPS = (TOP.__FAKEAPPS = TOP.__FAKEAPPS || []);
export function initializeApp(options, name = '[DEFAULT]') { const a = { options, name }; return a; }
export function getApps() { return []; }
export async function deleteApp() { }
// --- auth
const uid = SOLO && !/host\.html/.test(location.pathname) ? 'demo-me' : 'demo-host';   // 혼자 하기: 내 화면(학생)은 진행 화면과 다른 사람
const user = { uid, getIdToken: async () => 'tok' };
export function getAuth(app) { return { app }; }
export function onAuthStateChanged(auth, cb) { setTimeout(() => cb(user), 0); return () => { }; }
export async function signInAnonymously() { return { user }; }
// --- database
export function getDatabase(app) { return { app }; }
export function ref(db, path) { return { path: path || '' }; }
export function onValue(r, cb, err) { const l = { path: r.path, cb, last: undefined, win: window }; DB.ls.push(l); notify(); return () => { l.dead = true; }; }
export async function get(r) { const v = r.path.startsWith('.info') ? 0 : toVal(clone(getAt(r.path))); return { val: () => clone(v) }; }
export async function set(r, v) { setAt(r.path, v); notify(); }
export async function update(r, o) { for (const [k, v] of Object.entries(o)) setAt((r.path ? r.path + '/' : '') + k, v); notify(); }
export async function remove(r) { setAt(r.path, null); notify(); }
export async function runTransaction(r, fn) {
  const cur = toVal(clone(getAt(r.path)));
  const nv = fn(clone(cur));
  if (nv === undefined) return { committed: false, snapshot: { val: () => cur } };
  setAt(r.path, nv); notify();
  return { committed: true, snapshot: { val: () => toVal(clone(getAt(r.path))) } };
}
export function onDisconnect(r) { return { set: async () => { }, cancel: async () => { } }; }

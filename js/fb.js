// Firebase 연결 (모듈) — 연결 코드(apiKey.projectId.region) 하나로 연다. 다른 파일은 connect()가 돌려준 api 만 쓴다.
// 코드 찾는 순서: 주소 ?fb= → 이 기기 저장(rl_fb) → js/config.js 의 DEFAULT_FB
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const KEY = 'rl_fb';

export function configFromCode(code) {
  const p = String(code || '').trim().split('.');
  if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
  const [apiKey, projectId, region] = p;
  const databaseURL = region === 'us-central1'
    ? 'https://' + projectId + '-default-rtdb.firebaseio.com'
    : 'https://' + projectId + '-default-rtdb.' + region + '.firebasedatabase.app';
  return { apiKey, authDomain: projectId + '.firebaseapp.com', projectId, databaseURL };
}

export function findCode() {
  const q = new URLSearchParams(location.search).get('fb');
  if (q && configFromCode(q)) { try { localStorage.setItem(KEY, q); } catch (e) { } return q; }
  let s = ''; try { s = localStorage.getItem(KEY) || ''; } catch (e) { }
  if (configFromCode(s)) return s;
  const d = window.DEFAULT_FB || '';
  return configFromCode(d) ? d : '';
}
export function saveCode(code) { try { localStorage.setItem(KEY, code); } catch (e) { } }

let ready = null;
export const isDemo = () => !!window.FORCE_DEMO || /[?&]demo=1/.test(location.search);
export function connect() {
  if (ready) return ready;
  const demo = isDemo();
  const code = demo ? 'demo.demo.asia-southeast1' : findCode();
  if (!code) return Promise.reject(new Error('NO_CODE'));
  ready = (async () => {
    const [A, Au, D] = demo ? await import('./demo-fb.js').then(m => [m, m, m]) : await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-database.js')]);
    const app = A.initializeApp(configFromCode(code));
    const auth = Au.getAuth(app);
    const user = await new Promise((res, rej) => {
      const off = Au.onAuthStateChanged(auth, u => { if (u) { off(); res(u); } });
      Au.signInAnonymously(auth).catch(e => { off(); rej(e); });
    });
    const db = D.getDatabase(app);
    const R = p => D.ref(db, p);
    let offset = 0;
    D.onValue(R('.info/serverTimeOffset'), s => { offset = Number(s.val()) || 0; });
    const api = {
      uid: user.uid, code,
      fbParam: code === (window.DEFAULT_FB || '') ? '' : code,
      now: () => Date.now() + offset,
      get: async p => (await D.get(R(p))).val(),
      set: (p, v) => D.set(R(p), v),
      update: (p, v) => D.update(R(p), v),
      remove: p => D.remove(R(p)),
      tx: (p, fn) => D.runTransaction(R(p), fn, { applyLocally: true }),
      on: (p, cb) => D.onValue(R(p), s => cb(s.val()), err => { console.warn('[fb]', p, err); }),
      onConn: cb => D.onValue(R('.info/connected'), s => cb(!!s.val())),
      onDisconnectSet: (p, v) => D.onDisconnect(R(p)).set(v),
      onDisconnectCancel: p => D.onDisconnect(R(p)).cancel(),
    };
    return api;
  })();
  ready.catch(() => { ready = null; });
  return ready;
}

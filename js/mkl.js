// 💰 MKL 학급 은행 연결 (MKL WORLD 허브 = 우리반 체크보드) — 진행 화면 전용
// 와글와글 팀게임 js/mkl.js 와 같은 규약 (엔진 = wonri-engine/v1/bank-client.js)
//  1) 체크보드에 '두 번째 앱'(mkl-hub-rl)으로 붙는다. 교사 비밀번호는 이 기기에서 한 번만.
//  2) 팀 만들기: 📋 체크보드 모둠 그대로(months/{기준 달}/groups, 모둠 안 번호 = 주자 순서) / 🎲 명단 무작위
//  3) 끝나면 [💰 MKL 주기] 계산표 → hub.teacherEarn(sid, 'relay', amt, why, 'relay:{방}:{판}') — 같은 판은 한 번만
// 학생 기기는 체크보드에 붙지 않는다(명단에서 이름만 고른다).
import { askText, toast, store } from './util.js';

export const MKL_APP = 'relay';
export const MKL_RULE = { join: 1, first: 3, second: 2, third: 1 };   // 참가 1 + 1·2·3등 팀 (꼴찌 팀은 순위 보너스 없음)
const M = { lib: null, hub: null, teacher: false };

async function lib() {
  if (M.lib) return M.lib;
  let last = null;
  for (const u of [new URL('../../wonri-engine/v1/', import.meta.url).href, 'https://isbg9493-pixel.github.io/wonri-engine/v1/']) {
    try { M.lib = await import(u + 'bank-client.js'); return M.lib; } catch (e) { last = e; }
  }
  throw last || new Error('ENGINE');
}

export async function connect() {
  if (M.hub && M.teacher) return true;
  try {
    const L = await lib();
    let code = store('rl_mkl_code') || window.MKL_HUB_DEFAULT || '';
    if (!L.configFromCode(code)) {
      code = (await askText('우리반 체크보드 연결 코드(apiKey.projectId.region)를 넣어 주세요.') || '').trim();
      if (!L.configFromCode(code)) return false;
    }
    M.hub = await L.connectHub(code, { name: 'mkl-hub-rl' });
    M.teacher = await M.hub.isTeacher();
    if (!M.teacher) {
      const pw = await askText('우리반 체크보드 [교사 비밀번호]를 넣어 주세요.\n(이 기기에서 한 번만 물어요)', { password: true });
      if (!pw) return false;
      M.teacher = await M.hub.teacherLogin(pw);
      if (!M.teacher) { toast('체크보드 교사 비밀번호가 달라요.'); return false; }
    }
    store('rl_mkl_code', code);
    return true;
  } catch (e) {
    console.warn('[mkl]', e);
    toast('체크보드에 연결하지 못했어요. 인터넷과 wonri-engine 저장소(Pages)를 확인해 주세요.');
    return false;
  }
}

// 체크보드 '누구나 읽기' 경로를 REST 로 (익명 토큰)
async function hubGet(path) {
  const tok = await M.hub.idToken();
  const r = await fetch(M.hub.dbURL + '/' + path + '.json?auth=' + encodeURIComponent(tok));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const clean = s => String(s || '').trim().slice(0, 12);
const thisMonth = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };

// 📋 체크보드 모둠 → { month, teams:[{n, mem:[{s, n}]}], left:[이름], all }
export async function loadGroups() {
  if (!(await connect())) return null;
  const [list, month0] = await Promise.all([M.hub.roster(), hubGet('meta/month').catch(() => null)]);
  const month = month0 || thisMonth(), names = {}, no = {};
  list.forEach(x => { names[x.sid] = x.name; no[x.sid] = x.no; });
  const g = (await hubGet('months/' + month + '/groups').catch(() => null)) || {};
  const teams = Object.keys(g).sort().map(gid => {
    const grp = g[gid] || {}, ids = Object.keys(grp.members || {}).filter(s => names[s]);
    const ord = String(grp.ord || '').split(',').filter(s => ids.includes(s));
    const rest = ids.filter(s => !ord.includes(s)).sort((a, b) => no[a] - no[b]);
    return { n: clean(grp.name || gid), mem: [...ord, ...rest].map(s => ({ s, n: clean(names[s]) })) };
  }).filter(t => t.mem.length);
  const inTeam = new Set(teams.flatMap(t => t.mem.map(m => m.s)));
  return { month, teams, left: list.filter(x => !inTeam.has(x.sid)).map(x => x.name), all: list.length };
}
// 🎲 명단을 n팀으로 무작위
export async function loadRandom(n) {
  if (!(await connect())) return null;
  const list = await M.hub.roster();
  n = Math.max(2, Math.min(8, n, list.length || 2));
  const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  const teams = Array.from({ length: n }, (_, k) => ({ n: (k + 1) + '모둠', mem: [] }));
  a.forEach((x, i) => teams[i % n].mem.push({ s: x.sid, n: clean(x.name) }));
  return { month: '', teams, left: [], all: list.length };
}

export function rankBonus(rank, nTeams) {
  if (!rank || rank >= nTeams) return 0;
  return rank === 1 ? MKL_RULE.first : rank === 2 ? MKL_RULE.second : rank === 3 ? MKL_RULE.third : 0;
}
// 한 명에게 적립 → {got, reason}
export async function give(sid, amt, why, ref) {
  if (!(await connect())) return { got: 0, reason: 'nologin' };
  try { return await M.hub.teacherEarn(sid, MKL_APP, amt, why, ref); } catch (e) { return { got: 0, reason: 'denied' }; }
}

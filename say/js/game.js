// 🗣️ 이어말하기 — 진행·학생이 같이 쓰는 규칙(차례·판정·점수). 여기만 고치면 양쪽이 같이 바뀐다.
// 놀이 두 가지
//  🧩 한 글자씩(syl): 모든 모둠이 같은 문제 → 모둠원마다 '몇 번째 글자'를 맡아 말없이 한 글자씩 → 모은 낱말이 정답이면 점수
//  🔤 주제 이어대기(chain): 같은 주제 → 모둠 안에서 차례대로 낱말 하나씩(정한 초 안에) → 시간을 넘기면 그 모둠은 끝. 낱말 수 + 오래 버틴 순서
import { normText } from '../../js/check.js';
import { inTopic } from './words.js';

export const DEFAULT_CFG = {
  kind: 'syl',       // syl = 한 글자씩 | chain = 주제 이어대기
  mode: 'each',      // each = 각자 아이패드 | rep = 모둠 아이패드 한 대를 넘김
  rounds: 4,         // 몇 판
  // 🧩 한 글자씩
  ssec: 25,          // 생각하고 쓰는 시간(초) — 모둠 아이패드 한 대면 글자마다 4초 더
  qsel: ['mix'],     // 문제 묶음(퀴즈 분류 키 · 'open' 아무 낱말 · 'mix' 전부)
  qcustom: '',       // 직접 쓴 문제 '문제|정답|다른 정답,…'
  pt: 10,            // 맞히면
  sb: 6,             // 빨리 맞힌 순서 가점(2등 ⅔ · 3등 ⅓)
  // 🔤 주제 이어대기
  csec: 10,          // 한 사람이 낱말을 대는 시간(초)
  lim: 90,           // 한 판 최대 시간(초) — 이때까지 버티면 모두 살아남음
  ctop: ['mix'],     // 주제 키들 또는 'mix'
  ccustom: '',       // 직접 쓴 주제(한 줄에 하나) — 목록이 없으면 낱말마다 선생님이 ⭕/❌
  wp: 2,             // 낱말 하나에
  cb: 6,             // 오래 버틴 순서 가점(1등 cb · 2등 ⅔ · 3등 ⅓)
  repN: 4,           // 모둠 아이패드 방식에서 이름을 안 쓴 모둠의 사람 수
};
export const HD = 1600;   // 이어대기에서 차례가 바뀔 때 넘겨주는 틈(ms)

export const arr = v => (Array.isArray(v) ? v.filter(x => x != null) : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]).filter(x => x != null) : []);
export const cfgOf = room => Object.assign({}, DEFAULT_CFG, (room && room.cfg) || {});
export const teamsOf = run => arr(run && run.T);
export function speedBonus(rank, sb) { return !rank ? 0 : Math.round(sb * (rank === 1 ? 1 : rank === 2 ? 2 / 3 : rank === 3 ? 1 / 3 : 0)); }
// 등수 매기기 (같은 점수 같은 등수)
export function ranked(vals) {
  const o = vals.map((v, i) => ({ t: i, v })).sort((a, b) => b.v - a.v || a.t - b.t);
  let r = 0, prev = null; o.forEach((x, k) => { if (prev === null || x.v !== prev) r = k + 1; x.rank = r; prev = x.v; });
  return o;
}

/* ================= 🧩 한 글자씩 ================= */
// 글자 칸 → 맡은 모둠원 번호. 사람이 많으면 판마다 다른 친구가 쉬고, 글자가 많으면 한 사람이 두 칸
export const slotsOf = (M, n, off = 0) => Array.from({ length: n }, (_, j) => (off + j) % Math.max(1, M));
export const sylSec = (c, n) => c.ssec + (c.mode === 'rep' ? 4 * n : 0);
export const ONE = /^[가-힣]$/;   // 한 칸에 한 글자(완성된 한글)
// 모둠이 모은 낱말 (빈칸은 □)
export const wordOf = (T, n) => Array.from({ length: n }, (_, j) => ((T && T.v && T.v[j]) || '□')).join('');
export const filled = (T, n) => Array.from({ length: n }, (_, j) => !!(T && T.v && T.v[j])).every(Boolean);
// 정답인가: 정해진 정답(다른 정답 포함) / 아무 낱말 문제면 그 주제 목록에 있는가
export function sylJudge(q, word) {
  if (!q || !word || word.includes('□')) return false;
  if (q.a) return [q.a].concat(arr(q.x)).some(a => normText(a) === normText(word));
  return q.tk ? inTopic(q.tk, word) : false;
}
// 선생님이 고친 판정(okT)이 있으면 그것을 따른다
export const sylOk = (T, q) => (T && T.okT != null ? !!T.okT : sylJudge(q, wordOf(T, q.n)));

/* ================= 🔤 주제 이어대기 ================= */
// 낱말 상태: ok = 목록에 있거나 선생님 ⭕ · q = 목록에 없음(❓ 일단 인정) · no = 선생님 ❌
export function wordState(T, i) {
  const x = T && T.x ? T.x[i] : null;
  if (x != null) return x ? 'ok' : 'no';
  const w = arr(T && T.ws)[i];
  return w && w.k ? 'ok' : 'q';
}
export const isDup = (T, v) => arr(T && T.ws).some(w => normText(w.v) === normText(v));
export const okWord = v => { const s = String(v || '').trim(); return s.length >= 1 && s.length <= 14 && /^[가-힣A-Za-z0-9 ]+$/.test(s) && /[가-힣A-Za-z]/.test(s); };
export const chainKnown = (tp, v) => (tp && tp.k ? inTopic(tp.k, v) : false);
// 이 모둠이 이번 판에 얻은 낱말 점수 (❌ 은 빼기)
export function chainWordPts(T, c) {
  let s = 0, n = 0; arr(T && T.ws).forEach((w, i) => { const st = wordState(T, i); if (st === 'no') s -= c.wp; else { s += c.wp; n++; } });
  return { s: Math.max(0, s), n };
}

/* ================= 판 점수 · 합계 ================= */
// 한 판 결과 → [{t, ok?, rank, pts, n?}]
export function roundScores(Hs, c) {
  const T = arr(Hs && Hs.T);
  if ((Hs && Hs.kind) === 'chain') {
    // 오래 버틴 순서: 안 끝난(살아남은) 모둠이 1등, 나머지는 늦게 끝난 순서. 낱말을 하나도 못 댄 모둠은 가점 없음
    const key = t => (t.out ? t.out : 9e15);
    const order = T.map((t, i) => [i, key(t)]).sort((a, b) => b[1] - a[1]);
    const rankOf = {}; let r = 0, prev = null;
    order.forEach(([i, k], idx) => { if (prev === null || k !== prev) r = idx + 1; rankOf[i] = r; prev = k; });
    return T.map((t, i) => {
      const w = chainWordPts(t, c), rank = w.n ? rankOf[i] : 0;
      return { t: i, rank, n: w.n, pts: w.s + speedBonus(rank, c.cb), alive: !t.out };
    });
  }
  const q = Hs && Hs.q;
  const order = T.map((t, i) => [i, sylOk(t, q) ? t.done || 9e15 : 0]).filter(x => x[1]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  return T.map((t, i) => {
    const ok = sylOk(t, q), rank = ok ? order.indexOf(i) + 1 : 0;
    return { t: i, ok, rank, pts: ok ? c.pt + speedBonus(rank, c.sb) : 0 };
  });
}
export function totals(room) {
  const c = cfgOf(room), n = arr(room.teams).length, sum = Array(n).fill(0);
  Object.values(room.hist || {}).filter(Boolean).forEach(Hs => roundScores(Hs, c).forEach(x => { if (x.t < n) sum[x.t] += x.pts; }));
  return sum;
}

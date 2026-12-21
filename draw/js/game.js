// 🎨 이어그리기 — 진행·학생이 같이 쓰는 규칙(점수·정답 검사·차례 계산). 여기만 고치면 양쪽이 같이 바뀐다.
import { normText, chosung } from '../../js/check.js';

export const DEFAULT_CFG = {
  mode: 'each',      // each = 각자 아이패드(내 차례만 그림) | rep = 모둠 아이패드 한 대를 넘김
  sec: 30,           // 그리는 사람 한 명 시간(초)
  gsec: 40,          // 맞히는 사람 시간(초)
  topics: ['mix'],   // 주제 키들 또는 'mix'(모든 주제 랜덤)
  custom: '',        // 직접 쓴 제시어(한 줄에 하나) — 있으면 이것만 지정 출제
  same: false,       // true = 모든 모둠 같은 제시어(같은 낱말을 모둠마다 어떻게 그렸나 비교) | false = 모둠마다 다른 제시어 (2026-12-21)
  rounds: 3,         // 몇 판
  tries: 3,          // 맞히기 기회
  pt: 10,            // 맞히면
  sb: 6,             // 가장 빨리 맞힌 모둠 가점(2등 ⅔ · 3등 ⅓)
  hp: 3,             // 초성 힌트를 쓰면 −
  repN: 4,           // 모둠 대표 기기 방식에서 이름을 안 쓴 모둠의 사람 수
};
export const HD = 2600;   // 차례가 바뀔 때 넘겨주는 시간(ms) — 기기를 넘기거나 화면을 가릴 틈

export const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
export const cfgOf = room => Object.assign({}, DEFAULT_CFG, (room && room.cfg) || {});
export const teamsOf = run => arr(run && run.T);

// 차례: 0 ~ L-2 = 그리는 사람, L-1 = 맞히는 사람
export const isGuessTurn = T => T && T.turn >= arr(T.mem).length - 1;
export const turnSec = (T, c) => (isGuessTurn(T) ? c.gsec : c.sec);

// 정답 검사: 띄어쓰기·부호 무시, 인정 답안, 속담은 핵심어가 모두 들어 있으면 정답
export function judge(T, v) {
  const g = normText(v); if (!g) return false;
  if ([T.w].concat(arr(T.wx)).some(a => normText(a) === g)) return true;
  const K = arr(T.wk);
  return K.length > 0 && K.every(k => g.includes(normText(k)));
}
export const hintOf = T => chosung(T.w || '');

/* 🔍 답 모아 내기 (2026-12-21, 광호 선생님: "결과를 바로 보여 주기 싫어")
   맞히는 친구는 기회(tries)만큼 답을 내고, 맞았는지는 안 알려 준다. 낸 답은 모두 gs 에, 처음 맞은 답은 hit {v, at}(빠른 순서 가점은 이 시각).
   기회를 다 쓰거나 [이걸로 끝]·시간이 끝나면 closeGuess → g = 맞은 답이 하나라도 있으면 정답. 결과는 TV 공개 때 처음. */
export function addGuess(cur, v, ok, now, c, finish) {
  cur.gs = arr(cur.gs).concat([v]); cur.tr = cur.gs.length;
  if (ok && !cur.hit) cur.hit = { v, at: now };
  if (cur.tr >= c.tries || finish) closeGuess(cur, now, false);
  return cur;
}
export function closeGuess(cur, now, timeout) {
  const last = arr(cur.gs).slice(-1)[0] || '';
  if (cur.hit) cur.g = { v: cur.hit.v, ok: true, at: cur.hit.at, hint: !!cur.hint };
  else { cur.g = { v: last, ok: false, at: now }; if (timeout && !last) cur.g.to = 1; }
  cur.done = now;
  return cur;
}
/* 공개 화면용: 이 모둠이 낸 답 전부(예전 기록은 g.v 가 gs 에 없을 수 있음) */
export const guessesOf = T => { const a = arr(T && T.gs).slice(); if (T && T.g && T.g.v && !a.includes(T.g.v)) a.push(T.g.v); return a; };

// 이 판의 결과: 진행자가 고친 판정(okT)이 있으면 그것을 따른다
export const okOf = T => (T && T.okT != null ? !!T.okT : !!(T && T.g && T.g.ok));
export function speedBonus(rank, sb) { return !rank ? 0 : Math.round(sb * (rank === 1 ? 1 : rank === 2 ? 2 / 3 : rank === 3 ? 1 / 3 : 0)); }
// 한 판 점수표 → [{t, ok, rank(맞힌 순서), pts}]
export function roundScores(Tlist, c) {
  const T = arr(Tlist);
  const order = T.map((t, i) => [i, okOf(t) ? (t.g && t.g.at) || t.done || 9e15 : 0]).filter(x => x[1]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  return T.map((t, i) => {
    const ok = okOf(t), rank = ok ? order.indexOf(i) + 1 : 0;
    const pts = ok ? c.pt + speedBonus(rank, c.sb) - (t.hint ? c.hp : 0) : 0;
    return { t: i, ok, rank, pts: Math.max(0, pts), hint: !!t.hint };
  });
}
// 지난 판들(hist) 합계 → 모둠별 총점
export function totals(room) {
  const c = cfgOf(room), n = arr(room.teams).length, sum = Array(n).fill(0);
  Object.values(room.hist || {}).filter(Boolean).forEach(H => roundScores(H.T, c).forEach(x => { if (x.t < n) sum[x.t] += x.pts; }));
  return sum;
}
// 등수 매기기 (같은 점수 같은 등수)
export function ranked(vals) {
  const o = vals.map((v, i) => ({ t: i, v })).sort((a, b) => b.v - a.v || a.t - b.t);
  let r = 0, prev = null; o.forEach((x, k) => { if (prev === null || x.v !== prev) r = k + 1; x.rank = r; prev = x.v; });
  return o;
}

// 그림 선 모양: {c: 색, w: 굵기, p: 'x y x y …'(0~1000 × 0~750), m: 그린 차례, at}
export const W = 1000, HGT = 750;
export const COLORS = ['#26233a', '#f0435a', '#ff9f1c', '#ffd23f', '#2bb673', '#3d8bff', '#8e5cf7', '#8a5a2b', '#ff8fc8'];
export const ERASER = '#ffffff';
export const strokesOf = obj => Object.entries(obj || {}).map(([k, s]) => Object.assign({ k }, s)).filter(s => s && s.p).sort((a, b) => (a.at || 0) - (b.at || 0) || (a.k < b.k ? -1 : 1));

// 점수 계산 — 진행 화면과 학생 화면이 같은 식을 쓴다(여기만 고치면 둘 다 바뀜)
//  정답 점수   = 맞힌 수 × cfg.pt
//  시간 가점   = 문제를 다 푼 순서: 1등 cfg.tb, 2등 ⅔, 3등 ⅓ (반올림), 4등부터 0. 팀이 2개면 1등만, 3개면 1·2등만. 끝내지 못한 팀은 0
//  자가 채점   = (cfg.sg 켰을 때) 우리 팀 O/X 판단이 실제와 같으면 +cfg.sOk, 다르면 −cfg.sBad (채점 안 한 문제는 0)
export const DEFAULT_CFG = { mode: 'each', sec: 30, ans: 'choice', sg: false, hint: true, pic: true, pt: 10, tb: 30, sOk: 3, sBad: 3, repN: 4 };

const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
export const teamsOf = run => arr(run && run.T);
export const ansOf = t => (t && t.a) || {};

export function stats(t, N) {
  const A = ansOf(t); let done = 0, ok = 0;
  for (const k in A) { done++; if (A[k] && A[k].ok) ok++; }
  return { done, ok, acc: done ? ok / done : 0, N, fin: !!(t && t.done) };
}

export function finishOrder(run) {
  return teamsOf(run).map((t, i) => [t.done || 0, i]).filter(x => x[0]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
}
export function timeBonus(rank, nTeams, tb) {   // rank 1부터
  if (!rank) return 0;
  if (nTeams > 1 && rank >= nTeams) return 0;      // 꼴찌는 시간 가점 없음 (2팀이면 1등만)
  return Math.round(tb * (rank === 1 ? 1 : rank === 2 ? 2 / 3 : rank === 3 ? 1 / 3 : 0));
}

// → [{ t, name, ok, done, N, base, bonus, fr(완주 순서), m(판단 맞음), w(판단 틀림), self, total, rank }]  (순위순)
export function results(room) {
  const cfg = Object.assign({}, DEFAULT_CFG, room.cfg || {}), run = room.run || {}, T = teamsOf(run), N = (room.qs || []).length;
  const fo = finishOrder(run), names = arr(room.teams);
  const rows = T.map((t, i) => {
    const s = stats(t, N), fr = fo.indexOf(i) + 1;
    const base = s.ok * cfg.pt, bonus = fr ? timeBonus(fr, T.length, cfg.tb) : 0;
    let m = 0, w = 0;
    if (cfg.sg) { const G = t.g || {}, A = ansOf(t); for (const k in A) { if (G[k] == null) continue; if (!!G[k] === !!A[k].ok) m++; else w++; } }
    const self = cfg.sg ? m * cfg.sOk - w * cfg.sBad : 0;
    return { t: i, name: (names[i] && names[i].n) || (i + 1) + '모둠', ok: s.ok, done: s.done, N, base, bonus, fr, m, w, self, total: base + bonus + self, acc: s.acc };
  });
  const order = rows.slice().sort((a, b) => b.total - a.total || (a.fr || 99) - (b.fr || 99) || b.ok - a.ok);
  let r = 0, prev = null;
  order.forEach((x, k) => { if (!prev || x.total !== prev.total || (x.fr || 99) !== (prev.fr || 99)) r = k + 1; x.rank = r; prev = x; });
  return order;
}

// 지금 이 팀이 문제를 다 풀었고(자가 채점이면 채점까지) 끝났나
export const teamFinished = (t, cfg) => !!(t && t.done && (!cfg.sg || t.gd));

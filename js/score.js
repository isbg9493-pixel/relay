// 점수 계산 — 진행 화면과 학생 화면이 같은 식을 쓴다(여기만 고치면 둘 다 바뀜)
//  정답 점수   = 맞힌 수 × cfg.pt
//  시간 가점   = 문제를 다 푼 순서: 1등 cfg.tb, 2등 ⅔, 3등 ⅓ (반올림), 4등부터 0. 팀이 2개면 1등만, 3개면 1·2등만. 끝내지 못한 팀은 0
//  자가 채점   = (cfg.sg 켰을 때) 우리 팀 O/X 판단이 실제와 같으면 +cfg.sOk, 다르면 −cfg.sBad (채점 안 한 문제는 0)
//  🔥 피버타임 = (cfg.fv 켰고 자가 채점이 아닐 때) 한 모둠이 연속 정답 5·10·15…개를 찍을 때마다 다른 모둠 모두 사다리 한 칸(10%) ↓,
//               반 칸 = 만점(문제 수 × 정답 점수)의 5% 를 깎는다(rungPts) → TV 사다리·트랙이 곧 점수와 같다.
//               새로 저장하는 값 없이 답 기록(a)에서 그때그때 계산한다.
export const DEFAULT_CFG = { mode: 'each', sec: 30, ans: 'choice', sg: false, hint: true, pic: true, pt: 10, tb: 30, sOk: 3, sBad: 3, repN: 4, stage: 'ladder', fv: true, fvN: 5, plN: 9, hl: 3, sos: 2, ezS: 5 };
export const RUNG = 0.1;
export const FEVER = 0.05;   // 🔥 피버 한 번 = 반 칸(만점의 5%) — 2026-12-19 한 칸은 너무 세서 반 칸으로
// 피버 한 번에 깎이는 점수 = 만점의 5% (반올림, 적어도 1) — TV 에서는 사다리 반 칸
export const rungPts = (N, pt) => Math.max(1, Math.round((N || 0) * (pt || 0) * FEVER));
// 경기 중 TV 점수(사다리·트랙 높이와 같은 값): 맞힌 점수 − 피버로 깎인 점수 (시간 가점·자가 채점은 끝에 더함)
export const livePts = (ok, drop, N, pt) => Math.max(0, Math.round(ok * pt) - drop * rungPts(N, pt));   // 사다리 한 칸 = 높이의 10% (🏃 트랙 무대에서는 한 걸음 = 거리의 10%)
// 무대 이름에 맞춘 '한 칸' 낱말
export const stepWord = cfg => (cfg && cfg.stage === 'track' ? '반 걸음 뒤로 ⬅' : '사다리 반 칸 ⬇');

const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
export const teamsOf = run => arr(run && run.T);
export const ansOf = t => (t && t.a) || {};

export function stats(t, N) {
  const A = ansOf(t); let done = 0, ok = 0, hk = 0;
  for (const k in A) { done++; if (A[k] && A[k].ok) { ok++; if (A[k].h) hk++; } }
  // okEq = 점수로 친 정답 수 — 💡 도움 찬스를 쓰고 맞힌 문제는 반 개
  return { done, ok, hk, okEq: ok - hk / 2, acc: done ? ok / done : 0, N, fin: !!(t && t.done) };
}

/* 🙋 구제 장치 (2026-12-21, 광호 선생님: "문제 잘 모르는 애들 구제")
   💡 도움 찬스 hl: 모둠당 횟수(0 = 끔). 보기면 2개만 남기고(50:50), 직접 쓰기면 첫 글자 + 초성. 쓰고 맞히면 그 문제는 점수 반.
      run/T/{t}/hu = { q{문제번호}: 1 } (한 번 쓴 문제는 패스로 돌아와도 도움 그대로), 답 기록 a[pos].h = 1
   🆘 친구 찬스 sos: 모둠당 횟수(0 = 끔, 각자 아이패드만). run/T/{t}/sos = { to(uid), n, qi, turn, at, v? } · sn = 쓴 횟수. 감점 없음
   🌱 나만의 난이도: players/{uid}.ez → run.mem[].ez — 직접 쓰기 경기여도 보기로, 시간 +ezS 초(배치고사 하위권은 저절로, 선생님이 켜고 끔) */
export const runnerOf = T => { const mem = arr(T && T.mem); return mem[(T ? T.turn : 0) % Math.max(1, mem.length)] || {}; };
export const runSec = (cfg, T) => (cfg.sec || 30) + (runnerOf(T).ez ? (cfg.ezS || 0) : 0);
export const helpUsed = T => Object.keys((T && T.hu) || {}).length;
export const helpLeft = (cfg, T) => Math.max(0, (cfg.hl || 0) - helpUsed(T));
export const sosLeft = (cfg, T) => cfg.mode === 'each' ? Math.max(0, (cfg.sos || 0) - ((T && T.sn) || 0)) : 0;
/* 50:50 — 정답 + 틀린 보기 하나(문제 번호로 정해서 다시 그려도 같음) */
export function halfOpts(q, qi) {
  const o = (q && q.o) || []; if (o.length <= 2) return o;
  const wrong = o.filter(x => x !== q.a); const keep = wrong[(qi * 7 + 3) % wrong.length];
  return o.filter(x => x === q.a || x === keep);
}
/* 직접 쓰기 도움말: 첫 글자 + 나머지 초성(글), 수는 자릿수와 첫 숫자 */
export function helpText(q, chosung) {
  const a = String((q && q.a) || '');
  if (/^[\d\s./-]+$/.test(a)) return `${a.replace(/\D/g, '').length}자리 수 · 첫 숫자 ${a.trim()[0]}`;
  return a[0] + (chosung ? chosung(a.slice(1)) : '…');
}

// 🔥 피버가 켜져 있나 — 점수에는 늘 들어간다(자가 채점 모드도: 마지막 '채점 공개 쇼'에서 터짐)
export const feverOn = cfg => !!(cfg && cfg.fv);
// 경기 중에 화면에 보여도 되나 (자가 채점 모드는 정답 여부가 새므로 경기 중엔 숨김)
export const feverLive = cfg => !!(cfg && cfg.fv && !cfg.sg);
// 🎬 채점 공개 쇼: 모둠마다 앞에서 k 문제까지만 보이게 자른 run (답 a·우리 채점 g)
export function cutRun(run, k) {
  const T = teamsOf(run).map(t => {
    const a = {}, g = {}, A = ansOf(t), G = (t && t.g) || {};
    for (const p in A) if (+p < k) a[p] = A[p];
    for (const p in G) if (+p < k) g[p] = G[p];
    return Object.assign({}, t, { a, g });
  });
  return Object.assign({}, run, { T });
}
// 자가 채점 판단 점수 (보이는 답만): 맞은 판단 +sOk, 틀린 판단 −sBad
export function selfPts(t, cfg) {
  const G = (t && t.g) || {}, A = ansOf(t); let m = 0, w = 0;
  for (const k in A) { if (G[k] == null) continue; if (!!G[k] === !!A[k].ok) m++; else w++; }
  return { m, w, pts: m * cfg.sOk - w * cfg.sBad };
}
// 이 모둠의 연속 정답 기록: { streak: 지금 연속, fev: [{pos, n(연속 수), at}] 피버가 터진 때 }
export function streakOf(t, every) {
  const A = ansOf(t), keys = Object.keys(A).map(Number).sort((a, b) => a - b), k = Math.max(2, every || 5);
  let streak = 0; const fev = [];
  for (const p of keys) {
    const a = A[p];
    if (a && a.ok) { streak++; if (streak % k === 0) fev.push({ pos: p, n: streak, at: a.t || 0 }); }
    else streak = 0;
  }
  return { streak, fev };
}
// 모둠마다 받은 칸 수(다른 모둠 피버의 합)·일으킨 피버 수
export function feverAll(run, cfg) {
  const T = teamsOf(run), on = feverOn(cfg);
  const S = T.map(t => on ? streakOf(t, cfg.fvN) : { streak: 0, fev: [] });
  const made = S.map(s => s.fev.length), total = made.reduce((a, b) => a + b, 0);
  return T.map((t, i) => ({ streak: S[i].streak, made: made[i], drop: total - made[i], fev: S[i].fev }));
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
  const fo = finishOrder(run), names = arr(room.teams), FV = feverAll(run, cfg);
  const rows = T.map((t, i) => {
    const s = stats(t, N), fr = fo.indexOf(i) + 1;
    const base = Math.round(s.okEq * cfg.pt), bonus = fr ? timeBonus(fr, T.length, cfg.tb) : 0;
    let m = 0, w = 0;
    if (cfg.sg) { const G = t.g || {}, A = ansOf(t); for (const k in A) { if (G[k] == null) continue; if (!!G[k] === !!A[k].ok) m++; else w++; } }
    const self = cfg.sg ? m * cfg.sOk - w * cfg.sBad : 0;
    const fv = FV[i] || { made: 0, drop: 0 }, fvLoss = fv.drop * rungPts(N, cfg.pt);
    return { t: i, name: (names[i] && names[i].n) || (i + 1) + '모둠', ok: s.ok, done: s.done, N, base, bonus, fr, m, w, self, fvMade: fv.made, fvDrop: fv.drop, fvLoss, total: base + bonus + self - fvLoss, acc: s.acc };
  });
  const order = rows.slice().sort((a, b) => b.total - a.total || (a.fr || 99) - (b.fr || 99) || b.ok - a.ok);
  let r = 0, prev = null;
  order.forEach((x, k) => { if (!prev || x.total !== prev.total || (x.fr || 99) !== (prev.fr || 99)) r = k + 1; x.rank = r; prev = x; });
  return order;
}

// 지금 이 팀이 문제를 다 풀었고(자가 채점이면 채점까지) 끝났나
export const teamFinished = (t, cfg) => !!(t && t.done && (!cfg.sg || t.gd));

/* ⏭ 패스 (2026-12-20, 광호 선생님: "내가 풀 수 있는 문제를 푸는 것이 포인트") — 지금 문제를 이 모둠 문제 줄(ord)의 맨 뒤로 보낸다.
 * 문제는 없어지지 않고 돌고 돌아 다시 온다. 답 기록 a 는 '몇 번째로 푼 문제' 자리(pos) 기준이라 pos 앞쪽은 그대로다.
 * 틀린 것으로 치지 않고 연속 정답(피버)도 끊지 않는다. 남은 문제가 하나뿐이면 못 넘긴다.
 * transaction 안에서 부른다: 바꿨으면 cur, 아니면 undefined. pc = 문제 번호별 넘긴 횟수(화면 '🔁 n번 돌아온 문제') */
export function passMove(cur, myPos) {
  if (!cur || cur.done || cur.pos !== myPos) return;
  const ord = arr(cur.ord).slice();
  if (ord.length - myPos <= 1) return;
  const [qi] = ord.splice(myPos, 1); ord.push(qi);
  cur.ord = ord;
  cur.pc = cur.pc || {}; cur.pc['q' + qi] = (cur.pc['q' + qi] || 0) + 1;
  cur.ps = (cur.ps || 0) + 1;
  return cur;
}

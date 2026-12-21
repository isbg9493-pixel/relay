// 🤖 체험 모드 (host.html?demo=1) — Firebase 없이 진행 화면 하나로 미리 해 보기
// 가상 학생이 모둠에 들어오고, 자기 차례가 되면 1.5~4초마다 문제를 푼다(모둠마다 정답률이 조금씩 다름).
// 자가 채점 모드면 다 푼 뒤 스스로 O·X 도 매긴다. 학생 화면과 같은 transaction 규칙으로 쓴다.
import { check } from './check.js';
import { passMove, runSec, helpLeft } from './score.js';

const NAMES = ['가온', '나래', '다온', '라온', '마루', '바다', '사랑', '아라', '자람', '하늘', '보라', '소라', '이슬', '한별', '누리', '들찬', '해솔', '시우', '도담', '예솔'];
const ACC = [0.86, 0.62, 0.74, 0.55, 0.8, 0.68, 0.9, 0.6];
const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);
const next = {};

export function addBots(api, code, room, per = 3) {
  // 🎮 혼자 하기: 봇은 모둠마다 2명, 사람이 모둠 순서 맨 앞(봇 at 을 뒤로 미룸) — 안 그러면 봇이 차례를 다 써 버림
  const solo = /[?&]solo=1/.test(location.search); if (solo) per = 2;
  const up = {}; let k = 0;
  arr(room.teams).forEach((t, i) => {
    for (let j = 0; j < per; j++) up[`players/bot${i}_${j}`] = { n: NAMES[k++ % NAMES.length], t: i, at: api.now() + k + (solo ? 1e7 : 0), on: true };
    up['seats/' + i] = { uid: 'bot' + i, on: true, at: api.now(), names: Array.from({ length: per }, (_, j) => NAMES[(i * per + j) % NAMES.length]) };
  });
  return api.update('rooms/' + code, up);
}

export function botTick(api, code, room) {
  if (!room || room.status !== 'play' || !room.run) return;
  const cfg = Object.assign({ sec: 30, mode: 'each' }, room.cfg || {}), now = api.now(), qs = arr(room.qs), N = qs.length;
  arr(room.run.T).forEach((T, i) => {
    if (!T) return;
    if (T.done) {
      if (cfg.sg && !T.gd && !next['g' + i]) {
        next['g' + i] = 1;
        setTimeout(() => {
          const g = {}; Object.entries(T.a || {}).forEach(([k, a]) => { if (a) g[k] = Math.random() < 0.75 ? (a.ok ? 1 : 0) : (a.ok ? 0 : 1); });
          api.update(`rooms/${code}/run/T/${i}`, { g, gd: api.now() });
        }, 2500 + Math.random() * 2500);
      }
      return;
    }
    const mem = arr(T.mem), runner = mem[T.turn % Math.max(1, mem.length)] || {};
    const isBot = cfg.mode === 'rep' ? String(((room.seats || {})[i] || {}).uid || '').startsWith('bot') : String(runner.u || '').startsWith('bot');
    // 🆘 봇에게 친구 찬스가 오면 2초 뒤 추천(70% 정답)
    const S = T.sos;
    if (S && S.v == null && String(S.to || '').startsWith('bot') && S.turn === T.turn && !next['s' + i + S.at]) {
      next['s' + i + S.at] = 1; const q0 = qs[S.qi];
      setTimeout(() => api.set(`rooms/${code}/run/T/${i}/sos/v`, q0 && Math.random() < 0.7 ? String(q0.a) : '?').catch(() => { }), 2000);
    }
    if (!isBot || now < T.ta || now > T.ta + runSec(cfg, T) * 1000) return;
    const key = i + ':' + T.ta + ':' + T.pos;
    if (!next[key]) { next[key] = now + 1500 + Math.random() * 2500; return; }
    if (now < next[key]) return;
    next[key] = Infinity;
    const q = qs[arr(T.ord)[T.pos]]; if (!q) return;
    const useH = helpLeft(cfg, T) > 0 && !(T.hu || {})['q' + arr(T.ord)[T.pos]] && Math.random() < 0.25;   // 봇도 가끔 💡 (쓰면 더 잘 맞힘)
    const good = Math.random() < ACC[i % ACC.length] + (useH ? 0.3 : 0);
    if (!good && Math.random() < 0.4 && N - T.pos > 1) {   // ⏭ 봇도 모르는 문제는 가끔 패스(문제 줄 맨 뒤로)
      const myP = T.pos;
      api.tx(`rooms/${code}/run/T/${i}`, cur => { const tn = api.now(); if (!cur || tn < cur.ta || tn > cur.ta + runSec(cfg, cur) * 1000) return; return passMove(cur, myP); }).catch(() => { });
      return;
    }
    const wrong = (q.o || []).find(o => o !== q.a) || '모르겠어';
    const v = good ? q.a : wrong, ok = check(q, v), myPos = T.pos;
    api.tx(`rooms/${code}/run/T/${i}`, cur => {
      if (!cur || cur.done || cur.pos !== myPos) return;
      const tn = api.now(); if (tn < cur.ta || tn > cur.ta + runSec(cfg, cur) * 1000) return;
      cur.a = cur.a || {}; cur.a[myPos] = { v: String(v).slice(0, 40), ok, m: cur.turn, t: tn };
      const qk = 'q' + arr(cur.ord)[myPos];
      if (useH && !(cur.hu || {})[qk] && helpLeft(cfg, cur) > 0) { cur.hu = cur.hu || {}; cur.hu[qk] = 1; }
      if ((cur.hu || {})[qk]) cur.a[myPos].h = 1;
      cur.pos = myPos + 1; if (cur.pos >= N) cur.done = tn;
      return cur;
    }).catch(() => { });
  });
}

/* 📝 배치고사: 봇도 2~4초마다 한 문제씩 (모둠마다 다른 정답률 대신 봇마다) */
export function botPlace(api, code, room) {
  if (!room || room.status !== 'place' || !room.pl) return;
  const now = api.now(), N = arr(room.pl.qs).length;
  if (now < room.pl.at || now > room.pl.end) return;
  Object.entries(room.players || {}).forEach(([u, p], j) => {
    if (!u.startsWith('bot')) return;
    const pl = p.pl || { k: 0, s: 0 }; if (pl.k >= N) return;
    const key = 'pl:' + u + ':' + pl.k;
    if (!next[key]) { next[key] = now + 1800 + Math.random() * 2600; return; }
    if (now < next[key] || next[key] === Infinity) return;
    next[key] = Infinity;
    const ok = Math.random() < ACC[j % ACC.length];
    api.update(`rooms/${code}/players/${u}/pl`, { k: pl.k + 1, s: (pl.s || 0) + (ok ? 1 : 0) });
  });
}

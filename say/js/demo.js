// 🤖 체험 모드 (say/host.html?demo=1) — 가상 학생이 모둠에 들어와
// 🧩 한 글자씩: 맡은 칸에 한 글자씩(가끔 엉뚱한 글자) · 🔤 이어대기: 차례에 주제 낱말을 대다가 가끔 시간을 넘김
import { arr, cfgOf, teamsOf, isDup, chainKnown, HD } from './game.js';
import { CHAIN, CHAIN_KEYS } from './words.js';

const NAMES = ['가온', '나래', '다온', '라온', '마루', '바다', '사랑', '아라', '자람', '하늘', '보라', '소라', '이슬', '한별', '누리', '들찬', '해솔', '시우', '도담', '예솔'];
const ACC = [0.9, 0.75, 0.85, 0.65, 0.8, 0.7];
const ODD = '가나다라마바사아자차카타파하고노도로모보소오조호'.split('');
const nextAt = {};

export function addBots(api, code, room, per = 3) {
  // 🎮 혼자 하기: 봇은 모둠마다 2명, 사람이 모둠 순서 맨 앞(봇 at 을 뒤로 미룸) — 안 그러면 봇이 차례를 다 써 버림
  const solo = /[?&]solo=1/.test(location.search); if (solo) per = 2;
  const up = {}; let k = 0;
  arr(room.teams).forEach((t, i) => {
    for (let j = 0; j < per; j++) up[`players/bot${i}_${j}`] = { n: NAMES[k++ % NAMES.length], t: i, at: api.now() + k + (solo ? 1e7 : 0), on: true };
    up['seats/' + i] = { uid: 'bot' + i, on: true, at: api.now(), names: Array.from({ length: per }, (_, j) => NAMES[(i * per + j) % NAMES.length]) };
  });
  return api.update('say/' + code, up);
}
// 아무 낱말 문제에서 모둠이 '떠올린' 낱말 — 판·모둠마다 하나로 정해 두고, 사람마다 가끔 다른 낱말
const pick = {};
function guessWord(q, key, good) {
  if (q.a) return good ? q.a : null;
  const words = CHAIN[q.tk].w.split(/\s+/).filter(w => [...w].length === q.n);
  if (!pick[key]) pick[key] = words[Math.floor(Math.random() * words.length)];
  return good ? pick[key] : words[Math.floor(Math.random() * words.length)];
}
export function botTick(api, code, room) {
  if (!room || room.status !== 'play' || !room.run) return;
  const c = cfgOf(room), now = api.now(), run = room.run;
  if (now < run.at) return;
  teamsOf(run).forEach((T, i) => {
    if (run.kind === 'syl') {
      if (T.done) return;
      const q = run.q, key = i + '_' + room.rn;
      const mem = arr(T.mem), sl = arr(T.slots);
      for (let j = 0; j < q.n; j++) {
        if (T.v && T.v[j]) continue;
        // 혼자 하기: 사람이 맡은 칸은 건너뜀
        if (c.mode !== 'rep') { const m = mem[sl[j]]; if (m && m.u && !String(m.u).startsWith('bot')) continue; }
        const kk = key + '_' + j;
        if (!nextAt[kk]) nextAt[kk] = now + 2000 + Math.random() * (c.ssec * 700);
        if (now < nextAt[kk]) continue;
        nextAt[kk] = now + 9e9;
        const good = Math.random() < ACC[i % ACC.length];
        const w = guessWord(q, key, good);
        const ch = w ? [...w][j] : ODD[Math.floor(Math.random() * ODD.length)];
        api.tx(`say/${code}/run/T/${i}`, cur => {
          if (!cur || cur.done) return;
          cur.v = Object.assign({}, cur.v || {}, { [j]: ch });
          let all = true; for (let m = 0; m < q.n; m++) if (!cur.v[m]) all = false;
          if (all) cur.done = api.now();
          return cur;
        });
      }
      return;
    }
    if (T.out || now < T.ta) return;
    if (c.mode !== 'rep') { const mm = arr(T.mem), m = mm[T.turn % Math.max(1, mm.length)]; if (m && m.u && !String(m.u).startsWith('bot')) return; }
    const key = i + '_' + room.rn + '_' + T.turn;
    if (!nextAt[key]) nextAt[key] = now + 1200 + Math.random() * (c.csec * 650);
    if (now < nextAt[key]) return;
    nextAt[key] = now + 9e9;
    // 낱말이 늘수록 가끔 생각이 안 나서 시간을 넘김
    if (Math.random() < 0.05 + arr(T.ws).length * 0.012) return;
    const tp = run.tp, src = tp.k ? CHAIN[tp.k].w : CHAIN[CHAIN_KEYS[i % CHAIN_KEYS.length]].w;
    const words = src.split(/\s+/).filter(w => w && !isDup(T, w));
    const v = Math.random() < 0.08 ? '아무말' + Math.floor(Math.random() * 9) : words[Math.floor(Math.random() * words.length)];
    if (!v) return;
    api.tx(`say/${code}/run/T/${i}`, cur => {
      if (!cur || cur.out || cur.turn !== T.turn || isDup(cur, v)) return;
      const M = Math.max(1, arr(cur.mem).length);
      cur.ws = arr(cur.ws).concat([{ v, m: cur.turn % M, at: api.now(), k: chainKnown(tp, v) ? 1 : 0 }]);
      cur.turn += 1; cur.ta = api.now() + HD;
      return cur;
    });
  });
}

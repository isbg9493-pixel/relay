// 🤖 체험 모드 (draw/host.html?demo=1) — 가상 학생이 모둠에 들어와 차례에 낙서하듯 그리고, 마지막 친구가 맞힌다
import { arr, cfgOf, teamsOf, isGuessTurn, HD } from './game.js';

const NAMES = ['가온', '나래', '다온', '라온', '마루', '바다', '사랑', '아라', '자람', '하늘', '보라', '소라', '이슬', '한별', '누리', '들찬', '해솔', '시우', '도담', '예솔'];
const ACC = [0.75, 0.5, 0.65, 0.4, 0.7, 0.55];
const WRONG = ['사과', '공룡', '자동차', '눈사람', '우산', '고양이', '로봇', '케이크'];
const COLS = ['#26233a', '#f0435a', '#3d8bff', '#2bb673', '#ff9f1c', '#8e5cf7'];
const nextAt = {};

export function addBots(api, code, room, per = 3) {
  // 🎮 혼자 하기: 봇은 모둠마다 2명, 사람이 모둠 순서 맨 앞(봇 at 을 뒤로 미룸) — 안 그러면 봇이 차례를 다 써 버림
  const solo = /[?&]solo=1/.test(location.search); if (solo) per = 2;
  const up = {}; let k = 0;
  arr(room.teams).forEach((t, i) => {
    for (let j = 0; j < per; j++) up[`players/bot${i}_${j}`] = { n: NAMES[k++ % NAMES.length], t: i, at: api.now() + k + (solo ? 1e7 : 0), on: true };
    up['seats/' + i] = { uid: 'bot' + i, on: true, at: api.now(), names: Array.from({ length: per }, (_, j) => NAMES[(i * per + j) % NAMES.length]) };
  });
  return api.update('draw/' + code, up);
}
// 낙서 한 획: 동그라미·지그재그·물결·별 가운데 하나
function scribble() {
  const cx = 150 + Math.random() * 700, cy = 120 + Math.random() * 500, r = 40 + Math.random() * 110, kind = Math.floor(Math.random() * 4), pts = [];
  for (let s = 0; s <= 24; s++) {
    const u = s / 24;
    if (kind === 0) pts.push([cx + Math.cos(u * 6.3) * r, cy + Math.sin(u * 6.3) * r * 0.8]);
    else if (kind === 1) pts.push([cx - r + u * 2 * r, cy + (s % 2 ? -1 : 1) * r * 0.4]);
    else if (kind === 2) pts.push([cx - r + u * 2 * r, cy + Math.sin(u * 12) * r * 0.35]);
    else { const a = u * Math.PI * 4, rr = s % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  }
  return { c: COLS[Math.floor(Math.random() * COLS.length)], w: [6, 11, 18][Math.floor(Math.random() * 3)], p: pts.map(q => Math.round(Math.max(0, Math.min(1000, q[0]))) + ' ' + Math.round(Math.max(0, Math.min(750, q[1])))).join(' ') };
}
export function botTick(api, code, room) {
  if (!room || room.status !== 'play' || !room.run) return;
  const c = cfgOf(room), now = api.now();
  teamsOf(room.run).forEach((T, i) => {
    if (T.done || now < T.ta) return;
    // 혼자 하기: 사람 차례는 건너뜀(봇 이름 uid 만 움직임)
    if (c.mode !== 'rep') { const m = arr(T.mem)[T.turn]; if (m && m.u && !String(m.u).startsWith('bot')) return; }
    const key = i + '_' + room.rn + '_' + T.turn;
    if (!nextAt[key]) nextAt[key] = now + 600 + Math.random() * 900;
    if (now < nextAt[key]) return;
    if (!isGuessTurn(T)) {
      const drawn = Math.floor((now - T.ta) / 1000);
      if (drawn > Math.min(c.sec - 2, 6 + Math.random() * 8)) {   // 충분히 그렸으면 넘기기
        nextAt[key] = now + 99999;
        return api.tx(`draw/${code}/run/T/${i}`, cur => { if (!cur || cur.done || cur.turn !== T.turn) return; cur.turn += 1; cur.ta = api.now() + HD; return cur; });
      }
      nextAt[key] = now + 700 + Math.random() * 900;
      const k = String(now).padStart(14, '0') + '_bot' + Math.floor(Math.random() * 1e6);
      return api.set(`drawS/${code}/${room.rn}/${i}/${k}`, Object.assign({ m: T.turn, at: now }, scribble()));
    }
    nextAt[key] = now + 2500 + Math.random() * 4000;
    const good = Math.random() < ACC[i % ACC.length];
    const v = good ? T.w : WRONG[Math.floor(Math.random() * WRONG.length)];
    api.tx(`draw/${code}/run/T/${i}`, cur => {
      if (!cur || cur.done || cur.turn !== T.turn) return;
      if (!cur.hint && Math.random() < 0.25) cur.hint = true;
      const tr = (cur.tr || 0) + 1; cur.tr = tr;
      if (good) { cur.g = { v, ok: true, at: api.now(), hint: !!cur.hint }; cur.done = api.now(); }
      else { cur.gs = arr(cur.gs).concat([v]); if (tr >= c.tries) { cur.g = { v, ok: false, at: api.now() }; cur.done = api.now(); } }
      return cur;
    });
  });
}

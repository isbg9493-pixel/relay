// 🔢 모둠 안 순서 · 👑 대표 — 이어하기 시리즈 공용 (2026-12-21)
// 순서: 방 `ord/{모둠}` = 키 배열(대기실에서만 — 선생님 또는 그 모둠 👑 대표가 씀). 목록에 없는 사람은 원래 순서대로 뒤에.
// 대표: `teams/{i}/ld` = 키(선생님이 👑 로 정함 · 배치고사면 1등). 안 정했으면 순서 1번(들어온 사람 중).
//   키 = 각자 아이패드: 체크보드 명단이면 sid, 아니면 uid / 모둠 대표 1대: 체크보드 sid · 쓴 이름 · 'r0'…(이름 안 쓴 n번)
import { h, range } from './util.js';

const arr = v => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.keys(v).sort((a, b) => a - b).map(k => v[k]) : []);

/* 모둠 i 의 사람 목록(순서 적용) — [{k, n, on, u?}]  (u = 들어온 학생 uid, 각자 아이패드에서 실제로 달리는 사람) */
export function teamMembers(r, i, mode, repN, numLabel = '번') {
  const players = r.players || {}, cls = r.cls || null, seat = (r.seats || {})[i];
  const inTeam = Object.entries(players).filter(([, p]) => p.t === i).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
  let list;
  if (mode === 'each') {
    if (cls) {
      list = Object.entries(cls).filter(([, m]) => m.t === i).sort((a, b) => a[1].o - b[1].o).map(([sid, m]) => {
        const p = inTeam.find(([, x]) => x.hs === sid);
        return { k: sid, n: m.n, on: !!(p && p[1].on !== false), u: p ? p[0] : undefined, ez: !!(p && p[1].ez) };
      });
      // 명단에 없는데 이 모둠에 들어온 사람(드묾)도 뒤에
      inTeam.filter(([, p]) => !p.hs || !cls[p.hs]).forEach(([u, p]) => list.push({ k: u, n: p.n, on: p.on !== false, u, ez: !!p.ez }));
    } else list = inTeam.map(([u, p]) => ({ k: u, n: p.n, on: p.on !== false, u, ez: !!p.ez }));
  } else {
    if (cls) list = Object.entries(cls).filter(([, m]) => m.t === i).sort((a, b) => a[1].o - b[1].o).map(([sid, m]) => ({ k: sid, n: m.n, on: !!seat }));
    else if (arr(seat && seat.names).length) list = arr(seat.names).map(nm => ({ k: nm, n: nm, on: !!seat }));
    else list = range(repN || 4).map(j => ({ k: 'r' + j, n: (j + 1) + numLabel, on: !!seat }));
  }
  return applyOrd(list, arr((r.ord || {})[i]));
}
export function applyOrd(list, ord) {
  const ix = new Map(ord.map((k, j) => [String(k), j]));
  return list.map((m, j) => ({ m, s: ix.has(String(m.k)) ? ix.get(String(m.k)) : 1000 + j })).sort((a, b) => a.s - b.s).map(x => x.m);
}
/* 대표 키: 선생님이 정한 사람(그 모둠에 있으면) → 아니면 가장 먼저 들어온 사람
   (순서 1번으로 하면 대표가 자기를 뒤로 옮기는 순간 대표가 바뀌어 버린다) */
export function leaderKey(r, i, list) {
  const ld = ((arr(r.teams)[i]) || {}).ld;
  if (ld != null && list.some(m => String(m.k) === String(ld))) return String(ld);
  const ps = r.players || {};
  const f = list.filter(m => m.u && ps[m.u]).sort((a, b) => (ps[a.u].at || 0) - (ps[b.u].at || 0))[0] || null;
  return f ? String(f.k) : null;
}
/* 이 기기(학생)의 키 — 각자 아이패드에서만 */
export function myKey(r, uid) { const p = (r.players || {})[uid]; if (!p) return null; return r.cls && p.hs && r.cls[p.hs] ? p.hs : uid; }

/* 순서 바꾼 키 배열 */
export const moved = (list, j, d) => { const ks = list.map(m => m.k), k = j + d; if (k < 0 || k >= ks.length) return null; [ks[j], ks[k]] = [ks[k], ks[j]]; return ks; };

/* 순서 줄(학생 대기 화면) — canEdit 이면 ▲▼ 로 바꿈.  opts: {list, ld, me, canEdit, onMove(keys), title, note} */
export function orderList({ list, ld, me, canEdit, onMove, title = '🏃 달리는 순서', note }) {
  return h('div', { class: 'ordbox' + (canEdit ? ' edit' : '') },
    h('h3', {}, title, canEdit ? h('span', { class: 'ord-tag' }, '👑 내가 순서를 정해요') : null),
    h('ol', { class: 'ordl' }, list.map((m, j) => h('li', { class: (m.on === false ? 'off' : '') + (String(m.k) === String(me) ? ' me' : '') },
      h('i', {}, j + 1), h('b', {}, m.n, String(m.k) === String(ld) ? ' 👑' : '', String(m.k) === String(me) ? h('small', {}, ' (나)') : null),
      canEdit ? h('span', { class: 'ord-mv' },
        h('button', { class: 'ord-b', 'aria-label': m.n + ' 앞으로', disabled: j === 0, onclick: () => { const ks = moved(list, j, -1); ks && onMove(ks); } }, '▲'),
        h('button', { class: 'ord-b', 'aria-label': m.n + ' 뒤로', disabled: j === list.length - 1, onclick: () => { const ks = moved(list, j, 1); ks && onMove(ks); } }, '▼')) : null))),
    note ? h('p', { class: 'hint' }, note) : !canEdit && ld != null ? h('p', { class: 'hint' }, '순서는 👑 대표나 선생님이 정해요.') : null);
}

/* 선생님 대기실 모둠 카드의 사람 줄 — ▲▼ 순서 · 👑 대표 · ✕ 내보내기 */
export function hostMems({ list, ld, showLd, onMove, onLeader, onKick, onEz, numbered = true }) {
  if (!list.length) return h('div', { class: 'mems' }, h('span', { class: 'hint' }, '아직 없어요'));
  return h('div', { class: 'mems ordh' }, list.map((m, j) => h('span', { class: 'mem' + (m.on ? ' on' : '') + (showLd && String(m.k) === String(ld) ? ' ld' : '') },
    numbered ? h('i', { class: 'mem-no' }, j + 1) : null,
    showLd ? h('button', { class: 'mem-ld', title: '대표로 정하기', 'aria-label': m.n + ' 대표로', onclick: () => onLeader(m.k) }, String(m.k) === String(ld) ? '👑' : '♡') : null,
    h('span', { class: 'mem-n' }, m.n),
    onEz && m.u ? h('button', { class: 'mem-ez' + (m.ez ? ' on' : ''), title: '🌱 도움 모드(보기로 풀고 시간 더) 켜기/끄기', 'aria-label': m.n + ' 도움 모드', 'aria-pressed': m.ez ? 'true' : 'false', onclick: () => onEz(m) }, '🌱') : null,
    list.length > 1 ? h('span', { class: 'mem-mv' },
      h('button', { title: '앞으로', 'aria-label': m.n + ' 앞으로', disabled: j === 0, onclick: () => { const ks = moved(list, j, -1); ks && onMove(ks); } }, '◀'),
      h('button', { title: '뒤로', 'aria-label': m.n + ' 뒤로', disabled: j === list.length - 1, onclick: () => { const ks = moved(list, j, 1); ks && onMove(ks); } }, '▶')) : null,
    m.u && onKick ? h('button', { class: 'x', title: '내보내기', onclick: () => onKick(m) }, '✕') : null)));
}
/* 빈 모둠을 빼고 번호를 다시 매길 때 ord 도 같이 */
export const keepOrd = (r, keep) => { const o = {}; keep.forEach((i, k) => { const v = (r.ord || {})[i]; if (v) o[k] = v; }); return Object.keys(o).length ? o : null; };

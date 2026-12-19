/* 이어하기 시리즈 — 놀이 고르기 화면(학생·선생님 공용)
   새 놀이를 더하면 GAMES 에 한 줄 + 그림 하나. base 는 relay 저장소 맨 위에서 본 폴더('' = 이어달리기). */
import { h } from './util.js';

const ladder = `<svg viewBox="0 0 200 130" aria-hidden="true"><path d="M0 116q50-12 100 0t100 0v14H0z" fill="#7fd46a"/>${[[52, '#ff8a9e', 62], [100, '#ffd23f', 30], [148, '#5fe0c0', 76]].map(([x, c, y]) => `<rect x="${x - 15}" y="12" width="5" height="108" rx="2.5" fill="#8a5a2b"/><rect x="${x + 10}" y="12" width="5" height="108" rx="2.5" fill="#8a5a2b"/>${[0, 1, 2, 3, 4, 5].map(k => `<rect x="${x - 11}" y="${22 + k * 17}" width="22" height="4" rx="2" fill="${k === 4 ? '#fff' : '#c98a4b'}"/>`).join('')}<rect x="${x - 11}" y="${y}" width="22" height="22" rx="9" fill="${c}" stroke="#26233a" stroke-width="2.5"/><circle cx="${x - 4}" cy="${y + 8}" r="2" fill="#26233a"/><circle cx="${x + 4}" cy="${y + 8}" r="2" fill="#26233a"/>`).join('')}</svg>`;
const frames = `<svg viewBox="0 0 200 130" aria-hidden="true"><path d="M0 116q50-12 100 0t100 0v14H0z" fill="#ffd9a8"/>${[[40, -6], [100, 0], [160, 6]].map(([x, r], i) => `<g transform="rotate(${r} ${x} 62)"><rect x="${x - 28}" y="38" width="56" height="46" rx="6" fill="#fff" stroke="#26233a" stroke-width="2.5"/>${i < 2 ? `<circle cx="${x}" cy="58" r="${8 + i * 3}" fill="none" stroke="#26233a" stroke-width="2.5"/>` : `<circle cx="${x}" cy="56" r="10" fill="none" stroke="#26233a" stroke-width="2.5"/><path d="M${x + 9} 47l9-6" stroke="#ff5470" stroke-width="2.5"/>`}${i ? `<path d="M${x - 18} 74q5-5 10 0t10 0 10 0" fill="none" stroke="#3d8bff" stroke-width="2.5"/>` : ''}</g>`).join('')}<text x="40" y="26" text-anchor="middle" font-size="16">🤫</text><text x="160" y="28" text-anchor="middle" font-family="Jua" font-size="20" fill="#26233a">?!</text></svg>`;

export const GAMES = [
  { k: 'relay', base: '', ico: '🪜', n: '문제 이어달리기', d: '모둠 주자가 차례로 문제를 풀고 바통을 넘겨요', col: '#3d8bff', art: ladder },
  { k: 'draw', base: 'draw/', ico: '🎨', n: '이어그리기', d: '1번만 제시어를 보고 그리면, 친구가 이어 그리고, 마지막 친구가 맞혀요', col: '#ff8a5c', art: frames },
];

/* 지금 페이지(relay 맨 위 또는 draw/)에서 다른 놀이 폴더로 가는 상대 주소 */
export function hrefTo(game, file, here = '') {
  const q = new URLSearchParams(location.search), fb = q.get('fb');
  const up = here ? '../' : '';
  let u = up + game.base + file;
  if (fb) u += (u.includes('?') ? '&' : '?') + 'fb=' + encodeURIComponent(fb);
  return u;
}

/* 놀이 카드 한 장. extra = 카드 아래 단추들(선생님 화면) */
export function gameCard(g, { onclick, extra } = {}) {
  return h('div', { class: 'gm-card', style: `--gc:${g.col}` },
    h('button', { class: 'gm-main', onclick, 'aria-label': g.n + ' 고르기' },
      h('div', { class: 'gm-art', html: g.art }),
      h('div', { class: 'gm-txt' }, h('b', {}, h('span', {}, g.ico), g.n), h('span', {}, g.d))),
    extra || null);
}

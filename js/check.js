// 정답 검사 — 수(정수·소수·분수·대분수)는 값이 같으면 정답(wonri-engine check.js 와 같은 규칙), 글은 띄어쓰기·부호 무시 + 인정 답안
export function toRational(v) {
  const s = String(v ?? '').trim().replace(/−/g, '-').replace(/,/g, '');
  let m = s.match(/^(-?)(\d+)\s+(\d+)\/(\d+)$/);
  if (m) { const w = +m[2], n = +m[3], d = +m[4]; if (!d) return null; return [(m[1] ? -1 : 1) * (w * d + n), d]; }
  m = s.replace(/\s+/g, '').match(/^(-?\d+)\/(\d+)$/);
  if (m) { if (+m[2] === 0) return null; return [+m[1], +m[2]]; }
  m = s.replace(/\s+/g, '').match(/^(-?)(\d+)(?:\.(\d+))?$/);
  if (m) { const fr = m[3] || ''; const d = 10 ** fr.length; return [(m[1] ? -1 : 1) * (+m[2] * d + (fr ? +fr : 0)), d]; }
  return null;
}
// 글 비교용: 태그·띄어쓰기·가운뎃점·따옴표·끝 마침표 무시, 영문 소문자
export const normText = v => String(v ?? '').replace(/<[^>]+>/g, '').replace(/\s+/g, '').replace(/[·・‧'"`‘’“”()（）]/g, '').replace(/[.。!?]+$/, '').toLowerCase();

export function same(a, b) {
  const x = toRational(a), y = toRational(b);
  if (x && y) return x[0] * y[1] === y[0] * x[1];
  return normText(a) === normText(b) && normText(a) !== '';
}
// q = {a, x?: 인정 답안[]}
export function check(q, v) {
  if (v == null || String(v).trim() === '') return false;
  if (same(q.a, v)) return true;
  return (q.x || []).some(alt => same(alt, v));
}
// 수로 답하는 문제인가 → 숫자 자판
export const isNumeric = a => toRational(a) != null;

// 초성 힌트: '원인' → 'ㅇㅇ' (한글이 아닌 글자는 그대로, 띄어쓰기 유지)
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
export function chosung(s) {
  return [...String(s || '')].map(ch => { const c = ch.charCodeAt(0) - 0xac00; return c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch; }).join('');
}

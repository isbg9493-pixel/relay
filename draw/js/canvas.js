// 🖌️ 그림판 — 그리기(학생)·보기(진행자 몰래 보기)·다시 그리기 재생(공개 쇼)을 한 곳에서
// 좌표는 늘 0~1000 × 0~750(가로 4:3)로 저장 → 기기 크기가 달라도 같은 그림.
import { W, HGT, ERASER } from './game.js';

function paint(ctx, s, upto) {
  const p = s.p.split(' ').map(Number), n = Math.min(p.length >> 1, upto == null ? 1e9 : upto);
  if (!n) return;
  ctx.strokeStyle = s.c; ctx.fillStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (n === 1) { ctx.beginPath(); ctx.arc(p[0], p[1], s.w / 2, 0, 7); ctx.fill(); return; }
  ctx.beginPath(); ctx.moveTo(p[0], p[1]);
  for (let i = 1; i < n; i++) {   // 부드럽게: 점 사이 가운데를 지나는 곡선
    const x = p[i * 2], y = p[i * 2 + 1];
    if (i < n - 1) { const nx = p[i * 2 + 2], ny = p[i * 2 + 3]; ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2); } else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/**
 * 그림판 만들기. opt.draw = true 면 손가락으로 그릴 수 있음 → 한 획을 뗄 때 opt.onStroke({c, w, p})
 * board.set(strokes) 로 전체를 다시 그림. board.pen = {c, w}.
 */
export function makeBoard(opt = {}) {
  const wrap = document.createElement('div'); wrap.className = 'board' + (opt.draw ? ' can' : '');
  const cv = document.createElement('canvas'); wrap.appendChild(cv);
  const ctx = cv.getContext('2d');
  const B = { el: wrap, pen: { c: '#26233a', w: 10 }, strokes: [], live: null };
  let scale = 1;
  function fit() {
    const r = wrap.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), hh = Math.max(1, Math.round(r.width * HGT / W * dpr));
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
    scale = w / W; redraw();
  }
  function redraw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    B.strokes.forEach(s => paint(ctx, s));
    if (B.live) paint(ctx, B.live);
  }
  B.set = list => { B.strokes = list || []; redraw(); };
  B.fit = fit; B.redraw = redraw;
  const ro = new ResizeObserver(() => fit()); ro.observe(wrap);
  B.destroy = () => ro.disconnect();
  if (opt.draw) {
    let pts = null, last = null, id = null;
    const at = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * W), Math.round((e.clientY - r.top) / r.height * HGT)]; };
    cv.addEventListener('pointerdown', e => {
      if (B.locked || id != null) return;
      e.preventDefault(); id = e.pointerId; try { cv.setPointerCapture(id); } catch (er) { }
      const q = at(e); pts = [q]; last = q; B.live = { c: B.pen.c, w: B.pen.w, p: q.join(' ') }; redraw();
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerId !== id || !pts) return; e.preventDefault();
      let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : null; if (!evs || !evs.length) evs = [e];   // 빈 목록을 주는 브라우저도 있음
      evs.forEach(ev => { const q = at(ev); if (Math.hypot(q[0] - last[0], q[1] - last[1]) >= 4 && pts.length < 700) { pts.push(q); last = q; } });
      B.live.p = pts.map(q => q.join(' ')).join(' '); redraw();
    });
    const up = e => {
      if (e.pointerId !== id) return; id = null;
      if (!pts) return;
      const s = { c: B.pen.c, w: B.pen.w, p: pts.map(q => Math.max(0, Math.min(W, q[0])) + ' ' + Math.max(0, Math.min(HGT, q[1]))).join(' ') };
      pts = null; B.live = null;
      B.strokes = B.strokes.concat([Object.assign({ mine: 1 }, s)]); redraw();   // 서버에 가기 전에도 바로 보이게
      opt.onStroke && opt.onStroke(s);
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.style.touchAction = 'none';
  }
  requestAnimationFrame(fit);
  return B;
}

/**
 * 다시 그리기 재생: strokes 를 그린 차례대로 손으로 그리듯 보여 준다.
 * onTurn(m) = 그린 사람이 바뀔 때. 끝나면 onDone. speed = 1초에 그릴 점 수. 돌려주는 함수를 부르면 멈춤.
 */
export function replay(board, strokes, { onTurn, onDone, speed = 260 } = {}) {
  let i = 0, k = 0, m = null, stop = false, t0 = performance.now(), acc = 0;
  const done = [];
  board.set([]);
  function step(now) {
    if (stop) return;
    acc += (now - t0) / 1000 * speed; t0 = now;
    while (acc >= 1 && i < strokes.length) {
      const s = strokes[i], n = s.p.split(' ').length >> 1;
      if (s.m !== m) { m = s.m; onTurn && onTurn(m); }
      const take = Math.min(n - k, Math.floor(acc)); k += take; acc -= take;
      board.strokes = done.concat([Object.assign({}, s, { p: s.p.split(' ').slice(0, k * 2).join(' ') })]); board.redraw();
      if (k >= n) { done.push(s); i++; k = 0; acc = Math.max(0, acc - 4); }
      if (take === 0) break;
    }
    if (i >= strokes.length) { board.set(done); onDone && onDone(); return; }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(t => { t0 = t; step(t); });
  return () => { stop = true; };
}
export { ERASER };

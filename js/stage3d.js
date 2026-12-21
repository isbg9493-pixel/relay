/**
 * 이어달리기 — 진행자 큰 화면의 3D 무대 (window.Stage3D) · 🪜 사다리 오르기 / 🏃 이어달리기 트랙
 *
 * 무엇을: 맑은 하늘 운동장에 모둠마다 높은 사다리 하나. 모둠 꼬마 캐릭터가
 *   대기실에서는 사다리 앞에서 손을 흔들고(들어온 모둠만 밝게) → 경기 중에는 정답률(자가 채점 모드면 푼 문제 비율)만큼
 *   사다리를 오르락내리락 → 다 풀면 꼭대기 종이 울리고 완주 깃발 → 결과에서는 시상대.
 * 캐릭터는 와글와글 팀게임 stage3d.js 의 꼬마 캐릭터(아바타 그림판을 참고해 도형으로 빚은 것)를 그대로 쓴다 — 모둠 번호로 모양이 정해짐.
 * 3D 를 못 켜는 기기(WebGL 없음·three.js 못 받음·?3d=0)에서는 Stage3D.on 이 false → host.js 가 2D 막대를 그린다.
 * 점수·순위 계산은 하나도 하지 않는다(받은 값을 그리기만).
 *
 * 쓰는 법(host.js): Stage3D.lobby(names, on[], subs) | Stage3D.race(rows, meta) | Stage3D.podium(names, top, rest) | Stage3D.idle()
 *   rows = [{ name, h: 0~1, html: 이름표, done: 완주 순서(0=아직), dir: +1 올라감 / -1 미끄러짐 / 0, pass: 바통 터치 중 }]
 *   meta.stage = 'ladder'(기본, 사다리 높이) | 'track'(운동장 타원 트랙 한 바퀴 — 앞 직선 가운데 출발·도착선, h 만큼 돎)
 *   lobby(names, on, subs, stage) 도 무대를 받아 그 무대를 뒤에 깔아 둔다.
 */
const CDN = [new URL('../vendor/three.module.min.js', import.meta.url).href, 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js', 'https://unpkg.com/three@0.170.0/build/three.module.js'];
const Stage3D = (window.Stage3D = { on: false });
/* Stage3D._S = 내부 상태(시험에서 위치·속도를 읽으려고) — S 선언 뒤에 붙임 */
let THREE, renderer, scene, camera, clock, tagLayer, GRAD, G = {};
const LH = 15, RG = 20;            // 사다리 높이·가로대 수 (2026-12-19 밤: 9·10칸 → 15·20칸, 더 길게)
const SLN = 18, R0 = 5, LW = 1.4;   // 🏃 원형(타원) 트랙: 직선 길이·가장 안쪽 반지름·레인 폭 — 한 바퀴 = 만점
const S = { stage: 'ladder', trackG: null, lanes: [], n: 0, names: [], chars: [], ladders: [], mode: '', steps: [], ladderG: null, sp: 2.6, board: null, boardTitle: '',
  cam: { p: [0, 5, 22], l: [0, 4.5, 0], tp: [0, 5, 22], tl: [0, 4.5, 0] }, shift: [0, 0], tshift: [0, 0], t: 0 };
Stage3D._S = S;

/* ---------- 작은 도구 ---------- */
const lerp = (a, b, k) => a + (b - a) * k;
const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const col = (hex) => new THREE.Color(hex);
const teamCol = (i, n) => new THREE.Color().setHSL(((Math.round(i * 360 / n) + 18) % 360) / 360, 0.85, 0.62, THREE.SRGBColorSpace);   // util.js teamColor 와 같은 색
const toon = (c, o) => { const m = new THREE.MeshToonMaterial(Object.assign({ color: c, gradientMap: GRAD }, o)); m.userData.base = m.color.clone(); return m; };
const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c }, o));
const mesh = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; };
function canvasTex(w, hgt, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hgt; draw(cv.getContext('2d'), w, hgt);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- 맑은 날 운동장 ---------- */
function buildWorld() {
  scene = new THREE.Scene();
  scene.background = canvasTex(4, 256, (c, w, hh) => { const g = c.createLinearGradient(0, 0, 0, hh); g.addColorStop(0, '#3d8bff'); g.addColorStop(0.6, '#8fd0ff'); g.addColorStop(1, '#fff3d6'); c.fillStyle = g; c.fillRect(0, 0, w, hh); });
  scene.fog = new THREE.Fog(0xcfe9ff, 40, 95);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x5a8f4a, 1.35));
  const sun = new THREE.DirectionalLight(0xfff2d6, 1.8); sun.position.set(-8, 16, 12); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xbfd8ff, 0.6); rim.position.set(10, 8, -10); scene.add(rim);
  const grass = mesh(new THREE.PlaneGeometry(220, 140), toon(0x5cc46a)); grass.rotation.x = -Math.PI / 2; grass.position.y = -0.02; scene.add(grass);
  // 트랙처럼 둥근 흙길 띠 (사다리 발밑)
  const dirt = mesh(new THREE.PlaneGeometry(120, 3.2), toon(0xe0a96a)); dirt.rotation.x = -Math.PI / 2; dirt.position.set(0, 0.002, 1.1); scene.add(dirt);
  // 먼 언덕
  const R = rng(5);
  for (let i = 0; i < 9; i++) { const s = 10 + R() * 12; const hill = mesh(new THREE.SphereGeometry(1, 24, 14), toon(i % 2 ? 0x7fd07a : 0x6cc070), -60 + i * 15 + R() * 6, -s * 0.55, -54 - R() * 10); hill.scale.set(s * 1.4, s, s); scene.add(hill); }
  // 해
  const glow = canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,252,220,1)'); g.addColorStop(0.3, 'rgba(255,236,160,.75)'); g.addColorStop(1, 'rgba(255,236,160,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const sunSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, depthWrite: false, transparent: true, fog: false })); sunSp.position.set(-26, 26, -45); sunSp.scale.set(18, 18, 1); scene.add(sunSp);
  // 구름
  const cloudM = toon(0xffffff);
  S.clouds = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(); const k = 3 + Math.floor(R() * 3);
    for (let j = 0; j < k; j++) { const b = mesh(new THREE.SphereGeometry(1, 16, 12), cloudM, j * 1.3 - k * 0.6, R() * 0.5, R() * 0.4); b.scale.setScalar(1 + R() * 0.8); g.add(b); }
    g.position.set(-50 + R() * 100, 17 + R() * 9, -30 - R() * 10); g.scale.setScalar(1.2 + R()); scene.add(g); S.clouds.push(g);
  }
  // 만국기 한 줄 (사다리 뒤 높이)
  const flagC = [0xffd23f, 0xff5a45, 0x36d99a, 0xf5f7ff, 0x6f8cff];
  { const N = 40, pts = []; for (let k = 0; k <= N; k++) { const u = k / N; pts.push(new THREE.Vector3(lerp(-34, 34, u), 16.5 - Math.sin(u * Math.PI) * 1.6, -14)); }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff })));
    for (let k = 0; k < N; k++) { const a = pts[k], b = pts[k + 1], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([a.x + 0.12, a.y, a.z, b.x - 0.12, b.y, b.z, (a.x + b.x) / 2, (a.y + b.y) / 2 - 0.9, a.z], 3)); scene.add(new THREE.Mesh(g, basic(flagC[k % flagC.length], { side: THREE.DoubleSide }))); } }
  // 시상대 세 단 (평소에는 땅속) — 사다리 앞
  const stepGeo = new THREE.BoxGeometry(1.9, 1, 1.5); stepGeo.translate(0, 0.5, 0);
  [[0, 1.75, '1', 0xffd23f], [-2.0, 1.25, '2', 0xdfe6f5], [2.0, 0.9, '3', 0xe8a56b]].forEach((d) => {
    const face = canvasTex(128, 128, (c) => { c.fillStyle = '#' + col(d[3]).getHexString(); c.fillRect(0, 0, 128, 128); c.fillStyle = '#0b1440'; c.font = '900 96px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d[2], 64, 70); });
    const side = toon(d[3]), front = toon(0xffffff, { map: face });
    const m = new THREE.Mesh(stepGeo, [side, side, toon(0xfffdf2), side, front, side]);
    m.position.set(d[0], 0, 5); m.scale.y = 0.001; m.visible = false; scene.add(m);
    S.steps.push({ m, x: d[0], full: d[1], h: 0, th: 0 });
  });
}

/* ---------- 사다리 ---------- */
// 왼쪽 눈금판·20% 점선 — 2026-12-21 숨김(캐릭터가 점수 사이를 천천히 오르내려서 눈금과 안 맞아 보였다). 다시 보이려면 SCALE = true
const SCALE = false;
// 왼쪽 눈금판: 0% ~ 100% (모드에 따라 제목만 바뀐다)
function boardTex(title, max) {   // max 가 있으면 눈금을 % 대신 그 수의 0~max 로 (점수·문제 수)
  return canvasTex(256, 1024, (c, w, hh) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, w, hh);
    c.fillStyle = '#26233a'; c.font = '900 40px Jua, sans-serif'; c.textAlign = 'center'; c.fillText(title, w / 2, 56);
    const top = 110, bot = hh - 30;
    for (let k = 0; k <= 10; k++) {
      const y = bot - (bot - top) * k / 10;
      c.fillStyle = k % 2 ? '#c9b48e' : '#26233a'; c.fillRect(w - 70, y - 3, 70, 6);
      if (k % 2 === 0) { const v = max ? String(Math.round(max * k / 10)) : k * 10 + '%'; c.font = '900 ' + (v.length > 3 ? 40 : 52) + 'px Jua, sans-serif'; c.textAlign = 'right'; c.fillText(v, w - 82, y + 18); }
    }
  });
}
function buildLadders(n) {
  if (S.ladderG) { scene.remove(S.ladderG); S.ladderG.traverse((o) => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach((m) => { if (m && m.map && m.map.dispose) m.map.dispose(); }); }); }
  const g = (S.ladderG = new THREE.Group());
  const sp = (S.sp = Math.max(2.15, Math.min(3.2, 22 / n))), W = n * sp;
  const rail = new THREE.BoxGeometry(0.13, LH + 0.9, 0.13), rung = new THREE.CylinderGeometry(0.055, 0.055, 1.12, 8); rung.rotateZ(Math.PI / 2);
  const wood = toon(0xc98a4b);
  S.ladders = [];
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * sp, L = new THREE.Group(); L.position.x = x;
    L.add(mesh(rail, wood, -0.56, (LH + 0.9) / 2, 0), mesh(rail, wood, 0.56, (LH + 0.9) / 2, 0));
    const rm = toon(teamCol(i, n));
    for (let k = 1; k <= RG; k++) L.add(mesh(rung, k % 5 === 0 ? toon(0xffffff) : rm, 0, LH * k / RG, 0));
    // 꼭대기 발판 + 종 + 완주 깃발
    L.add(mesh(new THREE.BoxGeometry(1.7, 0.18, 1.0), toon(0xf5f7ff), 0, LH + 0.95, -0.1));
    const bell = new THREE.Group(); bell.position.set(0.45, LH + 1.95, -0.25);
    bell.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), toon(0x8a6a3a), 0, -0.45 + 0.45, 0));
    const cup = mesh(new THREE.ConeGeometry(0.32, 0.45, 18, 1, true), toon(0xffd23f, { side: THREE.DoubleSide }), 0, -0.05, 0); bell.add(cup);
    bell.add(mesh(new THREE.SphereGeometry(0.08, 10, 8), toon(0xb8860b), 0, -0.3, 0));
    L.add(bell);
    const flag = new THREE.Group(); flag.position.set(-0.45, LH + 1.04, -0.25); flag.scale.setScalar(0.001);
    flag.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.6, 6), toon(0xf5f7ff), 0, 0.8, 0));
    const fm = toon(0xffffff, { side: THREE.DoubleSide }); const cloth = mesh(new THREE.PlaneGeometry(0.95, 0.65), fm, 0.5, 1.25, 0); flag.add(cloth);
    L.add(flag);
    g.add(L);
    S.ladders.push({ x, L, bell, flag, cloth, fm, fs: 0, ring: 0, rank: 0 });
  }
  // 20% 마다 가로 점선 (전체 폭)
  const lineM = basic(0xffffff, { transparent: true, opacity: 0.35, depthWrite: false });
  if (SCALE) for (let k = 2; k <= 10; k += 2) g.add(mesh(new THREE.BoxGeometry(W + 1.6, 0.035, 0.02), lineM, 0, LH * k / 10, -0.35));
  // 왼쪽 눈금판
  const bm = basic(0xffffff, { map: boardTex(S.boardTitle || '점수', S.boardMax) });
  const board = mesh(new THREE.BoxGeometry(1.5, LH + 1.6, 0.12), [toon(0xc98a4b), toon(0xc98a4b), toon(0xc98a4b), toon(0xc98a4b), bm, toon(0xc98a4b)], -W / 2 - 0.9, (LH + 1.6) / 2 - 0.35, -0.2);
  board.visible = SCALE; g.add(board); S.board = { m: board, mat: bm };
  scene.add(g);
}
/* ---------- 🏃 이어달리기 트랙 (타원, 2026-12-20) ----------
   위에서 보면 경기장 트랙 모양: 앞 직선(카메라 쪽) 가운데가 출발·도착선, 오른쪽으로 달려 반대쪽으로 돌아 한 바퀴.
   1모둠이 가장 안쪽 레인. 진행 h(0~1) = 그 레인 한 바퀴의 몇 분의 몇. 트랙 앞 가장자리가 대기실 캐릭터(z≈1.25) 바로 뒤에 오게. */
const laneR = (i) => R0 + (i + 0.5) * LW;
const outR = (n) => R0 + n * LW;
const trackZ = (n) => -0.6 - outR(n);   // 타원 가운데 z
/** 반지름 r 인 타원 길 위에서 p(0~1, 넘으면 돌아감) 자리 → {x, z, hx, hz(진행 방향), curve(곡선 구간이면 1/-1)} — 가운데 z 는 0 기준 */
function ovalAt(r, p) {
  const P = 2 * SLN + 2 * Math.PI * r, h = SLN / 2;
  let d = ((p % 1) + 1) % 1 * P;
  if (p >= 1) d = P;   // 딱 한 바퀴 = 도착선
  if (d <= h) return { x: d, z: r, hx: 1, hz: 0, curve: 0 };
  d -= h; if (d <= Math.PI * r) { const a = d / r; return { x: h + r * Math.sin(a), z: r * Math.cos(a), hx: Math.cos(a), hz: -Math.sin(a), curve: 1 }; }
  d -= Math.PI * r; if (d <= SLN) return { x: h - d, z: -r, hx: -1, hz: 0, curve: 0 };
  d -= SLN; if (d <= Math.PI * r) { const a = d / r; return { x: -h - r * Math.sin(a), z: -r * Math.cos(a), hx: -Math.cos(a), hz: Math.sin(a), curve: 1 }; }
  d -= Math.PI * r; return { x: -h + d, z: r, hx: 1, hz: 0, curve: 0 };
}
function ovalShape(r, hole) {   // 평면 도형(xy) — 눕히면 y → −z 가 된다
  const pts = []; for (let k = 0; k < 160; k++) { const q = ovalAt(r, k / 160); pts.push(new THREE.Vector2(q.x, -q.z)); }
  const sh = new THREE.Shape(pts); if (hole) sh.holes.push(new THREE.Path(hole)); return sh;
}
const ovalPts = (r) => { const pts = []; for (let k = 0; k < 160; k++) { const q = ovalAt(r, k / 160); pts.push(new THREE.Vector2(q.x, -q.z)); } return pts; };
function buildTrack(n) {
  if (S.trackG) { scene.remove(S.trackG); S.trackG.traverse((o) => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach((m) => { if (m && m.map && m.map.dispose) m.map.dispose(); }); }); }
  const g = (S.trackG = new THREE.Group()), zc = trackZ(n), Ro = outR(n);
  g.position.z = zc;
  const ring = (r0, r1, m, y) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(ovalShape(r1, ovalPts(r0)), 48), m); o.rotation.x = -Math.PI / 2; o.position.y = y; g.add(o); return o; };
  const flat = (w, d, m, x, y, z) => { const o = mesh(new THREE.PlaneGeometry(w, d), m, x, y, z); o.rotation.x = -Math.PI / 2; g.add(o); return o; };
  const ds = { side: THREE.DoubleSide };
  ring(R0 - 0.35, Ro + 0.5, toon(0xd9653f, ds), 0.004);                                   // 붉은 우레탄
  { const o = new THREE.Mesh(new THREE.ShapeGeometry(ovalShape(R0 - 0.35), 48), toon(0x79d483, ds)); o.rotation.x = -Math.PI / 2; o.position.y = 0.003; g.add(o); }   // 안쪽 잔디
  const white = basic(0xffffff, ds);
  for (let k = 0; k <= n; k++) ring(R0 + k * LW - 0.035, R0 + k * LW + 0.035, white, 0.008);   // 레인 선
  // 출발·도착선 (앞 직선 가운데 x=0) 체크무늬
  const chk = canvasTex(64, 256, (c) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 4; x++) { c.fillStyle = (x + y) % 2 ? '#26233a' : '#ffffff'; c.fillRect(x * 16, y * 16, 16, 16); } });
  chk.wrapT = THREE.RepeatWrapping; chk.repeat.set(1, Math.max(1, n / 2));
  flat(0.6, n * LW, basic(0xffffff, { map: chk }), 0, 0.01, R0 + n * LW / 2);
  // 레인 번호 (출발선 바로 뒤)
  for (let i = 0; i < n; i++) {
    const t = canvasTex(96, 96, (c) => { c.fillStyle = '#' + teamCol(i, n).getHexString(THREE.SRGBColorSpace); c.beginPath(); c.arc(48, 48, 44, 0, 7); c.fill(); c.fillStyle = '#26233a'; c.font = '900 60px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 48, 54); });
    flat(0.85, 0.85, basic(0xffffff, { map: t, transparent: true }), -1.2, 0.012, laneR(i));
  }
  // 거리 눈금: 안쪽 잔디 가장자리에 ⅕·⅖·⅗·⅘ 바퀴 (0·만점 = 출발·도착선이라 그 둘은 숨긴 칸)
  S.marks = [];
  for (let k = 0; k <= 5; k++) {
    const m = basic(0xffffff, { transparent: true, depthWrite: false }); S.marks.push(m);
    if (k === 0 || k === 5) continue;
    const q = ovalAt(R0 - 1.3, k / 5); flat(1.6, 0.8, m, q.x, 0.014, q.z);
  }
  S.markMax = -1; setTrackMarks(S.boardMax || 0);
  // 출발·도착 아치
  const post = new THREE.CylinderGeometry(0.12, 0.12, 3.6, 10), pm = toon(0xf5f7ff);
  g.add(mesh(post, pm, 0, 1.8, R0 - 0.5), mesh(post, pm, 0, 1.8, Ro + 0.5));
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.22, n * LW + 1.2), toon(0xff6a4d), 0, 3.55, R0 + n * LW / 2));
  const ban = canvasTex(320, 112, (c, w, hh) => { c.fillStyle = '#ff6a4d'; c.beginPath(); c.roundRect(4, 4, w - 8, hh - 8, 22); c.fill(); c.lineWidth = 8; c.strokeStyle = '#26233a'; c.stroke(); c.fillStyle = '#fff'; c.font = '900 56px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('출발 · 도착', w / 2, hh / 2 + 4); });
  const bm = basic(0xffffff, { map: ban, transparent: true, side: THREE.DoubleSide });
  g.add(mesh(new THREE.PlaneGeometry(2.9, 1.0), bm, 0, 4.25, R0 + n * LW / 2));
  // 트랙 바깥 낮은 담 + 응원 깃발 (곡선이 운동장처럼 보이게)
  const fl = [0xffd23f, 0xff5a45, 0x36d99a, 0x6f8cff, 0xff9ecb];
  for (let k = 0; k < 28; k++) {
    const q = ovalAt(Ro + 4.6, (k + 0.5) / 28);   // 낮은 카메라(Ro+2.4)보다 바깥이라 가리지 않음
    if (q.z > Ro - 0.5 && Math.abs(q.x) < SLN / 2 + 1) continue;   // 앞 직선 쪽은 비워 둠 (카메라를 안 가리게)
    const f = mesh(new THREE.ConeGeometry(0.28, 0.9, 4), toon(fl[k % fl.length]), q.x, 0.45, q.z); g.add(f);
  }
  g.visible = false; scene.add(g);
}
function markTex(txt) { return canvasTex(128, 64, (c) => { c.fillStyle = '#fff'; c.font = '900 ' + (txt.length > 4 ? 36 : 46) + 'px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 64, 34); }); }
function setTrackMarks(max) {
  if (!S.marks || S.markMax === max) return; S.markMax = max;
  S.marks.forEach((m, k) => { if (m.map) m.map.dispose(); m.map = markTex(max ? String(Math.round(max * k / 5)) + (k === 5 ? '점' : '') : k * 20 + '%'); m.needsUpdate = true; });
}
function showStage(st) {
  S.stage = st === 'track' ? 'track' : 'ladder';
  if (S.ladderG) S.ladderG.visible = S.stage === 'ladder';
  if (S.trackG) S.trackG.visible = S.stage === 'track';
  S.chars.forEach((c) => { c.track = S.stage === 'track'; if (c.baton) c.baton.visible = c.track; });
}
function setBoardTitle(title, max) {
  max = max || 0;
  if (S.boardTitle === title && S.boardMax === max) return; S.boardTitle = title; S.boardMax = max;
  if (S.board) { if (S.board.mat.map) S.board.mat.map.dispose(); S.board.mat.map = boardTex(title, max); S.board.mat.needsUpdate = true; }
  setTrackMarks(max);
}
function flagRank(Ld, r) {
  if (Ld.rank === r) return; Ld.rank = r;
  if (Ld.fm.map) Ld.fm.map.dispose();
  Ld.fm.map = r ? canvasTex(160, 110, (c, w, hh) => { c.fillStyle = r === 1 ? '#ffd23f' : r === 2 ? '#dfe6f5' : r === 3 ? '#e8a56b' : '#f5f7ff'; c.fillRect(0, 0, w, hh); c.fillStyle = '#0b1440'; c.font = '900 64px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(r + '등', w / 2, hh / 2 + 4); }) : null;
  Ld.fm.needsUpdate = true;
}

/* ---------- 꼬마 캐릭터 ---------- */
const SKINS = [0xffe0cc, 0xf8cfae, 0xe9b189, 0xcfa06e, 0x9a6642];
const HAIRS = [0x4a2f20, 0x1d1d26, 0xf2cf6b, 0xf0863a, 0x8a5a36, 0x9a6fe0, 0x4fc3c9, 0xff9ecb, 0x2c3d7a, 0xb7733f];
const BOTTOMS = [0x2c3d7a, 0xf5f7ff, 0x3a6fb5, 0x5a4636, 0xff8fb3, 0x3f8a5a];
const SHOES = [0xf5f7ff, 0xff7a3d, 0x2c3d7a, 0xffd23f, 0xff9ecb, 0x7a5a3a];
function geos() {
  G.torso = new THREE.CapsuleGeometry(0.235, 0.2, 6, 14); G.hips = new THREE.SphereGeometry(0.25, 14, 10); G.skirt = new THREE.CylinderGeometry(0.2, 0.36, 0.24, 16);
  G.leg = new THREE.CapsuleGeometry(0.085, 0.15, 4, 8); G.shoe = new THREE.SphereGeometry(0.12, 12, 8); G.arm = new THREE.CapsuleGeometry(0.068, 0.19, 4, 8); G.hand = new THREE.SphereGeometry(0.085, 10, 8);
  G.head = new THREE.SphereGeometry(0.42, 28, 20); G.ear = new THREE.SphereGeometry(0.09, 10, 8); G.eye = new THREE.SphereGeometry(0.07, 12, 10); G.dot = new THREE.SphereGeometry(0.024, 8, 6);
  G.blush = new THREE.CircleGeometry(0.075, 16); G.arc = new THREE.TorusGeometry(0.06, 0.016, 6, 14, Math.PI); G.mouth = new THREE.SphereGeometry(0.06, 12, 8);
  G.cap = new THREE.SphereGeometry(0.445, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.54); G.ball = new THREE.SphereGeometry(1, 14, 10); G.cone = new THREE.ConeGeometry(0.1, 0.26, 7);
  G.ring = new THREE.TorusGeometry(0.1, 0.014, 6, 18); G.band = new THREE.TorusGeometry(0.44, 0.03, 6, 28); G.shadow = new THREE.CircleGeometry(0.42, 20); G.bib = new THREE.PlaneGeometry(0.24, 0.24);
  G.crownB = new THREE.CylinderGeometry(0.2, 0.17, 0.14, 12, 1, true); G.crownP = new THREE.ConeGeometry(0.055, 0.14, 5);
}
function makeChar(i, n) {
  const R = rng(i * 97 + 11), root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const girl = i % 2 === 1, style = (i * 3 + (girl ? 2 : 0)) % 10;
  const M = { skin: toon(SKINS[(i * 2 + 1) % SKINS.length]), hair: toon(HAIRS[(i * 7 + 3) % HAIRS.length]), top: toon(teamCol(i, n)),
    bottom: toon(BOTTOMS[(i * 5 + (girl ? 4 : 0)) % BOTTOMS.length]), shoe: toon(SHOES[(i * 3 + 1) % SHOES.length]), white: toon(0xffffff) };
  const dark = basic(0x4a2f20), pink = basic(0xff8fa3, { transparent: true, opacity: 0.55, depthWrite: false }), wht = basic(0xffffff), red = basic(0xc0392b);
  const ball = (m, x, y, z, sx, sy, sz) => { const o = mesh(G.ball, m, x, y, z); o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); return o; };
  // 몸
  rig.add(mesh(G.torso, M.top, 0, 0.6, 0));
  if (girl && R() < 0.6) rig.add(mesh(G.skirt, M.bottom, 0, 0.4, 0)); else { const hp = mesh(G.hips, M.bottom, 0, 0.4, 0); hp.scale.set(1, 0.62, 0.92); rig.add(hp); }
  const num = canvasTex(64, 64, (c) => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(4, 4, 56, 56, 14); c.fill(); c.fillStyle = '#0b1440'; c.font = '900 ' + (i + 1 > 9 ? 34 : 42) + 'px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), 32, 35); });
  M.bib = toon(0xffffff, { map: num, transparent: true }); rig.add(mesh(G.bib, M.bib, 0, 0.62, 0.242));
  const limb = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); rig.add(p); return p; };
  const legL = limb(-0.12, 0.36), legR = limb(0.12, 0.36), armL = limb(-0.29, 0.8), armR = limb(0.29, 0.8);
  [legL, legR].forEach((p) => { p.add(mesh(G.leg, M.skin, 0, -0.16, 0)); const s = mesh(G.shoe, M.shoe, 0, -0.31, 0.045); s.scale.set(1, 0.72, 1.55); p.add(s); });
  [armL, armR].forEach((p) => { const sl = mesh(G.arm, M.top, 0, -0.1, 0); sl.scale.set(1.25, 0.6, 1.25); p.add(sl); p.add(mesh(G.arm, M.skin, 0, -0.2, 0)); p.add(mesh(G.hand, M.skin, 0, -0.36, 0)); });
  // 머리·얼굴
  const head = new THREE.Group(); head.position.set(0, 1.22, 0); rig.add(head);
  const sk = mesh(G.head, M.skin); sk.scale.set(1, 0.95, 0.95); head.add(sk);
  head.add(mesh(G.ear, M.skin, -0.41, -0.03, 0), mesh(G.ear, M.skin, 0.41, -0.03, 0));
  const eyes = new THREE.Group(), happy = new THREE.Group(), sleep = new THREE.Group(); head.add(eyes, happy, sleep);
  [-1, 1].forEach((s) => {
    const e = mesh(G.eye, dark, s * 0.155, -0.03, 0.365); e.scale.set(1, 1.28, 0.5); eyes.add(e); eyes.add(mesh(G.dot, wht, s * 0.155 + 0.022, 0.005, 0.402));
    const a = mesh(G.arc, dark, s * 0.155, -0.05, 0.385); happy.add(a);                      // ∩ 웃는 눈
    const z = mesh(G.arc, dark, s * 0.155, -0.02, 0.385); z.rotation.z = Math.PI; sleep.add(z);   // ‿ 감은 눈
    const b = mesh(G.blush, pink, s * 0.26, -0.14, 0.325); b.rotation.y = s * 0.62; head.add(b);
  });
  const smile = mesh(G.arc, dark, 0, -0.13, 0.392); smile.rotation.z = Math.PI; smile.scale.set(0.8, 0.7, 1); head.add(smile);
  const open = mesh(G.mouth, red, 0, -0.17, 0.385); open.scale.set(1, 0.85, 0.4); head.add(open);
  // 머리 모양 10가지 (그림판의 삐죽 머리·양갈래·당고·포니테일·곱슬·비니·긴 머리·단발 …)
  const hair = new THREE.Group(); head.add(hair);
  const cap = mesh(G.cap, M.hair, 0, 0.02, -0.01); cap.rotation.x = -0.34; hair.add(cap);
  const bangs = (k) => { for (let j = 0; j < k; j++) { const u = k === 1 ? 0 : j / (k - 1) * 2 - 1; hair.add(ball(M.hair, u * 0.27, 0.27 - Math.abs(u) * 0.07, 0.3 - Math.abs(u) * 0.07, 0.15, 0.1, 0.1)); } };
  if (style === 0) bangs(3);
  else if (style === 1) { bangs(2); for (let j = 0; j < 7; j++) { const a = j / 7 * 6.283, c = mesh(G.cone, M.hair, Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2 - 0.05); c.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); hair.add(c); } hair.add(mesh(G.cone, M.hair, 0, 0.5, -0.04)); }
  else if (style === 2) { bangs(4); [-1, 1].forEach((s) => { const t = ball(M.hair, s * 0.5, -0.1, -0.06, 0.15, 0.27, 0.15); t.rotation.z = s * 0.35; hair.add(t, ball(M.white, s * 0.43, 0.13, -0.03, 0.06)); }); }
  else if (style === 3) { bangs(3); hair.add(ball(M.hair, 0, 0.5, -0.1, 0.17)); }
  else if (style === 4) { bangs(3); const t = ball(M.hair, 0, 0.12, -0.52, 0.13, 0.3, 0.13); t.rotation.x = -0.5; hair.add(t, ball(M.top, 0, 0.3, -0.4, 0.07)); }
  else if (style === 5) { cap.scale.setScalar(1.12); for (let j = 0; j < 11; j++) { const a = j / 11 * 6.283; hair.add(ball(M.hair, Math.cos(a) * 0.36, 0.3 + (j % 2) * 0.1, Math.sin(a) * 0.34 - 0.08, 0.17)); } hair.add(ball(M.hair, 0, 0.5, -0.06, 0.2)); }
  else if (style === 6) { cap.material = M.top; cap.scale.setScalar(1.04); const b = mesh(G.band, M.white, 0, 0.19, -0.03); b.rotation.x = Math.PI / 2 - 0.34; b.scale.set(1, 1, 2.2); hair.add(b, ball(M.white, 0, 0.52, -0.14, 0.1)); for (let j = -1; j <= 1; j++) hair.add(ball(M.hair, j * 0.2, 0.13, 0.36, 0.11, 0.07, 0.06)); }
  else if (style === 7) { bangs(4); hair.add(ball(M.hair, 0, -0.2, -0.24, 0.43, 0.5, 0.24)); }
  else if (style === 8) { cap.scale.setScalar(1.05); bangs(5); [-1, 1].forEach((s) => hair.add(ball(M.hair, s * 0.4, -0.12, 0.03, 0.12, 0.3, 0.22))); }
  else { bangs(3); [-1, 1].forEach((s) => hair.add(ball(M.hair, s * 0.3, 0.43, -0.06, 0.16))); }
  // 소품: 안경·머리띠·고양이 귀 (팀마다 정해짐)
  const acc = R();
  if (acc < 0.16) [-1, 1].forEach((s) => head.add(mesh(G.ring, dark, s * 0.155, -0.03, 0.41)));
  else if (acc < 0.3 && style !== 6) { const b = mesh(G.band, M.top, 0, 0.1, 0); b.rotation.x = Math.PI / 2 - 0.2; head.add(b); }
  else if (acc < 0.42 && style !== 1) [-1, 1].forEach((s) => { const e = mesh(G.cone, M.hair, s * 0.24, 0.46, 0); e.scale.set(1.1, 0.8, 0.6); e.rotation.z = -s * 0.35; head.add(e); });
  // 왕관(1등만)·발밑 그림자
  const crown = new THREE.Group(); crown.position.set(0, 0.5, 0); crown.visible = false; head.add(crown);
  const gold = toon(0xffd23f); crown.add(mesh(G.crownB, gold)); for (let j = 0; j < 5; j++) { const a = j / 5 * 6.283; crown.add(mesh(G.crownP, gold, Math.cos(a) * 0.18, 0.13, Math.sin(a) * 0.18)); }
  const shadow = mesh(G.shadow, basic(0x000000, { transparent: true, opacity: 0.28, depthWrite: false }), 0, 0.012, 0); shadow.rotation.x = -Math.PI / 2; root.add(shadow);
  scene.add(root);
  const tag = document.createElement('div'); tag.className = 's3-tag'; tag.style.setProperty('--c', '#' + teamCol(i, n).getHexString(THREE.SRGBColorSpace)); tagLayer.appendChild(tag);
  const mats = Object.keys(M).map((k) => M[k]).concat([gold]);
  return { i, root, rig, head, armL, armR, legL, legR, eyes, happy, sleep, smile, open, crown, shadow, tag, mats, ph: R() * 6.28,
    x: 0, y: 0, z: -3, tx: 0, ty: 0, tz: 0, yaw: 0, tyaw: 0, anim: 'idle', face: '', dim: 0, tdim: 0, sc: 1, tsc: 1, step: -1, speed: 1, tagHtml: '', tagOn: true, hop: 0 };
}
function setFace(c, f) {
  if (c.face === f) return; c.face = f;
  c.eyes.visible = f === 'normal'; c.happy.visible = f === 'happy'; c.sleep.visible = f === 'sleep'; c.open.visible = f === 'happy'; c.smile.visible = f !== 'happy';
}
/** 이름표 글·모양. cls 에 'ft' 가 있으면 머리 위가 아니라 발밑 번호판으로 붙는다. 바뀌면 크기를 다시 잰다(겹침 풀기용) */
function setTag(c, html, cls) {
  const k = html + '|' + (cls || ''); if (c.tagHtml === k) return;
  c.tagHtml = k; c.tag.innerHTML = html; c.tag.className = 's3-tag ' + (cls || ''); c.foot = /\bft\b/.test(cls || ''); c.tagW = 0;
}
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));


/** 모둠 수가 바뀌었으면 사다리·캐릭터를 새로 만든다 */
function ensure(names) {
  const n = names.length;
  if (n !== S.n) {
    S.chars.forEach((c) => { scene.remove(c.root); c.tag.remove(); c.mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
    S.chars = []; S.n = n; buildLadders(n); buildTrack(n);
    for (let i = 0; i < n; i++) {
      const c = makeChar(i, n); c.x = c.tx = S.ladders[i].x; c.z = c.tz = 1.2; S.chars.push(c);
      // 🏃 트랙용 바통 (오른손) — makeChar 는 팀게임과 같은 코드라 밖에서 붙인다
      const bt = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 10), toon(0xffd23f), 0, -0.4, 0.12); bt.rotation.x = Math.PI / 2; bt.visible = false;
      c.armR.add(bt); c.baton = bt; c.mats.push(bt.material);
    }
    showStage(S.stage);
  }
  S.chars.forEach((c) => { c.root.visible = true; });
  S.names = names.slice();
}
const hideSteps = () => S.steps.forEach((s) => { s.th = 0; });
function setCam(p, l, shift) { S.cam.tp = p; S.cam.tl = l; S.tshift = shift || [0, 0]; }
const TAN = Math.tan((36 / 2) * Math.PI / 180);
function fitDist(w, hgt) { return Math.max(hgt / 2 / TAN, w / 2 / TAN / camera.aspect); }

/* ---------- 화면별 ---------- */
Stage3D.idle = function () {
  S.racing = false; S.mode = 'idle'; hideSteps(); showStage(S.stage);
  S.chars.forEach((c) => { c.tagOn = false; c.tx = c.ladderX != null ? c.ladderX : c.tx; c.tz = 1.2; c.ty = 0; c.onLadder = false; c.tdim = 0.4; c.anim = 'idle'; c.step = -1; });
  const W = Math.max(1, S.n) * S.sp + 3;
  setCam([0, LH * 0.6, fitDist(W, LH + 5) + 2], [0, LH * 0.5, 0]);
};
/** 대기실: 사다리 앞에 서서, 친구가 들어온 모둠은 손을 흔들고 아직인 모둠은 어둡게 졸고 있다. subs = [[{n, on}]] 모둠원 이름표 */
Stage3D.lobby = function (names, on, subs, stage) {
  ensure(names); S.racing = false; const n = S.n, enter = S.mode !== 'lobby'; S.mode = 'lobby'; hideSteps(); showStage(stage || S.stage);
  S.chars.forEach((c, i) => {
    const o = !!on[i];
    c.tx = S.ladders[i].x; c.tz = 1.25; c.ty = 0; c.onLadder = false; c.step = -1; c.tyaw = 0; c.tsc = Math.min(1.3, S.sp / 2.2); c.crown.visible = false;
    if (o && c.anim === 'sleep' && !enter) c.hop = 1;
    c.anim = o ? 'wave' : 'sleep'; c.tdim = o ? 0 : 0.6; setFace(c, o ? 'normal' : 'sleep'); c.tagOn = true;
    const sub = subs && subs[i] && subs[i].length ? '<span class="s3-mem">' + subs[i].map((m) => '<u class="' + (m.on ? 'on' : '') + '">' + esc(m.n) + '</u>').join('') + '</span>' : '';
    setTag(c, '<b>' + esc(names[i]) + '</b>' + sub, (o ? '' : 'off') + ' ft' + (n > 6 ? ' sm' : ''));
  });
  S.ladders.forEach((L) => { L.fs = 0; flagRank(L, 0); });
  // 화면 아래 띠(약 30%)에 캐릭터 전신 — 위쪽은 QR·모둠 카드 자리. 바닥이 화면 맨 아래에 오도록 눈높이를 맞춘다
  const W = n * S.sp + 3.5, d = Math.max(19.5, fitDist(W, 0) * 1.05), lookY = TAN * d - 0.55;
  setCam([0, lookY - 0.6, 1.25 + d], [0, lookY, 1.25], [0, 0]);
};
/** 경기: rows[i] = {name, h, html, done, dir} */
Stage3D.race = function (rows, meta) {
  S.stepF = (meta && meta.step) || 0.05;   // 한 문제 몫(진행 비율) — 앞질러 가는 한도
  ensure(rows.map((r) => r.name)); S.mode = 'race'; hideSteps(); showStage(meta && meta.stage);
  setBoardTitle((meta && meta.title) || '점수', meta && meta.max);
  if (S.stage === 'track') return raceTrack(rows);
  const best = Math.max(0, ...rows.map((r) => r.h || 0));
  S.chars.forEach((c, i) => {
    const r = rows[i], L = S.ladders[i];
    // 사다리 뒤쪽에 매달려 가로대 너머로 얼굴이 보이게(예전 tz 0.42 = 사다리 앞에 서 있었다)
    c.tx = L.x; c.tz = -0.5; c.onLadder = true; c.step = -1; c.tyaw = 0; c.tsc = Math.min(1.15, S.sp / 2.4); c.tdim = 0; c.tagOn = true;
    const h = Math.max(0, Math.min(1, r.h || 0));
    // 🪜 멈추지 않는 오르기(2026-12-21, 트랙 pace 와 같은 코드): 점수 자리(tph)까지는 또박또박, 그 뒤로는 한 문제 몫 안에서 천천히 위로
    if (S.racing !== true || c.lh == null) { c.lh = 0; c.mom = 0; c.lastH = null; }
    if (c.lastH != null && h > c.lastH + 1e-6) c.mom = Math.min(1.5, (c.mom || 0) + 0.6);
    if (c.lastH != null && h < c.lastH - 1e-6) c.lh = Math.min(c.lh, h);   // 피버로 내려가면 바로 그 자리로 미끄러짐
    c.lastH = h; c.tph = h; c.ldDone = !!r.done;
    if (r.done) { c.lh = h; c.ty = h * LH; }
    if (r.dir > 0) { c.boost = 1; } if (r.dir < 0) { c.slipT = 1.1; }
    const lead = h > 0 && h === best && rows.length > 1;
    c.crown.visible = !!r.done && r.done === 1;
    c.anim = r.done ? 'cheer' : 'hang';
    setFace(c, c.slipT > 0 ? 'sleep' : r.done || lead ? 'happy' : 'normal');
    if (r.done) { L.fs = 1; if (L.rank !== r.done) { L.ring = 1.6; } flagRank(L, r.done); } else { L.fs = 0; flagRank(L, 0); }
    setTag(c, r.html, (lead ? 'lead' : '') + (S.n > 6 ? ' sm' : ''));
  });
  const W = S.n * S.sp + 3.6;
  S.wide = { p: [0, LH * 0.62, fitDist(W, LH + 9.6) + 1.2], l: [0, LH * 0.6, 0], s: [0, 0.03] };
  direct(rows);
};
/** 📈 지금 화면에 보이는 자리(0~1) — host 의 모둠 카드 진행 막대가 캐릭터와 같이 천천히 움직이게 (2026-12-21) */
Stage3D.shown = function (i) { const c = S.chars && S.chars[i]; if (!c || S.mode !== 'race') return null; return S.stage === 'track' ? (c.fin ? 1 : c.pr || 0) : (c.lh != null ? c.lh : c.y / LH); };
/** 🏃 트랙: h 만큼 한 바퀴를 돈다. 다 풀면 안쪽 잔디(도착선 옆)에서 응원, 바통 터치 중이면 제자리 콩콩 */
function raceTrack(rows) {
  const n = S.n, best = Math.max(0, ...rows.map((r) => r.h || 0)), zc = trackZ(n);
  if (S.racing !== true) S.chars.forEach((c) => { c.pr = 0; c.fin = false; c.mom = 0; c.lastH = null; });   // 새 경기: 모두 출발선부터
  S.chars.forEach((c, i) => {
    const r = rows[i], h = Math.max(0, Math.min(1, r.h || 0));
    c.onLadder = false; c.step = -1; c.ty = 0; c.tdim = 0; c.tagOn = true; c.tsc = n > 6 ? 0.95 : 1.1;
    c.lane = i; c.tpr = r.done ? 1 : h; if (c.pr == null) c.pr = 0;
    if (c.lastH != null && h > c.lastH + 1e-6) c.mom = Math.min(1.5, (c.mom || 0) + 0.6); c.lastH = h;   // 맞히면 기세(빨라짐)
    c.fin = !!r.done;
    if (r.done) { c.tx = 1.3 + (r.done - 1) * 1.15 - Math.min(3, n - 1) * 0.5; c.tz = zc + R0 - 1.7; c.tyaw = 0; }
    if (r.dir < 0) c.slipT = 1.1;
    if (r.pass && !c.wasPass && !r.done) c.hop = 1;
    c.wasPass = !!r.pass;
    const lead = h > 0 && h === best && rows.length > 1;
    c.crown.visible = r.done === 1;
    c.anim = r.done ? 'cheer' : 'idle';
    setFace(c, c.slipT > 0 ? 'sleep' : r.done || lead ? 'happy' : 'normal');
    setTag(c, r.html, 'tr' + (lead ? ' lead' : '') + (n > 6 ? ' sm' : ''));
  });
  S.ladders.forEach((L) => { L.fs = 0; });
  // 앞쪽 위에서 비스듬히 내려다본 타원 전체
  const Ro = outR(n), d = fitDist(SLN + 2 * Ro + 3, 0) * 0.95;
  S.wide = { p: [0, d * 0.62, zc + d * 0.8], l: [0, 0, zc + 1.5], s: [0, 0.06] };
  direct(rows);
}
/* ---------- 🎥 중계 감독: 경기 중 구도를 바꿔 가며 박진감 있게 ----------
   돌아가는 순서: 무리 따라가기(chase) → 1등 가까이(hero) → 전체(wide) → 낮은 앵글(low) …
   사건이 생기면 끊고 바로 붙는다: 1등이 바뀜·완주(부드럽게) / 피버(Stage3D.cue — 딱 자르고 화면 흔들림) */
const ROT = [['wide', 4.5], ['chase', 6.5], ['hero', 4], ['low', 4.5], ['chase', 6], ['wide', 4]];
function direct(rows) {
  const D = S.dir || (S.dir = { k: -1, shot: 'wide', until: S.t + 5, focus: 0, lead: -1, cool: 0, done: [] });
  if (S.racing !== true) { S.racing = true; D.k = 0; D.shot = 'wide'; D.until = S.t + 4.5; D.lead = -1; D.done = rows.map((r) => r.done || 0); }
  // 1등(다 풀지 않은 모둠 중 가장 높은/먼) 바뀜 → 그 모둠에 붙기
  let lead = -1, best = 0.02;
  rows.forEach((r, i) => { if (!r.done && (r.h || 0) > best) { best = r.h; lead = i; } });
  if (lead >= 0 && D.lead >= 0 && lead !== D.lead && S.t > D.cool) shot('hero', lead, 3.2, false, `⚡ 역전! ${S.names[lead] || ''} 1등!`);
  if (lead >= 0) D.lead = lead;
  rows.forEach((r, i) => { if (r.done && !D.done[i]) { D.done[i] = r.done; if (S.t > D.cool) shot('hero', i, 3, false); } });
}
function shot(kind, i, sec, cut, label) {
  const D = S.dir; if (!D) return;
  D.shot = kind; D.focus = i; D.until = S.t + sec; D.cool = S.t + sec + 2.5; D.after = null;
  if (cut) S.cut = true;
  if (label) window.dispatchEvent(new CustomEvent('s3cue', { detail: { text: label, i } }));   // host.js 가 자막으로 띄움
}
/** host.js 가 부름: 피버가 터지면 피버 낸 모둠에 딱 붙었다가 → 전체로 빠져 다른 모둠이 미끄러지는 걸 보여 준다 */
Stage3D.cue = function (kind, i) {
  if (!S.dir || S.mode !== 'race') return;
  if (kind === 'fever') { shot('hero', i, 2.2, true); S.dir.after = 'wide'; S.shake = 0.7; }
};
function nextShot() {
  const D = S.dir;
  if (D.after) { D.shot = D.after; D.after = null; D.until = S.t + 3; return; }
  D.k = (D.k + 1) % ROT.length; D.shot = ROT[D.k][0]; D.until = S.t + ROT[D.k][1];
  if (D.shot === 'hero') D.focus = D.lead >= 0 ? D.lead : 0;
}
function aim() {   // 지금 구도의 카메라 위치·바라보는 곳 (캐릭터를 따라가므로 매 프레임)
  const D = S.dir, W0 = S.wide; if (!D || !W0) return null;
  if (S.t > D.until) nextShot();
  const live = S.chars.filter((c) => c.root.visible);
  if (!live.length || (D.shot === 'wide' && S.stage !== 'track')) return W0;
  const c = S.chars[Math.min(D.focus, S.chars.length - 1)];
  if (S.stage === 'track') {
    const n = S.n, zc = trackZ(n), Ro = outR(n);
    if (D.shot === 'wide') {   // 높이서 천천히 돌아보는 전체
      const W = S.wide, sw = Math.sin(S.t * 0.13) * (SLN * 0.45);
      return { p: [W.p[0] + sw, W.p[1], W.p[2]], l: [W.l[0] + sw * 0.3, W.l[1], W.l[2]], s: W.s };
    }
    const f = D.shot === 'chase' && D.lead >= 0 ? S.chars[D.lead] || c : c;
    if (f.fin) return { p: [f.x, 2.6, f.z + 6.5], l: [f.x, 1.0, f.z], s: [0, 0] };   // 완주한 모둠: 안쪽 잔디에서 응원하는 얼굴
    const hx = f.hx || 1, hz = f.hz || 0, ox = -hz, oz = hx;   // 진행 방향·바깥쪽
    if (D.shot === 'chase') return { fast: 1, p: [f.x - hx * 5.2 + ox * 2.4, 2.5, f.z - hz * 5.2 + oz * 2.4], l: [f.x + hx * 3.5, 0.9, f.z + hz * 3.5], s: [0, 0] };   // 뒤에서 바짝 따라붙기
    if (D.shot === 'hero') return { fast: 1, p: [f.x + hx * 6 + ox * 2.6, 2.4, f.z + hz * 6 + oz * 2.6], l: [f.x - hx * 1.5, 0.9, f.z - hz * 1.5], s: [0, 0] };          // 앞에서 달려오는 얼굴
    const q = ovalAt(Ro + 2.4, (f.pr || 0) + 0.07); return { p: [q.x, 0.55, zc + q.z], l: [f.x, 1.0, f.z], s: [0, -0.02] };                         // low: 앞쪽 트랙 밖 땅바닥에서 지나가는 무리
  }
  const ys = live.map((q) => q.y), my = ys.reduce((a, b) => a + b, 0) / ys.length, top = Math.max(...ys), W = S.n * S.sp + 3.6;
  if (D.shot === 'chase') { const ly = Math.min(LH - 1, Math.max(2.4, (my + top) / 2 + 1.4)), d = fitDist(W, 7.5); return { p: [0, ly + 1.6, d], l: [0, ly, 0], s: [0, 0] }; }
  if (D.shot === 'hero') { const side = c.x < 0 ? 1 : -1; return { p: [c.x + side * 3.2, c.y + 2.4, 7.2], l: [c.x + side * 0.6, c.y + 1.2, 0.3], s: [0, 0] }; }   // 가운데 쪽에서 비스듬히 → 옆 사다리도 함께
  const d = fitDist(W, 0) * 0.62; return { p: [0, 0.6, d], l: [0, Math.min(LH, top + 3), 0], s: [0, -0.02] };        // low: 땅에서 올려다보기
}
/** 시상대: top = [{t, r, s}] (1~3등), rest = [{t, r, s}] */
Stage3D.podium = function (names, top, rest) {
  ensure(names); S.racing = false; S.mode = 'podium'; S.ladderG.visible = false; if (S.trackG) S.trackG.visible = false;
  S.chars.forEach((c) => { c.track = false; if (c.baton) c.baton.visible = false; });
  S.steps.forEach((s) => { s.th = 0; s.delay = 0; });
  const used = {};
  top.forEach((x) => {
    const si = x.r === 1 && !used[0] ? 0 : !used[1] ? 1 : !used[2] ? 2 : -1; if (si < 0) return; used[si] = 1;
    const st = S.steps[si], c = S.chars[x.t];
    st.th = st.full; st.delay = S.t + (si === 2 ? 0.35 : si === 1 ? 1.05 : 1.85); st.h = 0;
    c.onLadder = false; c.tx = st.x; c.tz = 5; c.step = si; c.tyaw = 0; c.tsc = 1.15; c.tdim = 0; c.anim = 'cheer'; c.crown.visible = x.r === 1; setFace(c, 'happy'); c.tagOn = true;
    setTag(c, '<b>' + (x.r === 1 ? '🥇 ' : x.r === 2 ? '🥈 ' : '🥉 ') + esc(names[x.t]) + '</b><i>' + x.s + '점</i>', x.r === 1 ? 'lead big' : 'mid');
  });
  rest.forEach((x, k) => {
    const c = S.chars[x.t], side = k % 2 ? 1 : -1, j = Math.floor(k / 2);
    c.onLadder = false; c.tx = side * (4.4 + (j % 3) * 1.45); c.tz = 4.4 - Math.floor(j / 3) * 1.35; c.ty = 0; c.step = -1; c.tyaw = -side * 0.4; c.tsc = 0.9; c.tdim = 0.1; c.anim = 'clap'; c.crown.visible = false; setFace(c, 'normal'); c.tagOn = true;
    setTag(c, '<b>' + esc(names[x.t]) + '</b><i>' + x.r + '등 · ' + x.s + '점</i>', 'sm');
  });
  setCam([0, 3.3, 5 + 13.4 * Math.max(1, 1.78 / camera.aspect) * (rest.length > 6 ? 1.15 : 1)], [0, 2.0, 5], [0, -0.06]);
};

/* ---------- 매 프레임 ---------- */
function pose(c, t, dt) {
  const moving = c.runT || (!c.onLadder && !(c.track && S.mode === 'race' && !c.fin) && Math.hypot(c.tx - c.x, c.tz - c.z) > 0.25);
  let a = c.anim; if (moving) a = 'run';
  const vy = c.vy || 0;
  if (c.onLadder && a !== 'cheer') a = vy > 0.25 ? 'climb' : vy < -0.25 ? 'slip' : 'hang';
  if (c.track && c.slipT > 0) a = 'slip';                 // 🏃 피버를 맞고 뒤로 밀려남
  if (S.mode === 'race' && a === 'idle' && c.track) a = 'jog';    // 🏃 서 있을 때도 제자리 뛰기
  if (S.mode === 'race' && a === 'hang') a = 'bounce';             // 🪜 매달려서도 가로대 위 콩콩
  let bob = 0, lean = 0, aL = 0, aR = 0, zL = -0.14, zR = 0.14, lL = 0, lR = 0, hx = 0, hz = 0, sq = 1;
  const ph = c.ph, s = Math.sin, ab = Math.abs;
  if (a === 'run') { const tr = c.track && S.mode === 'race', f = tr ? Math.min(1, (c.spd || 0) / 13) : 0, w = tr ? c.lp * 17 + ph : t * 12 + ph; lL = s(w) * (tr ? 0.85 + f * 0.35 : 0.95); lR = -lL; aL = -lL * 1.1; aR = lL * 1.1; bob = ab(Math.cos(w)) * (tr ? 0.08 + f * 0.06 : 0.08); lean = tr ? 0.18 + f * 0.18 : 0.2; }
  else if (a === 'jog') { const w = t * 9 + ph; lL = s(w) * 0.55; lR = -lL; aL = -lL * 0.8 - 0.3; aR = lL * 0.8 - 0.3; zL = -0.2; zR = 0.2; bob = ab(Math.cos(w)) * 0.11; lean = 0.08; hz = s(w * 0.5) * 0.06; }
  else if (a === 'bounce') { const w = t * 7 + ph, j = ab(s(w)); aL = aR = -2.75 + j * 0.15; zL = -0.32 - j * 0.06; zR = 0.32 + j * 0.06; lL = -0.5 + s(w) * 0.35; lR = -0.5 - s(w) * 0.35; bob = j * 0.1; hz = s(w * 0.5) * 0.1; }
  else if (a === 'climb') { const w = t * 11 + ph; aL = -2.6 + s(w) * 0.55; aR = -2.6 - s(w) * 0.55; zL = -0.35; zR = 0.35; lL = -0.6 + s(w) * 0.6; lR = -0.6 - s(w) * 0.6; bob = ab(s(w)) * 0.05; }
  else if (a === 'hang') { const w = t * 2.2 + ph; aL = aR = -2.75; zL = -0.32 - s(w) * 0.04; zR = 0.32 + s(w) * 0.04; lL = -0.25; lR = -0.05; hz = s(w * 0.7) * 0.08; }
  else if (a === 'slip') { const w = t * 26 + ph; aL = aR = -2.9 + s(w) * 0.15; zL = -0.7; zR = 0.7; lL = 0.3 + s(w) * 0.3; lR = 0.3 - s(w) * 0.3; hz = s(w * 0.5) * 0.25; sq = 0.95; }
  else if (a === 'cheer') { const w = t * 6.5 + ph, j = Math.max(0, s(w)); bob = j * (c.onLadder ? 0.12 : 0.42); aL = aR = -2.75 + s(w * 2) * 0.18; zL = -0.3; zR = 0.3; lL = c.onLadder ? -0.3 : (j > 0.15 ? 0.3 : 0); lR = c.onLadder ? -0.05 : -lL; hx = -0.12; }
  else if (a === 'wave') { bob = ab(s(t * 2.6 + ph)) * 0.04; zR = 2.45 + s(t * 9 + ph) * 0.32; aL = s(t * 1.6 + ph) * 0.08; hz = s(t * 2 + ph) * 0.07; }
  else if (a === 'clap') { const w = t * 9 + ph, k = s(w) * 0.5 + 0.5; aL = aR = -1.3; zL = 0.05 + k * 0.42; zR = -zL; bob = ab(s(w / 2)) * 0.03; }
  else if (a === 'sleep') { hx = 0.3 + s(t * 1.1 + ph) * 0.03; hz = 0.1; sq = 0.96; }
  else { bob = s(t * 2 + ph) * 0.012; aL = s(t * 1.5 + ph) * 0.06; aR = -aL; hz = s(t * 0.9 + ph) * 0.05; }
  if (c.hop > 0) { c.hop = Math.max(0, c.hop - dt * 1.9); bob += s((1 - c.hop) * Math.PI) * 0.55; }
  c.rig.position.y = bob; c.rig.rotation.x = lean; c.rig.rotation.z = lerp(c.rig.rotation.z, -(c.bank || 0), 0.15); c.rig.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  c.armL.rotation.set(aL, 0, zL); c.armR.rotation.set(aR, 0, zR); c.legL.rotation.x = lL; c.legR.rotation.x = lR; c.head.rotation.set(hx, 0, hz);
  if (c.face === 'normal') c.eyes.scale.y = ((t * 0.27 + ph) % 1) < 0.035 ? 0.12 : 1;
  c.shadow.visible = !c.onLadder || c.y < 0.3;
}
/* 🏃 멈추지 않는 달리기(2026-12-20, 이어달리기·와글와글·개표 공용 — 세 곳 같은 코드):
   점수 자리(T)보다 뒤면 전력 질주, 앞이면 cap 안에서 조금씩 앞으로(앞설수록 느려져 cap 을 넘지 않음 → 다음 점수 자리를 넘보지 않음).
   점수가 오를 때마다 c.mom(기세)이 붙어 한동안 더 빨리 달린다. 점수 자리가 뒤로 가면(피버·상대 점수로 눈금이 줄어듦) 되돌아감.
   반환 = 새 자리, c.spd = 지금 속도(다리 빠르기·먼지에 씀) */
function pace(c, cur, T, dt, o) {
  c.mom = Math.max(0, (c.mom || 0) - dt * 0.15);
  const ahead = cur - T; let nx, v;
  if (ahead > o.cap) {   // 너무 앞 → 되돌아감
    nx = o.back ? Math.max(T, cur - o.back * dt) : lerp(cur, T + o.cap * 0.5, 1 - Math.pow(0.15, dt)); v = 0;
  } else if (ahead < -0.02) { v = Math.max(o.sprint * (1 + 0.5 * c.mom), -ahead * 3); nx = Math.min(cur + v * dt, T + o.cap * 0.25); }   // 화면이 느려 한 번에 크게 가도 점수 자리를 훌쩍 넘지 않게
  else { v = o.cruise * (1 + c.mom) * Math.max(0, 1 - Math.max(0, ahead) / o.cap); nx = cur + v * dt; }
  c.spd = lerp(c.spd || 0, v, 0.15);
  return Math.min(nx, o.hi);
}
const pFac = (i) => 0.88 + ((i * 37) % 7) / 6 * 0.24;   // 🏃 저마다 타고난 빠르기(0.88~1.12) — 자리는 점수 그대로, 달리는 맛만 다르게
const V = { a: null };
/* 🏃 흙먼지: 달리는 발 뒤로 작은 뭉게 — 미리 만든 30개를 돌려 씀 */
const DUST = { pool: [], k: 0 };
function dust(c, dt) {
  c.dT = (c.dT || 0) - dt; if (c.dT > 0) return; c.dT = 0.07;
  if (!DUST.pool.length) for (let i = 0; i < 30; i++) { const m = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: 0xf3d3b0, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); DUST.pool.push({ m, life: 0 }); }
  const d = DUST.pool[DUST.k++ % DUST.pool.length];
  d.life = 0.55; d.m.visible = true; d.vx = -(c.hx || 0) * 1.5 + (Math.random() - 0.5); d.vz = -(c.hz || 0) * 1.5 + (Math.random() - 0.5);
  d.m.position.set(c.x - (c.hx || 0) * 0.35, 0.12, c.z - (c.hz || 0) * 0.35);
}
function dustTick(dt) {
  DUST.pool.forEach((d) => {
    if (d.life <= 0) { if (d.m.visible) d.m.visible = false; return; }
    d.life -= dt; const u = 1 - d.life / 0.55;
    d.m.position.x += d.vx * dt; d.m.position.z += d.vz * dt; d.m.position.y += dt * 0.5;
    d.m.scale.setScalar(0.12 + u * 0.32); d.m.material.opacity = 0.75 * (1 - u);
  });
}
function frame() {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const dt = Math.min(0.1, clock.getDelta()), t = (S.t += dt), k = 1 - Math.pow(0.001, dt);
  S.steps.forEach((st) => { if (t >= (st.delay || 0)) st.h = lerp(st.h, st.th, 1 - Math.pow(0.0006, dt)); if (st.th === 0) st.h = lerp(st.h, 0, k); st.m.visible = st.h > 0.02; st.m.scale.y = Math.max(0.001, st.h); });
  (S.clouds || []).forEach((g, i) => { g.position.x += dt * (0.25 + i * 0.04); if (g.position.x > 60) g.position.x = -60; });
  S.ladders.forEach((L) => {
    const cur = L.flag.scale.x; const nx = lerp(cur, L.fs ? 1 : 0.001, 1 - Math.pow(0.002, dt)); L.flag.scale.setScalar(Math.max(0.001, nx));
    L.cloth.rotation.y = Math.sin(t * 3 + L.x) * 0.25;
    if (L.ring > 0) { L.ring = Math.max(0, L.ring - dt); L.bell.rotation.z = Math.sin(t * 22) * 0.5 * L.ring; } else L.bell.rotation.z *= 0.9;
  });
  dustTick(dt);
  const fade = new THREE.Color(0x9fb3c8);
  S.chars.forEach((c) => {
    const ox = c.x, oz = c.z, oy = c.y;
    c.bank = 0;
    if (c.track && S.mode === 'race' && !c.fin) {
      // 🏃 타원 길을 따라: 앞으로는 빠르게(초당 13), 뒤로(피버)는 휙(20). 길에서 떨어져 있으면(대기실에서 막 옴) 먼저 길로 달려감
      const r = laneR(c.lane || 0), P = 2 * SLN + 2 * Math.PI * r, op = c.pr;
      // 맞힌 자리까지는 전력 질주, 그 뒤로는 한 문제 몫의 0.9 안에서 조금씩 앞으로(다음 점수 자리는 안 넘음), 피버면 휙 뒤로
      c.pr = pace(c, c.pr * P, c.tpr * P, dt, { sprint: 13 * pFac(c.lane || 0), cruise: 1.0 * pFac(c.lane || 0), cap: 0.9 * (S.stepF || 0.05) * P, back: 20, hi: (c.tpr >= 1 ? 1 : 0.985) * P }) / P;
      const dp = c.pr - op + (c.spd > 0.05 ? 1e-3 : 0);
      c.lp = (c.lp || 0) + dt * (0.7 + Math.min(c.spd, 18) / 10);
      const q = ovalAt(r, c.pr), zc = trackZ(S.n), gx = q.x, gz = zc + q.z, far = Math.hypot(gx - c.x, gz - c.z);
      if (far > 0.6) { const st = Math.min(far, 11 * dt); c.x += (gx - c.x) / far * st; c.z += (gz - c.z) / far * st; c.hx = (gx - c.x) / far || 1; c.hz = (gz - c.z) / far; }
      else { c.x = gx; c.z = gz; c.hx = q.hx; c.hz = q.hz; c.bank = q.curve * (0.06 + Math.min(1, c.spd / 13) * 0.14); }
      c.tyaw = Math.atan2(c.hx, c.hz);
      c.runT = true;   // 경기 중엔 늘 달림
    } else { c.x = lerp(c.x, c.tx, k); c.z = lerp(c.z, c.tz, k); c.runT = false; }
    if (c.step >= 0) c.ty = S.steps[c.step].h;
    if (c.onLadder && S.mode === 'race' && !c.ldDone && c.tph != null) {
      c.lh = pace(c, c.lh * LH, c.tph * LH, dt, { sprint: 3.2, cruise: 0.16 * pFac(S.chars.indexOf(c)), cap: 0.9 * (S.stepF || 0.05) * LH, back: 5.5, hi: (c.tph >= 1 ? 1 : 0.985) * LH }) / LH;
      c.ty = c.lh * LH;
    }
    if (c.onLadder) {
      // 사다리: 오를 때는 한 칸씩 또박또박(빠르게), 미끄러질 때는 쭉 (조금 더 빠르게)
      const d = c.ty - c.y, sp = d > 0 ? 3.2 : 5.5;
      c.y = Math.abs(d) < sp * dt ? c.ty : c.y + Math.sign(d) * sp * dt;
    } else c.y = lerp(c.y, c.ty, 1 - Math.pow(0.00001, dt));
    c.vy = (c.y - oy) / Math.max(dt, 1e-3);
    if (c.slipT > 0) { c.slipT -= dt; if (c.slipT <= 0 && c.face === 'sleep' && S.mode === 'race') setFace(c, 'normal'); }
    const mv = Math.hypot(c.x - ox, c.z - oz) / dt;
    const yawT = mv > 0.9 && !c.onLadder && !(c.track && S.mode === 'race' && !c.fin) ? Math.atan2(c.x - ox, c.z - oz) : c.tyaw;
    if (c.track && S.mode === 'race' && c.runT && c.spd > 4) dust(c, dt);   // 전력 질주일 때만 흙먼지
    c.yaw = lerp(c.yaw, yawT, k); c.sc = lerp(c.sc, c.tsc, k);
    c.root.position.set(c.x, c.y, c.z); c.root.rotation.y = c.yaw; c.rig.parent.scale.setScalar(c.sc); c.shadow.position.y = 0.012 / c.sc;
    pose(c, t, dt);
    if (Math.abs(c.dim - c.tdim) > 0.004) { c.dim = lerp(c.dim, c.tdim, k); c.mats.forEach((m) => m.color.copy(m.userData.base).lerp(fade, c.dim)); }
  });
  let fastCam = false;
  if (S.mode === 'race') { const A = aim(); if (A) { S.cam.tp = A.p; S.cam.tl = A.l; S.tshift = A.s; fastCam = !!A.fast; } }
  const C = S.cam, kc = fastCam ? Math.min(1, k * 1.6) : S.mode === 'race' ? k * 0.38 : k * 0.55;   // 🏃 달리는 모둠을 따라붙는 구도는 바짝   // 경기 중에는 조금 천천히 미끄러지듯 (중계 카메라처럼)
  if (S.cut) { S.cut = false; for (let i = 0; i < 3; i++) { C.p[i] = C.tp[i]; C.l[i] = C.tl[i]; } }
  for (let i = 0; i < 3; i++) { C.p[i] = lerp(C.p[i], C.tp[i], kc); C.l[i] = lerp(C.l[i], C.tl[i], kc); }
  S.shift[0] = lerp(S.shift[0], S.tshift[0], k * 0.55); S.shift[1] = lerp(S.shift[1], S.tshift[1], k * 0.55);
  const sway = S.mode === 'idle' ? Math.sin(t * 0.25) * 2 : Math.sin(t * 0.4) * 0.1;
  let sx = 0, sy = 0; if (S.shake > 0) { S.shake = Math.max(0, S.shake - dt); const a = S.shake * 0.35; sx = (Math.random() - 0.5) * a; sy = (Math.random() - 0.5) * a; }
  camera.position.set(C.p[0] + sway + sx, C.p[1] + sy, C.p[2]); camera.lookAt(C.l[0], C.l[1], C.l[2]);
  const W = innerWidth, Hh = innerHeight; camera.setViewOffset(W, Hh, -S.shift[0] * W, -S.shift[1] * Hh, W, Hh);
  renderer.render(scene, camera);
  placeTags(W, Hh);
}
/** 이름표: 머리 위(기본) 또는 발밑 번호판(ft). 서 있는 화면에서는 겹치면 한 단씩 엇갈려 놓는다 */
function placeTags(W, Hh) {
  const still = S.mode === 'lobby' || S.mode === 'podium';
  const vis = [];
  S.chars.forEach((c) => {
    if (!c.tagOn) { if (c.tag.style.display !== 'none') c.tag.style.display = 'none'; return; }
    if (c.foot) V.a.set(c.x, c.y - 0.03, c.z + 0.42 * c.sc).project(camera);
    else V.a.set(c.x, c.y + (1.78 + c.rig.position.y * 0.5 + (c.crown.visible ? 0.22 : 0)) * c.sc, c.z).project(camera);
    if (V.a.z > 1 || (!still && (Math.abs(V.a.x) > 1.04 || Math.abs(V.a.y) > 1.04))) { c.tag.style.display = 'none'; return; }
    if (c.tag.style.display === 'none') c.tag.style.display = '';
    if (!c.tagW) { c.tag.style.setProperty('--lift', '0px'); c.tagW = c.tag.offsetWidth || 1; c.tagH = c.tag.offsetHeight || 1; c.lift = -1; }
    c.sx = (V.a.x * 0.5 + 0.5) * W; c.sy = (-V.a.y * 0.5 + 0.5) * Hh + (c.foot ? 5 : 0);
    vis.push(c);
  });
  if (still) {
    const big = (c) => (/\bbig\b/.test(c.tag.className) ? 0 : /\bmid\b/.test(c.tag.className) ? 1 : 2);
    vis.sort((p, q) => big(p) - big(q) || p.sx - q.sx);
    const placed = [];
    vis.forEach((c) => {
      const step = c.tagH + 5, l = c.sx - c.tagW / 2 - 3, r = c.sx + c.tagW / 2 + 3;
      const rect = (L) => { const y0 = c.foot ? c.sy + L * step : c.sy - L * step - c.tagH; return [l, y0, r, y0 + c.tagH]; };
      const free = (L) => { const R = rect(L); return R[1] >= 2 && R[3] <= Hh - 2 && !placed.some((p) => R[0] < p[2] && R[2] > p[0] && R[1] < p[3] && R[3] > p[1]); };
      let L = [0, 1, 2, 3].find(free); if (L === undefined) L = 0;
      c.lv = L; placed.push(rect(L));
    });
  }
  vis.forEach((c) => {
    const lift = still ? (c.lv || 0) * (c.tagH + 5) : 0;
    if (lift !== c.lift) { c.lift = lift; c.tag.style.setProperty('--lift', lift + 'px'); }
    const hw = c.tagW / 2 + 4;
    if (W > hw * 2) c.sx = Math.max(hw, Math.min(W - hw, c.sx));
    if (c.foot) c.sy = Math.min(c.sy, Hh - 4 - lift - c.tagH); else c.sy = Math.max(c.sy, 4 + lift + c.tagH);
    c.tag.style.transform = 'translate(-50%,' + (c.foot ? '0' : '-100%') + ') translate(' + c.sx.toFixed(1) + 'px,' + c.sy.toFixed(1) + 'px)';
    c.tag.style.zIndex = String(1000 + Math.round(c.z * 10));
  });
}
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }

async function boot() {
  if (/[?&]3d=0/.test(location.search)) { try { localStorage.setItem('rl_3d', '0'); } catch (e) { } }
  if (/[?&]3d=1/.test(location.search)) { try { localStorage.removeItem('rl_3d'); } catch (e) { } }
  try { if (localStorage.getItem('rl_3d') === '0') return; } catch (e) { }
  if (Math.min(innerWidth, innerHeight) < 520) return;   // 휴대폰으로 진행할 때는 2D
  for (const u of (window.THREE_URLS || CDN)) { try { THREE = await import(u); break; } catch (e) { console.warn('[3D] three.js 를 못 받았어', u); } }
  if (!THREE) return;
  const cv = document.createElement('canvas'); cv.id = 'stage3d';
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { console.warn('[3D] WebGL 을 켜지 못했어 → 2D', e); return; }
  renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
  GRAD = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat); GRAD.minFilter = GRAD.magFilter = THREE.NearestFilter; GRAD.needsUpdate = true;
  camera = new THREE.PerspectiveCamera(36, innerWidth / innerHeight, 0.1, 260); clock = new THREE.Clock(); V.a = new THREE.Vector3();
  tagLayer = document.createElement('div'); tagLayer.id = 's3d-tags';
  geos(); buildWorld(); ensure(['1모둠', '2모둠', '3모둠', '4모둠']);
  document.body.prepend(cv); document.body.appendChild(tagLayer); document.body.classList.add('s3d');
  resize(); addEventListener('resize', resize);
  Stage3D.idle(); Stage3D.on = true; frame();
  window.dispatchEvent(new Event('stage3d'));
}
boot();

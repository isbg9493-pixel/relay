// 🎮 혼자 하기 (solo.html?g=relay|draw|say) — 봇 친구들과 혼자 해 보기
// 📺 TV = 진행 화면(host.html?demo=1&solo=1, 가상 학생 봇이 함께) · 📱 내 화면 = 학생 화면(index.html?demo=1&solo=1&r=방)
// 두 칸이 이 창의 메모리 저장소를 함께 쓴다(js/demo-fb.js). 지금 상태에 맞춰 큰 화면을 저절로 바꾸고, 할 일을 위 띠에 알려 준다.
(function () {
  var Q = new URLSearchParams(location.search), g = Q.get('g') || 'relay';
  var G = {
    relay: { ns: 'rooms', base: '', name: '🪜 이어달리기', start: '🏁 시작!' },
    draw: { ns: 'draw', base: 'draw/', name: '🎨 이어그리기', start: '🎨 시작!' },
    say: { ns: 'say', base: 'say/', name: '🗣️ 이어말하기', start: '🗣️ 시작!' },
  }[g] || null;
  if (!G) { g = 'relay'; G = { ns: 'rooms', base: '', name: '🪜 이어달리기', start: '🏁 시작!' }; }
  var $ = function (id) { return document.getElementById(id); };
  var pill = document.createElement('button'); pill.className = 'tvpill'; pill.textContent = '📺 TV 보기'; pill.hidden = true; pill.onclick = function () { show('tv', true); }; document.body.append(pill);
  var stage = $('stage'), tv = $('tv'), wrap = $('tvwrap'), hint = $('hint'), mepane = $('mepane');
  var extra = Q.get('3d') ? '&3d=' + Q.get('3d') : '';
  $('ttl').textContent = '🎮 혼자 하기 · ' + G.name;
  document.title = '🎮 혼자 하기 · ' + G.name;
  $('back').href = 'index.html' + (g === 'relay' ? '?g=relay' : '');
  window.__FAKEDB = window.__FAKEDB || { root: {}, ls: [], seq: 0 };   // 두 칸이 같이 쓰는 저장소
  tv.src = G.base + 'host.html?demo=1&solo=1' + (g === 'relay' ? '&g=relay' : '') + extra;

  var mode = 'tv', pick = null, pickAt = '', me = null, code = '';
  // 큰 화면 정하기: TV = 진행 화면을 가운데 크게 · 내 화면 = 학생 화면 + (넓으면) 오른쪽 세로 칸에 작은 TV / (좁으면) 'TV 보기' 알약
  function layout() {
    var W = stage.clientWidth, H = stage.clientHeight, s;
    stage.className = 'stage ' + (me ? mode : mode === 'me' ? 'wait' : mode);
    $('bTv').classList.toggle('on', mode === 'tv'); $('bMe').classList.toggle('on', mode === 'me');
    mepane.style.right = '0';
    pill.hidden = true; wrap.style.display = '';
    if (mode === 'tv' || !me) {
      s = Math.min(W / 1280, H / 800);
      wrap.style.cssText = 'left:' + Math.round((W - 1280 * s) / 2) + 'px;top:' + Math.round((H - 800 * s) / 2) + 'px;width:' + Math.round(1280 * s) + 'px;height:' + Math.round(800 * s) + 'px';
    } else if (W >= 1000) {
      var w = Math.round(Math.min(380, W * 0.3)); s = w / 1280;
      mepane.style.right = (w + 24) + 'px';   // 내 화면은 TV 칸만큼 좁게 — 단추를 가리지 않게
      wrap.style.cssText = 'right:12px;top:' + Math.round((H - 800 * s) / 2) + 'px;width:' + w + 'px;height:' + Math.round(800 * s) + 'px';
    } else { s = 0.2; wrap.style.display = 'none'; pill.hidden = false; }
    tv.style.transform = 'scale(' + s + ')';
  }
  function show(m, byUser) { mode = m; if (byUser) pick = m; layout(); }
  $('bTv').onclick = function () { show('tv', true); };
  $('bMe').onclick = function () { if (me) show('me', true); };
  wrap.onclick = function () { if (mode === 'me') show('tv', true); };
  addEventListener('resize', layout);

  // 지금 방 상태 보기 → 큰 화면·할 일 안내
  function room() {
    var R = (window.__FAKEDB.root || {})[G.ns] || {}, ks = Object.keys(R);
    if (code && R[code]) return R[code];
    code = ks[ks.length - 1] || ''; return code ? R[code] : null;
  }
  function loadMe() {
    if (me || !code) return;
    me = document.createElement('iframe'); me.id = 'me'; me.title = '내 화면';
    me.src = G.base + 'index.html?demo=1&solo=1&r=' + code;
    $('meload').remove(); mepane.append(me);
  }
  function tick() {
    var r = room(), want = 'tv', msg = '';
    if (!r) msg = g === 'relay' ? '📺 TV에서 문제 범위를 고르고 [다음 ▶ 방 열기]를 눌러요' : '📺 방을 여는 중…';
    else {
      loadMe();
      var st = r.status || 'lobby', joined = !!(r.players && r.players['demo-me']);
      if (st === 'lobby') {
        if (!joined) { want = 'me'; msg = '📱 내 이름을 쓰고 우리 모둠을 눌러요 (나머지는 봇 친구들이에요 🤖)'; }
        else { want = 'tv'; msg = '📺 TV에서 놀이·규칙을 고르고 [' + G.start + ']을 눌러요'; }
      } else if (st === 'place') { want = 'me'; msg = '📝 배치고사! 내 화면에서 문제를 풀어요 — 끝나면 실력이 고르게 모둠이 정해져요'; }
      else if (st === 'play') { want = 'me'; msg = '📱 내 차례가 오면 내 화면에서! 작은 TV를 누르면 크게 봐요'; }
      else if (st === 'show') { want = 'tv'; msg = '📺 TV에서 공개를 봐요 · 다음 판·점수판은 TV 단추로'; }
      else { want = 'tv'; msg = '🏆 끝! TV에서 [같은 모둠으로 다시]를 누르면 또 할 수 있어요'; }
      var key = st + (joined ? 1 : 0);
      if (key !== pickAt) { pickAt = key; pick = null; }   // 상태가 바뀌면 손으로 고른 화면은 잊음
    }
    hint.textContent = msg;
    var m = pick || want;
    if (m !== mode) show(m);
  }
  layout();
  setInterval(tick, 400);
})();

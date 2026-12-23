/* 전체화면: 위쪽 단추로 주소창과 상태 표시줄을 숨기고, 다시 누르면 되돌립니다.
   - 브라우저는 사람이 누른 순간에만 전체화면을 허락하므로, 열자마자 저절로 켜거나 설정으로 기억하지 않습니다.
   - 이 기능이 없는 브라우저(아이폰 등)에서는 단추를 보이지 않습니다.
   - 낡은 태블릿을 위해 webkit 접두어가 붙은 옛 이름도 함께 찾습니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  function supported() {
    var root = document.documentElement;
    return !!((root.requestFullscreen && document.fullscreenEnabled) ||
              (root.webkitRequestFullscreen && document.webkitFullscreenEnabled));
  }

  function isOn() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }

  function toggle() {
    var root = document.documentElement;
    var on = isOn();
    var target = on ? document : root;
    var fn = on ? (document.exitFullscreen || document.webkitExitFullscreen)
                : (root.requestFullscreen || root.webkitRequestFullscreen);
    var p = fn.call(target);
    /* 거절되면 화면은 그대로이고 단추 글자도 바뀌지 않습니다. 옛 브라우저는 돌려주는 값이 없습니다 */
    if (p && p.then) { p.then(null, function () {}); }
  }

  /* 단추가 아니라 ESC나 뒤로 가기로 빠져나와도 글자가 맞도록, 실제 상태를 보고 고칩니다 */
  function draw() {
    var label = document.getElementById('fullLabel');
    CDB.clear(label);
    label.appendChild(document.createTextNode(isOn() ? '원래대로' : '전체화면'));
    CDB.board.fitFont();
  }

  function start() {
    if (!supported()) { return; }
    /* body의 클래스는 화면을 다시 그릴 때마다 새로 쓰이므로(core/board.js) 하늘에 붙입니다 */
    document.getElementById('sky').className = 'has-full';
    document.getElementById('btnFull').onclick = toggle;
    document.addEventListener('fullscreenchange', draw, false);
    document.addEventListener('webkitfullscreenchange', draw, false);
    draw();
  }

  CDB.fullscreen = { start: start, toggle: toggle, isOn: isOn, supported: supported };
})();

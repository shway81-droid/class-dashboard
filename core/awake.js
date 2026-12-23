/* 화면 켜 두기: 대시보드가 보이는 동안 태블릿이 저절로 화면을 끄지 않게 부탁합니다 (Wake Lock).
   - 브라우저가 언제든 거둘 수 있어서(화면을 껐다 켬, 배터리 부족 등) 1초마다 살펴 다시 부탁합니다.
   - 이 기능이 없는 낡은 브라우저에서는 아무 일도 하지 않고, 꾸미기에 그 사실을 알립니다.
   설정(cdb.settings) keepAwake: 'day' 하교 뒤 어두운 화면에서는 놓아 줌(처음 값), 'always' 늘, 'off' 끔 */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var RETRY_MS = 15 * 1000;
  var lock = null;
  var asking = false;
  var failed = false;
  var lastAsk = 0;

  /* 지금 켜 두어야 하는지 (순수 계산) */
  function wanted(mode, dark, hidden) {
    if (hidden || mode === 'off') { return false; }
    return mode === 'always' || !dark;
  }

  function mode() {
    var m = CDB.board.getSettings().keepAwake;
    return m === 'always' || m === 'off' ? m : 'day';
  }

  function supported() {
    return !!(window.navigator && navigator.wakeLock && navigator.wakeLock.request);
  }

  function needed() {
    return wanted(mode(), CDB.night.isShown(), !!document.hidden);
  }

  /* 꾸미기가 열려 있으면 상태 글을 바로 고칩니다 */
  function changed() {
    if (CDB.editor.isOpen()) { CDB.editor.redraw(); }
  }

  function letGo() {
    var old = lock;
    lock = null;
    if (old) { old.release().then(null, function () {}); }
  }

  function ask() {
    asking = true;
    lastAsk = new Date().getTime();
    navigator.wakeLock.request('screen').then(function (got) {
      asking = false;
      failed = false;
      lock = got;
      got.addEventListener('release', function () {
        if (lock === got) { lock = null; }
      });
      if (!needed()) { letGo(); } /* 기다리는 사이에 필요 없어진 때 */
      changed();
    }, function () {
      var first = !failed;
      asking = false;
      failed = true;
      if (first) { changed(); }
    });
  }

  /* now가 참이면 실패한 뒤라도 기다리지 않고 바로 부탁합니다 */
  function check(now) {
    if (!supported()) { return; }
    if (!needed()) { letGo(); return; }
    if (lock || asking) { return; }
    if (failed && now !== true && Math.abs(new Date().getTime() - lastAsk) < RETRY_MS) { return; }
    ask();
  }

  function status() {
    if (mode() === 'off') { return '태블릿에 정해 둔 시간이 지나면 화면이 꺼집니다.'; }
    if (!supported()) { return '이 브라우저에는 화면을 켜 두는 기능이 없습니다. 크롬을 새 버전으로 올리거나, 태블릿 설정의 디스플레이에서 자동 꺼짐 시간을 길게 해 주세요.'; }
    if (lock) {
      return '✔ 지금 화면을 켜 두고 있습니다.' + (mode() === 'day' && CDB.night.times().start ? ' 하교 뒤 어두운 화면이 되면 태블릿이 저절로 꺼지고, 아침에 전원 버튼을 한 번 누르면 됩니다.' : ' 밤에도 켜져 있으니 충전기에 꽂아 두세요.');
    }
    if (failed) { return '태블릿이 화면 켜 두기를 받아 주지 않았습니다. 절전 모드를 끄고 충전기에 꽂아 주세요. 15초마다 다시 해 봅니다.'; }
    return '화면 켜 두기를 준비하고 있습니다.';
  }

  function start() {
    function now() { check(true); }
    if (document.addEventListener) {
      document.addEventListener('visibilitychange', now, false);
      document.addEventListener('click', now, true);
    }
    window.setInterval(check, 1000);
    check();
  }

  CDB.awake = { start: start, check: check, mode: mode, status: status, wanted: wanted, isOn: function () { return !!lock; } };
})();

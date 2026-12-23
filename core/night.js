/* 하교 뒤 어두운 화면: 정한 시각이 지나면 검은 바탕에 시계만 남깁니다 (잔상과 배터리 때문).
   화면을 누르면 대시보드가 다시 보이고, 1분 동안 만지지 않으면 다시 어두워집니다.
   꾸미기나 입력 화면이 열려 있는 동안에는 어두워지지 않습니다.
   같은 자리에 글자가 오래 남지 않도록 시계 자리를 1분마다 옮깁니다.
   설정(cdb.settings): nightStart "16:30" (''이면 끔), nightEnd "07:30" */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;
  var S = CDB.school;
  var AWAKE_MS = 60 * 1000;
  var screen = null;
  var forced = false; /* 꾸미기에서 '미리 보기'를 누른 때 */
  var lastTouch = new Date().getTime();
  var drawn = '';

  function times() {
    var s = CDB.board.getSettings();
    return {
      start: typeof s.nightStart === 'string' ? s.nightStart : '16:30',
      end: typeof s.nightEnd === 'string' ? s.nightEnd : '07:30'
    };
  }

  function drawClock() {
    var d = new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    var key = h + ':' + m;
    var box;
    if (key === drawn) { return; }
    drawn = key;
    CDB.clear(screen);
    box = el('div', 'night-clock');
    box.style.left = (8 + (m * 17) % 45) + '%';
    box.style.top = (10 + (m * 11) % 50) + '%';
    box.appendChild(el('div', 'night-date', S.dateText(S.toYmd(d), true)));
    box.appendChild(el('div', 'night-time', (h < 12 ? '오전 ' : '오후 ') + (h % 12 === 0 ? 12 : h % 12) + ':' + CDB.rules.pad(m)));
    screen.appendChild(box);
  }

  function show() {
    if (!screen) {
      screen = el('div', 'night');
      screen.onclick = wake;
      drawn = '';
      document.body.appendChild(screen);
      CDB.board.pause(true);
    }
    drawClock();
  }

  function hide() {
    if (!screen) { return; }
    screen.parentNode.removeChild(screen);
    screen = null;
    CDB.board.pause(false);
  }

  function wake() {
    forced = false;
    lastTouch = new Date().getTime();
    hide();
  }

  function tick() {
    var t = times();
    var d = new Date();
    var night = S.isNight(d.getHours() * 60 + d.getMinutes(), S.minutes(t.start), S.minutes(t.end));
    var idle = Math.abs(d.getTime() - lastTouch) > AWAKE_MS;
    if (document.querySelector('.overlay')) {
      /* 창을 닫은 뒤에도 1분은 밝게 둡니다 */
      lastTouch = d.getTime();
      return;
    }
    if (forced || (night && idle)) { show(); } else { hide(); }
  }

  function touched() {
    lastTouch = new Date().getTime();
  }

  function start() {
    if (document.addEventListener) {
      document.addEventListener('touchstart', touched, true);
      document.addEventListener('mousedown', touched, true);
      document.addEventListener('keydown', function () { if (screen) { wake(); } else { touched(); } }, true);
    }
    window.setInterval(tick, 1000);
  }

  function preview() {
    forced = true;
    tick();
  }

  CDB.night = { start: start, preview: preview, times: times, isShown: function () { return !!screen; } };
})();

/* 날짜와 시계 (조사 1번): 맨 위 하늘 왼쪽에 크게 떠 있습니다. 기기 시계를 그대로 씁니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var DAYS = ['일', '월', '화', '수', '목', '금', '토'];

  CDB.registerWidget({
    id: 'clock', name: '날짜와 시계', icon: '⏰', number: 1, bundle: '아침',
    zone: 'header', side: 'left',
    refresh: 1,
    render: function (box) {
      var d = new Date();
      var h = d.getHours();
      var wrap = el('div', 'h-clock');
      var time = el('div', 'h-time');
      var colon = el('span', 'h-colon', ':');
      /* 쌍점을 1초마다 깜빡여 시계가 살아 있음을 보여 줍니다 */
      colon.style.visibility = d.getSeconds() % 2 ? 'hidden' : 'visible';
      wrap.appendChild(el('div', 'h-date', (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + DAYS[d.getDay()] + '요일'));
      time.appendChild(el('span', 'h-ampm', h < 12 ? '오전' : '오후'));
      time.appendChild(document.createTextNode(String(h % 12 === 0 ? 12 : h % 12)));
      time.appendChild(colon);
      time.appendChild(document.createTextNode(CDB.rules.pad(d.getMinutes())));
      wrap.appendChild(time);
      box.appendChild(wrap);
    }
  });
})();

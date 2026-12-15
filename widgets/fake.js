/* 가짜 위젯 6개: 2단계(틀)를 확인하기 위한 임시 위젯입니다.
   내용은 모두 지어낸 것이고, 3·4단계에서 진짜 위젯 파일로 바꾸면서 이 파일은 지웁니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function lines(box, list, cls) {
    var i;
    for (i = 0; i < list.length; i++) { box.appendChild(el('div', cls || '', list[i])); }
  }

  function big(box, text, rem) {
    var node = el('div', '', text);
    node.style.fontSize = rem + 'rem';
    node.style.fontWeight = 'bold';
    node.style.lineHeight = '1.2';
    box.appendChild(node);
    return node;
  }

  function small(box, text) {
    var node = el('div', '', text);
    node.style.fontSize = '0.95rem';
    node.style.color = '#55606e';
    box.appendChild(node);
    return node;
  }

  CDB.registerWidget({
    id: 'fake-meal', name: '가짜 급식', number: 7, bundle: '아침', size: 'L', needs: ['학교'],
    render: function (box, ctx) {
      var menu = ['카레라이스', '달걀국', '닭강정', '깍두기', '귤'];
      if (ctx.size === 'S') { menu = menu.slice(0, 3); }
      lines(box, menu);
      if (ctx.size === 'L') { small(box, '642 kcal'); }
    }
  });

  CDB.registerWidget({
    id: 'fake-weather', name: '가짜 날씨', number: 2, bundle: '아침', size: 'M', needs: ['위치'],
    render: function (box, ctx) {
      big(box, '7°  구름 조금', ctx.size === 'S' ? 1.6 : 2.6);
      small(box, '최고 9° / 최저 2°');
      if (ctx.size !== 'S') { small(box, '13시 8° · 14시 9° · 15시 8°'); }
    }
  });

  CDB.registerWidget({
    id: 'fake-clock', name: '가짜 시계', number: 1, bundle: '아침', size: 'S',
    refresh: 1, /* 1초마다 다시 그려 '새로 고치는 주기'가 도는지 봅니다 */
    render: function (box, ctx) {
      var d = new Date();
      var days = ['일', '월', '화', '수', '목', '금', '토'];
      big(box, pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()), ctx.size === 'S' ? 2.2 : 4);
      small(box, (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + days[d.getDay()] + '요일');
    }
  });

  CDB.registerWidget({
    id: 'fake-duty', name: '가짜 당번', number: 32, bundle: '운영', size: 'S', needs: ['명단'], privacy: '이름',
    render: function (box) {
      /* 이름 대신 번호로 표시하는 예 */
      big(box, '7번 · 8번', 1.8);
      small(box, '오늘의 당번');
    }
  });

  CDB.registerWidget({
    id: 'fake-timetable', name: '가짜 시간표', number: 13, bundle: '아침', size: 'L', needs: ['시간표'],
    render: function (box, ctx) {
      var subjects = ['국어', '수학', '사회', '체육', '과학', '미술'];
      var i, row;
      for (i = 0; i < subjects.length; i++) {
        if (ctx.size === 'S' && i > 2) { break; }
        row = el('div', '', (i + 1) + '교시  ' + subjects[i]);
        if (i === 2) { /* 지금 교시 강조 흉내 */
          row.style.fontWeight = 'bold';
          row.style.color = '#1f5fbf';
        }
        box.appendChild(row);
      }
    }
  });

  CDB.registerWidget({
    id: 'fake-notice', name: '가짜 알림장', number: 22, bundle: '알림', size: 'M',
    render: function (box, ctx) {
      var notes = ['1. 받아쓰기 연습하기', '2. 실내화 가져오기', '3. 가정통신문 확인'];
      if (ctx.size === 'S') { notes = notes.slice(0, 2); }
      lines(box, notes);
    }
  });
})();

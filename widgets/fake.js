/* 가짜 위젯: 아직 만들지 않은 입력 위젯(시간표, 알림장, 숙제와 준비물, 당번, D-day)의 자리를 채우는 임시 위젯입니다.
   내용은 모두 지어낸 것이고, 4단계에서 진짜 위젯 파일로 바꾸면서 이 파일은 지웁니다.
   모양은 core/style.css의 함께 쓰는 이름(w-list, w-item, w-num, w-check, h-clock, h-weather ...)만 붙여 만듭니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* 줄 목록 한 줄: [앞 표시] 글 [옆 글] */
  function item(list, text, lead, side, cls) {
    var row = el('div', 'w-item' + (cls ? ' ' + cls : ''));
    if (lead) { row.appendChild(lead); }
    row.appendChild(el('span', 'w-item-text', text));
    if (side) { row.appendChild(el('span', 'w-item-side w-accent', side)); }
    list.appendChild(row);
    return row;
  }


  CDB.registerWidget({
    id: 'fake-timetable', name: '오늘 시간표', icon: '📚', color: 'sky', number: 13, bundle: '아침', size: 'L', needs: ['시간표'],
    render: function (box, ctx) {
      var subjects = ['국어', '수학', '사회', '체육', '과학', '미술'];
      var list = el('div', 'w-list');
      var i, now, done;
      for (i = 0; i < subjects.length; i++) {
        if (ctx.size === 'S' && i > 3) { break; }
        /* 3교시를 '지금 교시'로 띄우고, 지나간 교시는 흐리게 하는 흉내 */
        now = i === 2;
        done = i < 2;
        item(list, subjects[i], el('span', now ? 'w-num w-fill' : 'w-num', i + 1), now ? '지금' : '', now ? 'w-tint' : done ? 'w-item-done' : '');
      }
      box.appendChild(list);
    }
  });

  CDB.registerWidget({
    id: 'fake-notice', name: '알림장', icon: '📝', color: 'rose', number: 22, bundle: '알림', size: 'M',
    render: function (box) {
      var notes = ['받아쓰기 연습하기', '실내화 가져오기', '가정통신문 확인'];
      var list = el('div', 'w-list');
      var i;
      for (i = 0; i < notes.length; i++) { item(list, notes[i], el('span', 'w-num', i + 1)); }
      box.appendChild(list);
    }
  });

  CDB.registerWidget({
    id: 'fake-supplies', name: '숙제와 준비물', icon: '🎒', color: 'mint', number: 23, bundle: '알림', size: 'M',
    render: function (box) {
      var things = [['수학 익힘책 32쪽', '내일까지'], ['독서 기록장', '금요일'], ['리코더, 색연필', '준비물']];
      var list = el('div', 'w-list');
      var i;
      for (i = 0; i < things.length; i++) { item(list, things[i][0], el('span', 'w-check w-accent'), things[i][1]); }
      box.appendChild(list);
    }
  });

  CDB.registerWidget({
    id: 'fake-duty', name: '오늘의 당번', icon: '🧹', color: 'lemon', number: 32, bundle: '운영', size: 'S', needs: ['명단'], privacy: '이름',
    render: function (box) {
      /* 이름 대신 번호로 표시하는 예 */
      var wrap = el('div', 'w-center');
      var row = el('div', '');
      row.appendChild(el('span', 'w-num w-num-big w-tint', '7'));
      row.appendChild(el('span', 'w-num w-num-big w-tint', '8'));
      wrap.appendChild(row);
      wrap.appendChild(el('div', 'w-sub', '7번 · 8번'));
      box.appendChild(wrap);
    }
  });

  CDB.registerWidget({
    id: 'fake-dday', name: '겨울방학까지', icon: '🎄', color: 'lilac', number: 9, bundle: '아침', size: 'S',
    render: function (box) {
      var wrap = el('div', 'w-center');
      wrap.appendChild(el('div', 'w-big w-accent', 'D-16'));
      wrap.appendChild(el('div', 'w-sub', '12월 31일 방학식'));
      box.appendChild(wrap);
    }
  });
})();

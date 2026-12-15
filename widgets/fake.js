/* 가짜 위젯: 2단계(틀)를 확인하기 위한 임시 위젯입니다.
   내용은 모두 지어낸 것이고, 3·4단계에서 진짜 위젯 파일로 바꾸면서 이 파일은 지웁니다.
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

  /* ---------- 머리띠 ---------- */

  CDB.registerWidget({
    id: 'fake-clock', name: '시계', icon: '⏰', number: 1, bundle: '아침', zone: 'header', side: 'left',
    refresh: 1, /* 1초마다 다시 그려 '새로 고치는 주기'가 도는지 봅니다 */
    render: function (box) {
      var d = new Date();
      var days = ['일', '월', '화', '수', '목', '금', '토'];
      var h = d.getHours();
      var wrap = el('div', 'h-clock');
      var time = el('div', 'h-time');
      var colon = el('span', 'h-colon', ':');
      /* 쌍점을 1초마다 깜빡여 시계가 살아 있음을 보여 줍니다 */
      colon.style.visibility = d.getSeconds() % 2 ? 'hidden' : 'visible';
      wrap.appendChild(el('div', 'h-date', (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + days[d.getDay()] + '요일'));
      time.appendChild(el('span', 'h-ampm', h < 12 ? '오전' : '오후'));
      time.appendChild(document.createTextNode(String(h % 12 === 0 ? 12 : h % 12)));
      time.appendChild(colon);
      time.appendChild(document.createTextNode(pad(d.getMinutes())));
      wrap.appendChild(time);
      box.appendChild(wrap);
    }
  });

  CDB.registerWidget({
    id: 'fake-weather', name: '날씨와 미세먼지', icon: '⛅', number: 2, bundle: '아침', zone: 'header', side: 'right', needs: ['위치'],
    render: function (box) {
      var card = el('div', 'h-weather');
      var row = el('div', 'h-row');
      var dust = el('div', 'h-dust h-dust-good', '미세먼지');
      var text = el('div', 'h-text');
      var hours = [['12시', '☀️', '8°'], ['13시', '⛅', '9°'], ['14시', '⛅', '9°'], ['15시', '☁️', '8°']];
      var line = el('div', 'h-line');
      var i, hour;

      dust.appendChild(el('b', '', '😊'));
      dust.appendChild(document.createTextNode('좋음'));
      row.appendChild(dust);
      row.appendChild(el('div', 'h-icon', '⛅'));
      row.appendChild(el('div', 'h-temp', '7°'));
      text.appendChild(el('b', '', '구름 조금'));
      text.appendChild(el('div', '', '최고 9° · 최저 2°'));
      text.appendChild(el('div', '', '미세 10 · 초미세 9'));
      row.appendChild(text);
      for (i = 0; i < hours.length; i++) {
        hour = el('div', 'h-hour', hours[i][0]);
        hour.appendChild(el('div', '', hours[i][1]));
        hour.appendChild(el('b', '', hours[i][2]));
        row.appendChild(hour);
      }
      card.appendChild(row);

      /* 바깥놀이 신호등 한 줄 */
      line.appendChild(el('b', '', '바깥놀이'));
      line.appendChild(el('span', 'h-light h-light-go'));
      line.appendChild(document.createTextNode('운동장에서 놀기 좋은 날씨예요'));
      card.appendChild(line);
      box.appendChild(card);
    }
  });

  /* ---------- 격자 ---------- */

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
    id: 'fake-meal', name: '오늘 급식', icon: '🍚', color: 'peach', number: 7, bundle: '아침', size: 'M', needs: ['학교'],
    render: function (box, ctx) {
      var menu = ['카레라이스', '달걀국', '닭강정', '깍두기', '귤'];
      var list, i, foot;
      if (ctx.size === 'M') {
        /* 한 칸 높이에는 두 줄로 나눠 담고, 마지막 칸에 열량을 넣습니다 */
        list = el('div', 'w-cols');
        for (i = 0; i < menu.length; i++) { list.appendChild(el('div', 'w-item', menu[i])); }
        foot = el('div', 'w-item');
        foot.appendChild(el('span', 'w-badge w-tint w-accent', '642 kcal'));
        list.appendChild(foot);
        box.appendChild(list);
        return;
      }
      list = el('div', 'w-list');
      if (ctx.size === 'S') { menu = menu.slice(0, 4); }
      for (i = 0; i < menu.length; i++) { item(list, menu[i]); }
      if (ctx.size === 'L') {
        foot = el('div', 'w-foot');
        foot.appendChild(el('span', 'w-badge w-tint w-accent', '642 kcal'));
        list.appendChild(foot);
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

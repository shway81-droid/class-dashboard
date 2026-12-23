/* D-day (조사 9번), 급훈 (조사 44번), 생일 (조사 85번): 한 번 넣어 두면 손댈 일이 거의 없는 세 위젯입니다.
   D-day는 학사일정(나이스)의 행사와 방학을 저절로 더합니다(설정 ddayAuto가 false면 끔, ddayHide: { 이름: true }는 숨긴 것).
   저장 모양: cdb.dday = [{ name, date: "2026-12-31" }], cdb.motto = { text, sub }
   생일은 우리 반 명단(cdb.roster)에서 읽습니다. 월과 일만 쓰고, 학생별로 표시를 끌 수 있습니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var S = CDB.school;

  function message(box, text) {
    var wrap = el('div', 'w-center');
    wrap.appendChild(el('div', 'w-msg', text));
    box.appendChild(wrap);
  }

  /* ---------- D-day ---------- */
  function autoEvents() {
    return CDB.board.getSettings().ddayAuto === false ? [] : CDB.sources.scheduleEvents();
  }

  function renderDday(box, ctx) {
    var list = S.ddayList(S.mergeDday(CDB.store.get('dday', []), autoEvents(), CDB.board.getSettings().ddayHide), S.toYmd(new Date()));
    var wrap, rows, i, row, max;

    if (!list.length) { return message(box, '카드를 눌러 기다리는 날을 넣어 주세요'); }

    if (ctx.size === 'S' || list.length === 1) {
      wrap = el('div', 'w-center');
      wrap.appendChild(el('div', 'w-big w-accent', list[0].label));
      wrap.appendChild(el('div', 'w-sub', list[0].name + ' · ' + S.dateText(list[0].date)));
      box.appendChild(wrap);
      return;
    }

    /* 보통과 크게: 가까운 것부터 여러 개 */
    max = ctx.size === 'L' ? 6 : 3;
    rows = el('div', 'w-list');
    for (i = 0; i < list.length && i < max; i++) {
      row = el('div', 'w-item' + (i === 0 ? ' w-tint' : '') + (list[i].name.length > 9 ? ' w-item-long' : ''));
      row.appendChild(el('span', 'w-dday w-accent', list[i].label));
      row.appendChild(el('span', 'w-item-text', list[i].name));
      row.appendChild(el('span', 'w-item-side w-item-time', S.dateText(list[i].date)));
      rows.appendChild(row);
    }
    box.appendChild(rows);
  }

  function editDday() {
    var F = CDB.form;
    var saved = CDB.store.get('dday', []);
    var settings = CDB.board.getSettings();
    var hide = settings.ddayHide || {};
    var events = CDB.sources.scheduleEvents();
    var shows = []; /* [{ name, box }] */
    var rows = [];
    var table, autoOn;

    function addRow(ev) {
      var tr = el('div', 'fm-tr');
      var r = { name: F.input(ev ? ev.name : '', '예: 겨울방학', 'fm-in-name'), date: F.input(ev ? ev.date : '', '', 'fm-in-date') };
      var cell;
      /* 날짜 고르기를 지원하는 브라우저에서는 달력이 뜨고, 아니면 2026-12-31처럼 직접 넣습니다 */
      try { r.date.setAttribute('type', 'date'); } catch (e) { /* 낡은 브라우저는 글자 칸 그대로 */ }
      cell = el('span', 'fm-td fm-td-name');
      cell.appendChild(r.name);
      tr.appendChild(cell);
      cell = el('span', 'fm-td');
      cell.appendChild(r.date);
      cell.appendChild(F.button('지우기', 'btn btn-warn', function () { r.name.value = ''; r.date.value = ''; }));
      tr.appendChild(cell);
      table.appendChild(tr);
      rows.push(r);
    }

    F.open({
      title: 'D-day',
      note: '방학, 체험학습처럼 기다리는 날입니다. 가장 가까운 날부터 보여 주고, 지난 날은 저절로 사라집니다.',
      build: function (body) {
        var i, c;

        F.heading(body, '학사일정에서 자동으로', '나이스에 등록된 우리 학교 행사와 방학을 저절로 보여 줍니다. 보이지 않게 할 것은 표시를 끕니다.');
        autoOn = F.check(settings.ddayAuto !== false, '학사일정을 D-day에 보여 주기');
        body.appendChild(autoOn);
        if (!CDB.sources.getSchool()) { body.appendChild(el('p', 'ed-note ed-note-warn', '먼저 꾸미기에서 우리 학교를 골라 주세요.')); }
        else if (!events.length) { body.appendChild(el('p', 'ed-note', '다가오는 학사일정이 아직 없습니다. 받는 중이면 잠시 뒤에 다시 열어 주세요.')); }
        for (i = 0; i < events.length && i < 12; i++) {
          c = F.check(!hide[events[i].name], events[i].name + ' · ' + S.dateText(S.dateKey(events[i].date), true));
          shows.push({ name: events[i].name, box: c.box });
          body.appendChild(c);
        }
        if (!CDB.sources.getClass() && events.length) { body.appendChild(el('p', 'ed-note', '시간표에서 학년과 반을 넣으면 우리 학년 행사만 보입니다.')); }

        F.heading(body, '직접 넣기');
        table = el('div', 'fm-table');
        body.appendChild(table);
        for (i = 0; i < saved.length; i++) { addRow(saved[i]); }
        for (i = saved.length; i < 3; i++) { addRow(null); }
        body.appendChild(F.button('+ 줄 더하기', 'btn', function () { addRow(null); }));
        body.appendChild(el('p', 'ed-note', '날짜 칸에 달력이 뜨지 않으면 2026-12-31처럼 넣습니다.'));
      },
      save: function () {
        var out = [];
        var today = S.toYmd(new Date());
        var i, name, date, key;
        for (i = 0; i < shows.length; i++) {
          if (shows[i].box.checked) { delete hide[shows[i].name]; } else { hide[shows[i].name] = true; }
        }
        for (i = 0; i < rows.length; i++) {
          name = F.trim(rows[i].name.value);
          date = F.trim(rows[i].date.value);
          if (!name && !date) { continue; }
          key = S.dateKey(date);
          if (!name || !key) { return (i + 1) + '번째 줄을 다시 봐 주세요. 이름과 날짜(2026-12-31)가 모두 있어야 합니다.'; }
          /* 지난 날은 저장하지 않습니다 */
          if (key < today) { continue; }
          out.push({ name: name, date: key.substring(0, 4) + '-' + key.substring(4, 6) + '-' + key.substring(6, 8) });
        }
        CDB.store.set('dday', out);
        settings.ddayAuto = !!autoOn.box.checked;
        settings.ddayHide = hide;
        CDB.board.saveSettings(settings);
      }
    });
  }

  CDB.registerWidget({
    id: 'dday', name: 'D-day', icon: '🗓️', color: 'lilac', number: 9, bundle: '아침', size: 'S',
    refresh: 600,
    render: renderDday,
    edit: editDday
  });

  /* ---------- 급훈 ---------- */
  function renderMotto(box, ctx) {
    var motto = CDB.store.get('motto', null);
    var text = motto ? motto.text : '';
    var wrap, big, len, size;

    if (!text) { return message(box, '카드를 눌러 급훈을 넣어 주세요'); }

    /* 글자 수에 맞춰 크기를 고릅니다. 칸이 크면 더 크게 */
    len = text.length;
    size = len <= 8 ? 2.5 : len <= 14 ? 1.9 : len <= 24 ? 1.45 : 1.1;
    if (ctx.size === 'S') { size = size * 0.6; }
    if (ctx.size === 'L') { size = size * 1.7; }

    wrap = el('div', 'w-center');
    big = el('div', 'w-motto', text);
    big.style.fontSize = size + 'rem';
    wrap.appendChild(big);
    if (motto.sub) { wrap.appendChild(el('div', 'w-sub', motto.sub)); }
    box.appendChild(wrap);
  }

  function editMotto() {
    var F = CDB.form;
    var motto = CDB.store.get('motto', null) || {};
    var text, sub;
    F.open({
      title: '급훈',
      note: '글자 수에 맞춰 크기가 저절로 조절됩니다.',
      build: function (body) {
        text = F.input(motto.text, '예: 서로 돕고 함께 자라는 우리', 'fm-in-wide');
        F.row(body, '급훈', text);
        sub = F.input(motto.sub, '예: 5학년 2반', 'fm-in-wide');
        F.row(body, '아래 작은 글', sub, '학급 이름이나 학급 목표. 비워 두어도 됩니다.');
      },
      save: function () {
        CDB.store.set('motto', { text: F.trim(text.value), sub: F.trim(sub.value) });
      }
    });
  }

  CDB.registerWidget({
    id: 'motto', name: '급훈', icon: '🌱', color: 'mint', number: 44, bundle: '운영', size: 'M',
    render: renderMotto,
    edit: editMotto
  });

  /* ---------- 생일 ---------- */
  function renderBirthday(box, ctx) {
    var roster = CDB.roster.get();
    var today = S.toYmd(new Date());
    var month = parseInt(today.substring(4, 6), 10);
    var list = S.birthdaysIn(roster, today);
    var todays = [];
    var i, wrap, row, rows, max, day;

    if (!roster.students.length) { return message(box, '카드를 눌러 명단에 생일을 넣어 주세요'); }
    if (!list.length) { return message(box, month + '월에는 생일이 없어요'); }

    for (i = 0; i < list.length; i++) { if (list[i].today) { todays.push(S.displayName(roster, list[i].number)); } }

    if (todays.length) {
      wrap = el('div', 'w-center');
      /* 여러 명이면 이름이 다 보이도록 그림을 빼고 글자를 줄입니다 */
      if (todays.length < 3 || ctx.size === 'L') { wrap.appendChild(el('div', 'w-cake', '🎂')); }
      wrap.appendChild(el('div', 'w-birthday w-accent' + (todays.length > 2 ? ' w-birthday-many' : ''), todays.join(' · ')));
      wrap.appendChild(el('div', 'w-sub', '오늘 생일이에요. 축하해요!'));
      box.appendChild(wrap);
      return;
    }

    /* 오늘 생일이 없으면 이번 달 생일을 날짜 순으로. 다가올 날부터 채웁니다 */
    day = parseInt(today.substring(6, 8), 10);
    max = ctx.size === 'L' ? 7 : 3;
    while (list.length > max && list[0].day < day) { list.shift(); }
    rows = el('div', 'w-list');
    for (i = 0; i < list.length && i < max; i++) {
      row = el('div', 'w-item' + (list[i].day < day ? ' w-item-done' : ''));
      row.appendChild(el('span', 'w-dday w-accent', list[i].day + '일'));
      row.appendChild(el('span', 'w-item-text', S.displayName(roster, list[i].number)));
      rows.appendChild(row);
    }
    box.appendChild(rows);
  }

  CDB.registerWidget({
    id: 'birthday', name: '이달의 생일', icon: '🎂', color: 'peach', number: 85, bundle: '운영', size: 'S',
    needs: ['명단'], privacy: '이름',
    refresh: 600,
    render: renderBirthday,
    edit: function () { CDB.roster.edit(); }
  });
})();

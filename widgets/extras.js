/* D-day (조사 9번), 급훈 (조사 44번), 생일 (조사 85번): 한 번 넣어 두면 손댈 일이 거의 없는 세 위젯입니다.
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
  function renderDday(box, ctx) {
    var list = S.ddayList(CDB.store.get('dday', []), S.toYmd(new Date()));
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
      row = el('div', 'w-item' + (i === 0 ? ' w-tint' : ''));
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
    var rows = [];
    var table;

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
      note: '방학, 체험학습, 졸업처럼 기다리는 날을 넣습니다. 가장 가까운 날부터 보여 주고, 지난 날은 저절로 사라집니다.',
      build: function (body) {
        var i;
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
      wrap.appendChild(el('div', 'w-cake', '🎂'));
      wrap.appendChild(el('div', 'w-birthday w-accent', todays.join(' · ')));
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

/* 알림장 (조사 22번), 숙제와 준비물 (조사 23·24번): 입력 화면 하나에서 세 칸을 함께 넣고 날짜별로 저장합니다.
   오늘 것이 없으면 가장 최근 것을 보여 주므로, 아침에는 어제 쓴 알림장과 '오늘 준비물'이 보입니다.
   하교 시각이 지나면 준비물을 숙제보다 앞에 보여 줍니다.
   저장 모양(cdb.notes): { "20261215": { notice, homework, supplies } }  (칸마다 한 줄에 하나씩 쓴 글)
   학생 이름이 들어가는 내용(미제출자 등)은 쓰지 않도록 입력 칸에 안내합니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var S = CDB.school;
  var KEEP_DAYS = 60;

  function load() { return CDB.store.get('notes', null) || {}; }

  function afterSchool() {
    var t = CDB.board.getSettings().afterSchool;
    return S.minutes(t) >= 0 ? t : '14:30';
  }

  function pick() {
    return S.notesFor(load(), S.toYmd(new Date()));
  }

  function message(box, text) {
    var wrap = el('div', 'w-center');
    wrap.appendChild(el('div', 'w-msg', text));
    box.appendChild(wrap);
  }

  function room(size) { return size === 'L' ? 7 : 3; }

  /* 줄이 칸보다 많으면 마지막 줄을 '외 n가지'로 바꿉니다 */
  function fit(rows, max) {
    var out, rest;
    if (rows.length <= max) { return rows; }
    out = rows.slice(0, max - 1);
    rest = rows.length - out.length;
    out.push({ text: '외 ' + rest + '가지', more: true });
    return out;
  }

  /* ---------- 알림장 ---------- */
  function renderNotice(box, ctx) {
    var found = pick();
    var texts = found ? S.lines(found.entry.notice) : [];
    var rows = [];
    var list, i, row;

    if (!texts.length) { return message(box, '카드를 눌러 오늘 알림장을 써 주세요'); }
    for (i = 0; i < texts.length; i++) { rows.push({ text: texts[i], n: i + 1 }); }
    rows = fit(rows, room(ctx.size));

    list = el('div', 'w-list');
    for (i = 0; i < rows.length; i++) {
      row = el('div', 'w-item');
      if (!rows[i].more) { row.appendChild(el('span', 'w-num', rows[i].n)); }
      row.appendChild(el('span', 'w-item-text', rows[i].text));
      /* 오늘 쓴 것이 아니면 첫 줄 옆에 쓴 날짜를 알립니다 */
      if (i === 0 && !found.isToday) { row.appendChild(el('span', 'w-item-side w-item-time', S.dateText(found.date))); }
      list.appendChild(row);
    }
    box.appendChild(list);
  }

  /* ---------- 숙제와 준비물 ---------- */
  function renderHomework(box, ctx) {
    var found = pick();
    var now = new Date();
    var today = S.toYmd(now);
    var homework = found ? S.lines(found.entry.homework) : [];
    var supplies = found ? S.lines(found.entry.supplies) : [];
    var rows = [];
    var groups, list, g, i, row, label;

    if (!homework.length && !supplies.length) { return message(box, '카드를 눌러 숙제와 준비물을 써 주세요'); }

    label = S.suppliesLabel(found.date, today);
    groups = [{ items: homework, side: '숙제' }, { items: supplies, side: label }];
    /* 하교 시각이 지나면 준비물을 앞에 */
    if (now.getHours() * 60 + now.getMinutes() >= S.minutes(afterSchool())) { groups.reverse(); }

    for (g = 0; g < groups.length; g++) {
      for (i = 0; i < groups[g].items.length; i++) { rows.push({ text: groups[g].items[i], side: groups[g].side }); }
    }
    rows = fit(rows, room(ctx.size));

    list = el('div', 'w-list');
    for (i = 0; i < rows.length; i++) {
      row = el('div', 'w-item');
      if (!rows[i].more) { row.appendChild(el('span', 'w-check w-accent')); }
      row.appendChild(el('span', 'w-item-text', rows[i].text));
      if (rows[i].side) { row.appendChild(el('span', 'w-item-side w-accent', rows[i].side)); }
      list.appendChild(row);
    }
    box.appendChild(list);
  }

  /* ---------- 입력 화면 (두 위젯이 함께 씀) ---------- */
  function edit() {
    var F = CDB.form;
    var notes = load();
    var today = S.toYmd(new Date());
    var entry = notes[today] || {};
    var before = S.notesFor(notes, S.addDays(today, -1)); /* 오늘 전의 가장 최근 것 */
    var notice, homework, supplies, time;

    F.open({
      title: S.dateText(today, true) + ' 알림장',
      note: '칸마다 한 줄에 하나씩 씁니다. 교실 화면에 크게 보이므로 학생 이름이 들어가는 내용(안 낸 사람 등)은 쓰지 않습니다.',
      build: function (body) {
        if (before) {
          body.appendChild(F.button('어제 것 복사 (' + S.dateText(before.date) + ')', 'btn', function () {
            notice.value = before.entry.notice || '';
            homework.value = before.entry.homework || '';
            supplies.value = before.entry.supplies || '';
          }));
        }

        F.heading(body, '알림장');
        notice = F.area(entry.notice, '받아쓰기 연습하기\n가정통신문 보여 드리기', 4);
        body.appendChild(notice);

        F.heading(body, '숙제', '기한이 있으면 함께 적습니다. 예: 독서 기록장 (금요일까지)');
        homework = F.area(entry.homework, '수학 익힘책 32쪽', 3);
        body.appendChild(homework);

        F.heading(body, '준비물', '다음 등교일에 가져올 것입니다. 화면에는 오늘은 "' + S.suppliesLabel(today, today) + '", 그날 아침에는 "오늘 준비물"로 보입니다.');
        supplies = F.area(entry.supplies, '리코더\n색연필', 3);
        body.appendChild(supplies);

        F.heading(body, '하교 시각');
        time = F.input(afterSchool(), '14:30', 'fm-in-time');
        F.row(body, '하교 시각', time, '이 시각부터 준비물을 숙제보다 앞에 보여 줍니다.');
      },
      save: function () {
        var settings = CDB.board.getSettings();
        var value = { notice: F.trim(notice.value), homework: F.trim(homework.value), supplies: F.trim(supplies.value) };
        var t = F.trim(time.value);
        if (S.minutes(t) < 0) { return '하교 시각은 14:30처럼 넣어 주세요.'; }
        if (value.notice || value.homework || value.supplies) { notes[today] = value; }
        else { delete notes[today]; }
        CDB.store.set('notes', S.pruneNotes(notes, today, KEEP_DAYS));
        settings.afterSchool = S.clock(S.minutes(t));
        CDB.board.saveSettings(settings);
      }
    });
  }

  CDB.registerWidget({
    id: 'notice', name: '알림장', icon: '📝', color: 'rose', number: 22, bundle: '알림', size: 'M',
    refresh: 300,
    render: renderNotice,
    edit: edit
  });

  CDB.registerWidget({
    id: 'homework', name: '숙제와 준비물', icon: '🎒', color: 'mint', number: 23, bundle: '알림', size: 'M',
    refresh: 300,
    render: renderHomework,
    edit: edit
  });
})();

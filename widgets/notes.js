/* 알림장 (조사 22번), 숙제와 준비물 (조사 23·24번): 카드 하나에 세 가지를 모두 보여 주고, 입력도 한 화면에서 날짜별로 합니다.
   오늘 것이 없으면 가장 최근 것을 보여 주므로, 아침에는 어제 쓴 알림장과 '오늘 준비물'이 보입니다.
   하교 시각이 지나면 준비물 줄을 강조합니다.
   '일주일 치 미리 넣기'로 요일별 내용을 한 번에 넣어 두면, 그날 정한 시각(처음 값 오후 1시)부터 저절로 보입니다.
   저장 모양(cdb.notes): { "20261215": { notice, homework, supplies, pre } }  (칸마다 한 줄에 하나씩 쓴 글, pre는 미리 넣은 것)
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

  /* 미리 넣은 알림장이 그날 보이기 시작하는 시각 */
  function switchTime() {
    var t = CDB.board.getSettings().noteSwitch;
    return S.minutes(t) >= 0 ? t : '13:00';
  }

  function pick() {
    var now = new Date();
    return S.notesAt(load(), S.toYmd(now), now.getHours() * 60 + now.getMinutes(), S.minutes(switchTime()));
  }

  function message(box, text) {
    var wrap = el('div', 'w-center');
    wrap.appendChild(el('div', 'w-msg', text));
    box.appendChild(wrap);
  }

  /* 글자 수(max) 안에 들어가는 만큼만 잇고, 남은 것은 가짓수로 알립니다. 첫 줄은 언제나 넣습니다 */
  function joinSome(texts, max) {
    var out = texts[0];
    var i, rest;
    for (i = 1; i < texts.length; i++) {
      rest = i < texts.length - 1 ? 6 : 0; /* 뒤에 '외 n가지'가 붙을 자리 */
      if ((out + ' · ' + texts[i]).length + rest > max) { return out + ' 외 ' + (texts.length - i) + '가지'; }
      out += ' · ' + texts[i];
    }
    return out;
  }

  /* ---------- 카드: 알림장, 숙제, 준비물을 한 줄씩 나눠 모두 보여 줍니다 ---------- */
  function render(box, ctx) {
    var found = pick();
    var now = new Date();
    var big = ctx.size === 'L';
    var late = now.getHours() * 60 + now.getMinutes() >= S.minutes(afterSchool());
    var groups, give, list, g, i, row, texts, content, shown, label;

    if (!found) { return message(box, '카드를 눌러 알림장, 숙제, 준비물을 써 주세요'); }

    label = S.suppliesLabel(found.date, S.toYmd(now), CDB.sources.holidayList());
    groups = [
      { name: '알림장', items: S.lines(found.entry.notice) },
      { name: '숙제', items: S.lines(found.entry.homework) },
      { name: '준비물', when: label === '준비물' ? '' : label.replace(' 준비물', ''), items: S.lines(found.entry.supplies) }
    ];
    /* 오늘 쓴 것이 아니면 쓴 날짜를 알립니다 */
    if (!found.isToday) { groups[0].when = S.dateText(found.date); }
    give = S.shareLines([groups[0].items.length, groups[1].items.length, groups[2].items.length], 9);

    list = el('div', 'nt-list');
    for (g = 0; g < groups.length; g++) {
      texts = groups[g].items;
      /* 하교 시각이 지나면 챙겨 올 준비물을 강조합니다 */
      row = el('div', 'nt-row nt-row-' + g + (late && g === 2 && texts.length ? ' nt-row-on' : ''));
      content = el('div', 'nt-label', groups[g].name);
      if (groups[g].when) { content.appendChild(el('div', 'nt-when', groups[g].when)); }
      row.appendChild(content);

      content = el('div', 'nt-text');
      if (!texts.length) {
        content.className += ' nt-none';
        content.appendChild(document.createTextNode('없음'));
      } else if (big) {
        shown = texts.length > give[g] ? give[g] - 1 : texts.length;
        for (i = 0; i < shown; i++) { content.appendChild(el('div', 'nt-line' + (texts[i].length > 14 ? ' nt-line-long' : ''), '· ' + texts[i])); }
        if (shown < texts.length) { content.appendChild(el('div', 'nt-line nt-none', '외 ' + (texts.length - shown) + '가지')); }
      } else {
        /* 작은 칸에서는 한 줄로 이어 쓰고, 길면 글자를 줄여 두 줄까지 보입니다. 더 많으면 '외 n가지' */
        shown = joinSome(texts, ctx.size === 'S' ? 16 : 40);
        content.appendChild(el('div', 'nt-join' + (shown.length > (ctx.size === 'S' ? 7 : 16) ? ' nt-join-long' : ''), shown));
      }
      row.appendChild(content);
      list.appendChild(row);
    }
    box.appendChild(list);
  }

  /* ---------- 입력 화면 ---------- */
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
        body.appendChild(F.button('일주일 치 미리 넣기', 'btn btn-main', editWeek));
        body.appendChild(document.createTextNode(' '));
        if (entry.pre) { body.appendChild(el('p', 'ed-note', '미리 넣어 둔 오늘 내용입니다. 여기서 저장하면 바로 화면에 보입니다.')); }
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

        F.heading(body, '준비물', '다음 등교일에 가져올 것입니다. 화면에는 오늘은 "' + S.suppliesLabel(today, today, CDB.sources.holidayList()) + '", 그날 아침에는 "오늘 준비물"로 보입니다.');
        supplies = F.area(entry.supplies, '리코더\n색연필', 3);
        body.appendChild(supplies);

        F.heading(body, '하교 시각');
        time = F.input(afterSchool(), '14:30', 'fm-in-time');
        F.row(body, '하교 시각', time, '이 시각부터 준비물 줄을 강조해 보여 줍니다.');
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

  /* ---------- 일주일 치 미리 넣기 ---------- */
  function editWeek() {
    var F = CDB.form;
    var notes = load();
    var today = S.toYmd(new Date());
    var holidays = CDB.sources.holidays();
    var thisMonday = S.mondayOf(S.schoolDayOnOrAfter(today));
    var weeks = [thisMonday, S.addDays(thisMonday, 7)];
    var draft = {};  /* 날짜 → { notice, homework, supplies } : 두 주를 오가도 쓴 것이 남게 */
    var fields = []; /* 지금 보이는 주의 [{ date, notice, homework, supplies }] */
    var showing = 0;
    var table, tabs, time;

    function keep() {
      var i;
      for (i = 0; i < fields.length; i++) {
        draft[fields[i].date] = { notice: F.trim(fields[i].notice.value), homework: F.trim(fields[i].homework.value), supplies: F.trim(fields[i].supplies.value) };
      }
    }

    function cellArea(tr, value, placeholder) {
      var cell = el('span', 'fm-td fm-td-note');
      var a = F.area(value, placeholder, 2);
      cell.appendChild(a);
      tr.appendChild(cell);
      return a;
    }

    function draw() {
      var i, date, v, tr, head, b;
      CDB.clear(tabs);
      for (i = 0; i < weeks.length; i++) {
        b = F.button((i === 0 ? '이번 주' : '다음 주') + ' (' + S.dateText(weeks[i]) + '~)', i === showing ? 'btn btn-on' : 'btn', (function (n) {
          return function () { keep(); showing = n; draw(); };
        })(i));
        tabs.appendChild(b);
        tabs.appendChild(document.createTextNode(' '));
      }
      if (thisMonday > today) { tabs.appendChild(el('span', 'fm-hint', '주말이라 다음 등교 주부터 보입니다.')); }

      CDB.clear(table);
      fields = [];
      tr = el('div', 'fm-tr fm-th');
      tr.appendChild(el('span', 'fm-td fm-td-wday', '날짜'));
      tr.appendChild(el('span', 'fm-td fm-td-note', '알림장'));
      tr.appendChild(el('span', 'fm-td fm-td-note', '숙제'));
      tr.appendChild(el('span', 'fm-td fm-td-note', '준비물 (다음 등교일 것)'));
      table.appendChild(tr);
      for (i = 0; i < 5; i++) {
        date = S.addDays(weeks[showing], i);
        v = draft[date] || notes[date] || {};
        tr = el('div', 'fm-tr fm-tr-top');
        head = el('span', 'fm-td fm-td-wday');
        head.appendChild(el('b', '', S.DAY_NAMES[S.weekday(date)] + '요일'));
        head.appendChild(el('div', 'fm-hint-small', S.dateText(date) + (date === today ? ' · 오늘' : '')));
        if (holidays[date]) { head.appendChild(el('div', 'fm-hint-small ed-note-warn', holidays[date])); }
        if (date < today) { head.appendChild(el('div', 'fm-hint-small', '지난 날')); }
        tr.appendChild(head);
        fields.push({
          date: date,
          notice: cellArea(tr, v.notice, i === 0 ? '받아쓰기 연습하기' : ''),
          homework: cellArea(tr, v.homework, i === 0 ? '수학 익힘책 32쪽' : ''),
          supplies: cellArea(tr, v.supplies, i === 0 ? '리코더' : '')
        });
        table.appendChild(tr);
      }
    }

    F.open({
      title: '알림장 일주일 치 미리 넣기',
      note: '요일마다 한 줄에 하나씩 씁니다. 넣어 두면 그날이 되었을 때 저절로 보이고, 바뀐 날만 고치면 됩니다. 학생 이름이 들어가는 내용은 쓰지 않습니다.',
      build: function (body) {
        tabs = el('div', 'fm-line');
        body.appendChild(tabs);
        table = el('div', 'fm-table fm-tt');
        body.appendChild(table);
        draw();

        F.heading(body, '보이기 시작하는 시각');
        time = F.input(switchTime(), '13:00', 'fm-in-time');
        F.row(body, '그날', time, '이 시각부터 그날 알림장이 보입니다. 그 전에는 전날 알림장과 "오늘 준비물"이 보입니다.');
        body.appendChild(F.button('오늘 것만 쓰기로 돌아가기', 'btn', edit));
      },
      save: function () {
        var settings = CDB.board.getSettings();
        var t = F.trim(time.value);
        var date, v, old;
        if (S.minutes(t) < 0) { return '보이기 시작하는 시각은 13:00처럼 넣어 주세요.'; }
        keep();
        for (date in draft) {
          if (!draft.hasOwnProperty(date)) { continue; }
          v = draft[date];
          old = notes[date] || {};
          /* 손대지 않은 날은 그대로 둡니다 (오늘 직접 쓴 것이 '미리 넣은 것'으로 바뀌지 않게) */
          if ((old.notice || '') === v.notice && (old.homework || '') === v.homework && (old.supplies || '') === v.supplies) { continue; }
          if (v.notice || v.homework || v.supplies) { v.pre = true; notes[date] = v; }
          else { delete notes[date]; }
        }
        CDB.store.set('notes', S.pruneNotes(notes, today, KEEP_DAYS));
        settings.noteSwitch = S.clock(S.minutes(t));
        CDB.board.saveSettings(settings);
      }
    });
  }

  CDB.registerWidget({
    id: 'notice', name: '알림장 · 숙제 · 준비물', shortName: '알림장', icon: '📝', color: 'rose', number: 22, bundle: '알림', size: 'M',
    refresh: 60,
    render: render,
    edit: edit
  });
})();

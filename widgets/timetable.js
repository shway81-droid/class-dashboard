/* 오늘 시간표 (조사 13번): 선생님이 요일과 교시로 된 표에 과목을 한 번 넣으면, 오늘 것을 보여 주고 지금 교시를 강조합니다.
   '오늘만 바꾸기'로 하루치만 고칠 수 있고, 다음 날에는 원래 시간표로 돌아옵니다.
   '나이스에서 자동으로'를 켜면 나이스에 등록된 그 주 시간표를 보여 주고, 받지 못한 주에는 직접 넣은 표를 씁니다.
   저장 모양(cdb.timetable): { periods: [{ start, end }], days: { 1: [과목...], ..., 5: [...] }, today: { date, subjects }, auto: { on, grade, classNm } } */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var S = CDB.school;
  var MAX = 7; /* 하루 최대 교시 */

  function load() {
    var tt = CDB.store.get('timetable', null) || {};
    if (!tt.periods || !tt.periods.length) { tt.periods = S.DEFAULT_PERIODS; }
    if (!tt.days) { tt.days = {}; }
    return tt;
  }

  function hasAny(tt) {
    var d, i;
    for (d = 1; d <= 5; d++) {
      for (i = 0; tt.days[d] && i < tt.days[d].length; i++) { if (tt.days[d][i]) { return true; } }
    }
    return false;
  }

  function message(box, text) {
    var wrap = el('div', 'w-center');
    wrap.appendChild(el('div', 'w-msg', text));
    box.appendChild(wrap);
  }

  function render(box, ctx) {
    var tt = load();
    var now = new Date();
    var today = S.toYmd(now);
    var got = CDB.sources.timetableAuto(tt.auto);
    var day = S.subjectsFor(tt, today, got && got.value ? got.value : null);
    var subjects = day.subjects;
    var holiday = CDB.sources.holidays()[today];
    var list, cur, i, first, last, room, row, state, side;

    if (holiday && !day.changed) { return message(box, '오늘은 쉬는 날이에요 · ' + holiday); }
    if (!hasAny(tt) && !day.changed && !day.auto) {
      if (got && got.loading) { return message(box, '시간표를 불러오는 중이에요'); }
      return message(box, got ? '나이스에 이번 주 시간표가 아직 없어요. 카드를 눌러 직접 넣을 수 있어요' : '카드를 눌러 시간표를 넣어 주세요');
    }
    if (!subjects.length) { return message(box, '오늘은 수업이 없어요'); }

    cur = S.currentPeriod(tt.periods, subjects.length, now.getHours() * 60 + now.getMinutes());

    /* 칸이 작으면 지금 교시부터 들어가는 만큼만 보여 줍니다 */
    room = ctx.size === 'L' ? MAX : 4;
    first = 0;
    if (subjects.length > room) {
      first = Math.max(0, Math.min(cur.index < 0 ? 0 : cur.index, subjects.length - room));
    }
    last = Math.min(subjects.length, first + room);

    list = el('div', 'w-list');
    for (i = first; i < last; i++) {
      state = cur.state === 'now' && i === cur.index ? 'now' : cur.state === 'next' && i === cur.index ? 'next' : (cur.state !== 'none' && i < cur.index) ? 'done' : '';
      row = el('div', 'w-item' + (state === 'now' ? ' w-tint' : state === 'done' ? ' w-item-done' : ''));
      row.appendChild(el('span', state === 'now' ? 'w-num w-fill' : 'w-num', i + 1));
      row.appendChild(el('span', 'w-item-text', subjects[i] || '–'));
      side = state === 'now' ? '지금' : state === 'next' ? '다음' : '';
      if (!side && ctx.size === 'L' && tt.periods[i] && state !== 'done') { side = tt.periods[i].start; }
      if (side) { row.appendChild(el('span', 'w-item-side' + (state ? ' w-accent' : ' w-item-time'), side)); }
      list.appendChild(row);
    }
    box.appendChild(list);
  }

  /* ---------- 입력 화면 ---------- */
  function edit() {
    var F = CDB.form;
    var tt = load();
    var today = S.toYmd(new Date());
    var w = S.weekday(today);
    var got = CDB.sources.timetableAuto(tt.auto);
    var todayNow = S.subjectsFor(tt, today, got && got.value ? got.value : null);
    var school = CDB.sources.getSchool();
    var autoOn, grade, classNm, autoNote;
    var cells = {}; /* cells[요일][교시] */
    var times = []; /* [{ start, end }] */
    var todayCells = [];
    var todayTouched = false;
    var backToNormal = false;

    F.open({
      title: '시간표',
      note: '나이스에서 자동으로 불러오거나, 아래 표에 한 번 넣어 두면 요일에 맞춰 매일 바뀝니다.',
      build: function (body) {
        var table, tr, cell, d, p, input, line, note, opts, g;

        F.heading(body, '나이스에서 자동으로', '나이스에 등록된 우리 반 시간표를 주마다 받아 옵니다. 학년과 반은 D-day의 학사일정에도 씁니다.');
        if (!school) {
          body.appendChild(el('p', 'ed-note ed-note-warn', '먼저 꾸미기에서 우리 학교를 골라 주세요.'));
        }
        autoOn = F.check(tt.auto && tt.auto.on, '나이스 시간표를 자동으로 보여 주기');
        body.appendChild(autoOn);
        opts = [['', '학년']];
        for (g = 1; g <= 6; g++) { opts.push([g, g + '학년']); }
        grade = F.select(opts, tt.auto ? tt.auto.grade : '');
        classNm = F.input(tt.auto ? tt.auto.classNm : '', '1', 'fm-in-num');
        line = el('div', 'fm-row');
        line.appendChild(el('span', 'fm-label', '우리 반'));
        line.appendChild(grade);
        line.appendChild(document.createTextNode(' '));
        line.appendChild(classNm);
        line.appendChild(el('span', 'fm-hint', '반'));
        body.appendChild(line);
        autoNote = el('p', 'ed-note', '나이스 시간표가 실제 수업과 다른 날은 바로 아래의 오늘만 바꾸기를 씁니다.');
        line = el('p', 'ed-note');
        line.appendChild(F.button('이번 주 시간표를 받아 아래 표에 채우기', 'btn', function () {
          var gr = grade.value;
          var cl = F.trim(classNm.value);
          var monday = CDB.sources.timetableMonday();
          function say(text, cls) { autoNote.className = 'ed-note' + (cls ? ' ' + cls : ''); CDB.clear(autoNote); autoNote.appendChild(document.createTextNode(text)); }
          if (!school) { return say('먼저 꾸미기에서 우리 학교를 골라 주세요.', 'ed-note-warn'); }
          if (!gr || !cl) { return say('학년과 반을 먼저 넣어 주세요.', 'ed-note-warn'); }
          say('나이스에서 받는 중입니다…');
          CDB.sources.fetchTimetable(school, gr, cl, monday, function (err, map) {
            var week, n, dd, pp;
            if (!cells[1]) { return; }
            if (err) { return say('받지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.', 'ed-note-warn'); }
            week = S.weekFromAuto(map, monday);
            n = 0;
            for (dd = 1; dd <= 5; dd++) { n += week[dd].length; }
            if (!n) { return say(S.dateText(monday) + ' 주의 시간표가 나이스에 없습니다. 학년과 반을 확인해 주세요. 방학이면 개학한 뒤에 다시 눌러 주세요.', 'ed-note-warn'); }
            for (dd = 1; dd <= 5; dd++) { for (pp = 0; pp < MAX; pp++) { cells[dd][pp].value = week[dd][pp] || ''; } }
            say(S.dateText(monday) + ' 주의 시간표로 아래 표를 채웠습니다. 저장을 눌러야 남습니다.', 'ed-note-ok');
          });
        }));
        body.appendChild(line);
        body.appendChild(autoNote);

        if (w >= 1 && w <= 5) {
          F.heading(body, '오늘만 바꾸기 (' + S.DAY_NAMES[w] + '요일)', '오늘 하루만 다르게 보이고, 내일은 원래 시간표로 돌아옵니다.');
          line = el('div', 'fm-line');
          for (p = 0; p < MAX; p++) {
            input = F.input(todayNow.subjects[p] || '', (p + 1) + '교시', 'fm-in-subject');
            input.oninput = input.onchange = function () { todayTouched = true; backToNormal = false; };
            todayCells.push(input);
            line.appendChild(input);
          }
          body.appendChild(line);
          note = el('p', 'ed-note', todayNow.changed ? '지금 오늘만 바꾼 시간표가 보이고 있습니다. ' : todayNow.auto ? '지금 나이스에서 받은 시간표가 보이고 있습니다.' : '');
          if (todayNow.changed) {
            note.appendChild(F.button('원래대로', 'btn', function () {
              var normal = S.subjectsFor({ days: tt.days, auto: tt.auto }, today, got && got.value ? got.value : null).subjects;
              var i;
              for (i = 0; i < MAX; i++) { todayCells[i].value = normal[i] || ''; }
              backToNormal = true;
              todayTouched = false;
            }));
          }
          body.appendChild(note);
        }

        F.heading(body, '매주 시간표', '자동을 켜 두어도 나이스에서 받지 못한 주에는 이 표가 보입니다. 수업이 없는 교시는 비워 둡니다.');
        table = el('div', 'fm-table fm-tt');
        tr = el('div', 'fm-tr fm-th');
        tr.appendChild(el('span', 'fm-td fm-td-no', '교시'));
        tr.appendChild(el('span', 'fm-td fm-td-time', '시작 ~ 끝'));
        for (d = 1; d <= 5; d++) { tr.appendChild(el('span', 'fm-td fm-td-day', S.DAY_NAMES[d])); }
        table.appendChild(tr);

        for (p = 0; p < MAX; p++) {
          tr = el('div', 'fm-tr');
          tr.appendChild(el('span', 'fm-td fm-td-no', (p + 1)));
          cell = el('span', 'fm-td fm-td-time');
          times[p] = {
            start: F.input(tt.periods[p] ? tt.periods[p].start : '', '09:00', 'fm-in-time'),
            end: F.input(tt.periods[p] ? tt.periods[p].end : '', '09:40', 'fm-in-time')
          };
          cell.appendChild(times[p].start);
          cell.appendChild(document.createTextNode('~'));
          cell.appendChild(times[p].end);
          tr.appendChild(cell);
          for (d = 1; d <= 5; d++) {
            cells[d] = cells[d] || [];
            cells[d][p] = F.input(tt.days[d] ? tt.days[d][p] : '', '', 'fm-in-subject');
            cell = el('span', 'fm-td fm-td-day');
            cell.appendChild(cells[d][p]);
            tr.appendChild(cell);
          }
          table.appendChild(tr);
        }
        body.appendChild(table);
        body.appendChild(el('p', 'ed-note', '시작과 끝 시각은 09:00처럼 넣습니다. 이 시각으로 지금 교시를 강조합니다.'));
      },
      save: function () {
        var out = { periods: [], days: {}, today: tt.today || null };
        var d, p, s, e, list, any;

        out.auto = { on: !!autoOn.box.checked, grade: String(grade.value || ''), classNm: F.trim(classNm.value) };
        if (out.auto.on && (!out.auto.grade || !out.auto.classNm)) { return '자동으로 보여 주려면 학년과 반을 넣어 주세요.'; }

        for (d = 1; d <= 5; d++) {
          out.days[d] = [];
          for (p = 0; p < MAX; p++) { out.days[d].push(F.trim(cells[d][p].value)); }
        }
        for (p = 0; p < MAX; p++) {
          s = F.trim(times[p].start.value);
          e = F.trim(times[p].end.value);
          any = false;
          for (d = 1; d <= 5; d++) { if (out.days[d][p]) { any = true; } }
          /* 자동일 때는 과목이 표에 없어도 교시 시각이 필요하므로, 비어 있으면 기본 시각을 둡니다 */
          if (!s && !e && out.auto.on && S.DEFAULT_PERIODS[p]) { s = S.DEFAULT_PERIODS[p].start; e = S.DEFAULT_PERIODS[p].end; }
          if (!s && !e && !any) { out.periods.push({ start: '', end: '' }); continue; }
          if (S.minutes(s) < 0 || S.minutes(e) < 0 || S.minutes(e) <= S.minutes(s)) {
            return (p + 1) + '교시의 시작과 끝 시각을 다시 봐 주세요. 09:00처럼 넣고, 끝이 시작보다 늦어야 합니다.';
          }
          out.periods.push({ start: S.clock(S.minutes(s)), end: S.clock(S.minutes(e)) });
        }

        if (backToNormal) {
          out.today = null;
        } else if (todayTouched) {
          list = [];
          for (p = 0; p < MAX; p++) { list.push(F.trim(todayCells[p].value)); }
          out.today = { date: today, subjects: list };
        }
        /* 지난 날의 '오늘만'은 지웁니다 */
        if (out.today && out.today.date !== today) { out.today = null; }
        CDB.store.set('timetable', out);
      }
    });
  }

  CDB.registerWidget({
    id: 'timetable', name: '오늘 시간표', icon: '📚', color: 'sky', number: 13, bundle: '아침', size: 'L',
    needs: ['시간표'],
    refresh: 30,
    render: render,
    edit: edit
  });
})();

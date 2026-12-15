/* 오늘 시간표 (조사 13번): 선생님이 요일과 교시로 된 표에 과목을 한 번 넣으면, 오늘 것을 보여 주고 지금 교시를 강조합니다.
   '오늘만 바꾸기'로 하루치만 고칠 수 있고, 다음 날에는 원래 시간표로 돌아옵니다.
   저장 모양(cdb.timetable): { periods: [{ start, end }], days: { 1: [과목...], ..., 5: [...] }, today: { date, subjects } } */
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
    var day = S.subjectsFor(tt, today);
    var subjects = day.subjects;
    var list, cur, i, first, last, room, row, state, side;

    if (!hasAny(tt) && !day.changed) { return message(box, '카드를 눌러 시간표를 넣어 주세요'); }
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
    var todayNow = S.subjectsFor(tt, today);
    var cells = {}; /* cells[요일][교시] */
    var times = []; /* [{ start, end }] */
    var todayCells = [];
    var todayTouched = false;
    var backToNormal = false;

    F.open({
      title: '시간표',
      note: '한 번 넣어 두면 요일에 맞춰 매일 바뀝니다. 수업이 없는 교시는 비워 둡니다.',
      build: function (body) {
        var table, tr, cell, d, p, input, line, note;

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
          note = el('p', 'ed-note', todayNow.changed ? '지금 오늘만 바꾼 시간표가 보이고 있습니다. ' : '');
          if (todayNow.changed) {
            note.appendChild(F.button('원래대로', 'btn', function () {
              var normal = S.subjectsFor({ days: tt.days }, today).subjects;
              var i;
              for (i = 0; i < MAX; i++) { todayCells[i].value = normal[i] || ''; }
              backToNormal = true;
              todayTouched = false;
            }));
          }
          body.appendChild(note);
        }

        F.heading(body, '매주 시간표');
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

        for (d = 1; d <= 5; d++) {
          out.days[d] = [];
          for (p = 0; p < MAX; p++) { out.days[d].push(F.trim(cells[d][p].value)); }
        }
        for (p = 0; p < MAX; p++) {
          s = F.trim(times[p].start.value);
          e = F.trim(times[p].end.value);
          any = false;
          for (d = 1; d <= 5; d++) { if (out.days[d][p]) { any = true; } }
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

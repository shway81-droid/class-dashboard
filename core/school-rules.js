/* 학급 규칙: 시간표의 지금 교시, 당번 순환, 날짜별 알림, D-day, 생일을 계산합니다.
   화면도 저장소도 쓰지 않는 순수 계산이라 단위 테스트로 확인합니다.
   날짜는 "20261215" 같은 8자리 글자로 주고받습니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* "20261215" → 날짜 (낮 12시로 잡아 서머타임 같은 어긋남을 피합니다) */
  function toDate(ymd) {
    var s = String(ymd);
    return new Date(parseInt(s.substring(0, 4), 10), parseInt(s.substring(4, 6), 10) - 1, parseInt(s.substring(6, 8), 10), 12);
  }

  function toYmd(d) {
    return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  }

  function addDays(ymd, n) {
    var d = toDate(ymd);
    d.setDate(d.getDate() + n);
    return toYmd(d);
  }

  function weekday(ymd) { return toDate(ymd).getDay(); }

  /* 두 날짜 사이의 날 수 (b - a) */
  function daysBetween(a, b) {
    return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000);
  }

  function has(list, value) {
    var i;
    for (i = 0; list && i < list.length; i++) { if (list[i] === value) { return true; } }
    return false;
  }

  /* 등교일: 토·일이 아니고, 건너뛰기로 한 날이 아닌 날 */
  function isSchoolDay(ymd, skips) {
    var w = weekday(ymd);
    return w !== 0 && w !== 6 && !has(skips, ymd);
  }

  /* ymd가 등교일이면 그날, 아니면 그 뒤 첫 등교일 */
  function schoolDayOnOrAfter(ymd, skips) {
    var d = ymd;
    var guard = 0;
    while (!isSchoolDay(d, skips) && guard < 400) { d = addDays(d, 1); guard++; }
    return d;
  }

  function nextSchoolDay(ymd, skips) {
    return schoolDayOnOrAfter(addDays(ymd, 1), skips);
  }

  /* a부터 b 바로 앞까지의 등교일 수 (a ≤ b) */
  function schoolDaysBetween(a, b, skips) {
    var n = 0;
    var d = a;
    var guard = 0;
    while (d < b && guard < 4000) {
      if (isSchoolDay(d, skips)) { n++; }
      d = addDays(d, 1);
      guard++;
    }
    return n;
  }

  /* 그 주의 월요일 */
  function mondayOf(ymd) {
    var w = weekday(ymd);
    return addDays(ymd, w === 0 ? -6 : 1 - w);
  }

  /* ---------- 시간표 ---------- */

  /* "9:05" 또는 "0905" → 자정부터의 분. 읽지 못하면 -1 */
  function minutes(text) {
    var m = /^\s*(\d{1,2})\s*[:시.]?\s*(\d{2})\s*$/.exec(String(text || ''));
    var h, mm;
    if (!m) { return -1; }
    h = parseInt(m[1], 10);
    mm = parseInt(m[2], 10);
    if (h > 23 || mm > 59) { return -1; }
    return h * 60 + mm;
  }

  /* 분 → "09:05" */
  function clock(min) {
    return pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  }

  /* 어두운 화면 시간인지. 시작이 끝보다 늦으면(16:30 ~ 07:30) 자정을 넘긴 것으로 봅니다.
     시각을 읽지 못했거나(끔) 시작과 끝이 같으면 아닌 것으로 봅니다 */
  function isNight(nowMin, start, end) {
    if (start < 0 || end < 0 || start === end) { return false; }
    return start < end ? nowMin >= start && nowMin < end : nowMin >= start || nowMin < end;
  }

  /* 초등 40분 수업의 흔한 일과. 학교마다 달라 선생님이 고칩니다 */
  var DEFAULT_PERIODS = [
    { start: '09:00', end: '09:40' }, { start: '09:50', end: '10:30' }, { start: '10:40', end: '11:20' },
    { start: '11:30', end: '12:10' }, { start: '13:00', end: '13:40' }, { start: '13:50', end: '14:30' },
    { start: '14:40', end: '15:20' }
  ];

  /* 그날의 과목 목록. '오늘만 바꾸기'가 그 날짜 것이면 그것을, 아니면 요일 시간표를 씁니다.
     끝의 빈 교시는 잘라 냅니다. 돌려주는 것: { subjects: [...], changed: 오늘만 바꾼 것인지 } */
  function hasKeys(obj) {
    var k;
    for (k in obj) { if (obj.hasOwnProperty(k)) { return true; } }
    return false;
  }

  /* 나이스에서 받은 한 주 { 날짜: [과목] } → 매주 시간표 모양 { 1: [...], ..., 5: [...] } */
  function weekFromAuto(auto, monday) {
    var days = {};
    var i;
    for (i = 0; i < 5; i++) { days[i + 1] = (auto && auto[addDays(monday, i)]) || []; }
    return days;
  }

  function subjectsFor(tt, ymd, auto) {
    var w = weekday(ymd);
    var list = [];
    var changed = false;
    var fromAuto = false;
    var src, i;
    if (tt && tt.today && tt.today.date === ymd && tt.today.subjects) {
      src = tt.today.subjects;
      changed = true;
    } else if (tt && tt.auto && tt.auto.on && hasKeys(auto)) {
      /* 나이스에서 받은 이번 주 시간표. 그 주에 오늘 것만 없으면 수업이 없는 날입니다.
         한 주가 통째로 비었으면(아직 등록 전이거나 받지 못함) 아래의 직접 넣은 시간표를 씁니다 */
      src = auto[ymd] || [];
      fromAuto = true;
    } else {
      src = (tt && tt.days && tt.days[w]) || [];
    }
    for (i = 0; i < src.length; i++) { list.push(String(src[i] || '').replace(/^\s+|\s+$/g, '')); }
    while (list.length && !list[list.length - 1]) { list.pop(); }
    return auto === undefined ? { subjects: list, changed: changed } : { subjects: list, changed: changed, auto: fromAuto };
  }

  /* 나이스 초등 시간표 행들 → { "20261221": ['과학', '과학', '도덕', ...] } (교시 순, 빈 교시는 '') */
  function neisTimetable(rows) {
    var out = {};
    var i, r, p, k;
    for (i = 0; rows && i < rows.length; i++) {
      r = rows[i];
      p = parseInt(r.PERIO, 10);
      if (!r.ALL_TI_YMD || !(p >= 1) || !r.ITRT_CNTNT) { continue; }
      if (!out[r.ALL_TI_YMD]) { out[r.ALL_TI_YMD] = []; }
      out[r.ALL_TI_YMD][p - 1] = String(r.ITRT_CNTNT);
    }
    for (k in out) {
      if (out.hasOwnProperty(k)) { for (i = 0; i < out[k].length; i++) { if (!out[k][i]) { out[k][i] = ''; } } }
    }
    return out;
  }

  /* ---------- 학사일정 ---------- */
  var GRADE_FIELDS = ['', 'ONE', 'TW', 'THREE', 'FR', 'FIV', 'SIX'];

  /* 나이스 학사일정 한 행 → { d: 날짜, n: 이름, k: 'off'(공휴일·휴업일) | 'event', g: 해당 학년 글자 "123456" } */
  function scheduleRow(r) {
    var g = '';
    var i;
    for (i = 1; i <= 6; i++) { if (r[GRADE_FIELDS[i] + '_GRADE_EVENT_YN'] !== 'N') { g += i; } }
    return {
      d: String(r.AA_YMD),
      n: String(r.EVENT_NM || '').replace(/^\s+|\s+$/g, ''),
      k: r.SBTR_DD_SC_NM === '공휴일' || r.SBTR_DD_SC_NM === '휴업일' ? 'off' : 'event',
      g: g
    };
  }

  /* 쉬는 평일: { "20261225": "성탄절" }. 토·일은 어차피 건너뛰므로 넣지 않습니다 */
  function holidaysOf(rows) {
    var out = {};
    var i, w;
    for (i = 0; rows && i < rows.length; i++) {
      if (rows[i].k !== 'off') { continue; }
      w = weekday(rows[i].d);
      if (w !== 0 && w !== 6) { out[rows[i].d] = rows[i].n; }
    }
    return out;
  }

  /* D-day로 보여 줄 학사일정: 우리 학년의 행사와 방학 시작일. 오늘 뒤의 것만.
     방학은 날마다 한 줄씩 있으므로 첫날만 고르고, 이미 방학 중이면 뺍니다.
     돌려주는 것: [{ name, date: "2027-01-08" }] */
  function scheduleEvents(rows, today, grade) {
    var out = [];
    var first = {};
    var firstEvent = {};
    var started = {};
    var i, r, name;
    function dash(ymd) { return ymd.substring(0, 4) + '-' + ymd.substring(4, 6) + '-' + ymd.substring(6, 8); }
    for (i = 0; rows && i < rows.length; i++) {
      r = rows[i];
      if (grade && r.g.indexOf(String(grade)) < 0) { continue; }
      if (r.k === 'event') {
        /* 여러 날 이어지는 행사는 다가오는 첫날만 */
        if (r.d >= today && (!firstEvent[r.n] || r.d < firstEvent[r.n])) { firstEvent[r.n] = r.d; }
      } else if (r.n.indexOf('방학') >= 0) {
        if (r.d <= today) { started[r.n] = true; }
        else if (!first[r.n] || r.d < first[r.n]) { first[r.n] = r.d; }
      }
    }
    for (name in firstEvent) {
      if (firstEvent.hasOwnProperty(name)) { out.push({ name: name, date: dash(firstEvent[name]), auto: true }); }
    }
    for (name in first) {
      if (first.hasOwnProperty(name) && !started[name]) { out.push({ name: name, date: dash(first[name]), auto: true }); }
    }
    out.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return out;
  }

  /* 지금 교시. count는 오늘 교시 수, nowMin은 자정부터의 분.
     돌려주는 것: { index, state }
       state 'now'    index 교시 수업 중
             'next'   쉬는 시간이나 등교 전. index는 다음 교시
             'done'   오늘 수업이 모두 끝남 (index = count)
             'none'   시각을 몰라 강조하지 않음 */
  function currentPeriod(periods, count, nowMin) {
    var i, s, e;
    for (i = 0; i < count; i++) {
      s = periods && periods[i] ? minutes(periods[i].start) : -1;
      e = periods && periods[i] ? minutes(periods[i].end) : -1;
      if (s < 0 || e < 0) { return { index: -1, state: 'none' }; }
      if (nowMin < s) { return { index: i, state: 'next' }; }
      if (nowMin < e) { return { index: i, state: 'now' }; }
    }
    return { index: count, state: 'done' };
  }

  /* ---------- 당번 순환 ---------- */

  /* cfg: { per: 한 번에 몇 명, cycle: 'day' | 'week', anchor: 기준 날짜, first: 기준 날짜의 첫 당번 번호, skips: [건너뛸 날짜] }
     count: 학급 인원. today: 오늘 날짜.
     주말이나 건너뛰는 날에는 다음 등교일의 당번을 보여 줍니다.
     돌려주는 것: { numbers: [번호...], date: 그 당번의 날짜, isToday } */
  function dutyFor(cfg, count, today) {
    var per = Math.max(1, Math.min(cfg.per || 1, count));
    var skips = cfg.skips || [];
    var target = schoolDayOnOrAfter(today, skips);
    var anchor = cfg.anchor || today;
    var steps = 0;
    var numbers = [];
    var start, i;
    if (count < 1) { return { numbers: [], date: target, isToday: target === today }; }
    if (cfg.cycle === 'week') {
      steps = Math.round(daysBetween(mondayOf(anchor), mondayOf(target)) / 7);
    } else if (anchor <= target) {
      steps = schoolDaysBetween(schoolDayOnOrAfter(anchor, skips), target, skips);
    } else {
      steps = -schoolDaysBetween(target, schoolDayOnOrAfter(anchor, skips), skips);
    }
    start = (((cfg.first || 1) - 1 + steps * per) % count + count) % count;
    for (i = 0; i < per; i++) { numbers.push((start + i) % count + 1); }
    return { numbers: numbers, date: target, isToday: target === today };
  }

  /* ---------- 날짜별 알림 ---------- */

  /* notes: { "20261215": { notice, homework, supplies }, ... }
     오늘 것이 있으면 오늘 것, 없으면 그 전의 가장 가까운 날 것을 고릅니다 (아침에는 어제 알림장이 보입니다).
     14일보다 오래된 것은 보여 주지 않습니다. 없으면 null */
  function notesFor(notes, today) {
    var best = null;
    var key;
    for (key in notes) {
      if (notes.hasOwnProperty(key) && key <= today && (!best || key > best)) { best = key; }
    }
    if (!best || daysBetween(best, today) > 14) { return null; }
    return { date: best, entry: notes[best], isToday: best === today };
  }

  /* 미리 넣어 둔 알림장(pre)은 그날 정한 시각(switchMin, 분)부터 보입니다.
     그 전에는 전날 알림장을 보여 주어, 아침에 '오늘 준비물'이 보이게 합니다. 전날 것이 없으면 바로 보입니다 */
  function notesAt(notes, today, nowMin, switchMin) {
    var found = notesFor(notes, today);
    var prev;
    if (found && found.isToday && found.entry && found.entry.pre && nowMin < switchMin) {
      prev = notesFor(notes, addDays(today, -1));
      if (prev) { return prev; }
    }
    return found;
  }

  /* D-day 목록 합치기: 직접 넣은 것 뒤에 학사일정에서 온 것을 더합니다.
     숨긴 이름(hide: { 이름: true })과, 직접 넣은 것과 이름이 같은 것은 뺍니다 */
  function mergeDday(manual, autoEvents, hide) {
    var out = [];
    var names = {};
    var i;
    for (i = 0; manual && i < manual.length; i++) { out.push(manual[i]); names[manual[i].name] = true; }
    for (i = 0; autoEvents && i < autoEvents.length; i++) {
      if ((hide && hide[autoEvents[i].name]) || names[autoEvents[i].name]) { continue; }
      out.push(autoEvents[i]);
    }
    return out;
  }

  /* 준비물 제목: 알림장을 쓴 날의 다음 등교일에 가져올 것이므로, 보는 날에 맞춰 부릅니다 */
  function suppliesLabel(entryDate, today, skips) {
    var due = nextSchoolDay(entryDate, skips);
    if (today === due) { return '오늘 준비물'; }
    if (today < due) { return (daysBetween(today, due) === 1 ? '내일' : DAY_NAMES[weekday(due)] + '요일') + ' 준비물'; }
    return '준비물';
  }

  /* 오래된 알림을 지웁니다 (keepDays일보다 오래된 것) */
  function pruneNotes(notes, today, keepDays) {
    var out = {};
    var key;
    for (key in notes) {
      if (notes.hasOwnProperty(key) && daysBetween(key, today) <= keepDays) { out[key] = notes[key]; }
    }
    return out;
  }

  /* 줄 수가 정해진 칸을 여러 묶음에 나눕니다. 묶음마다 한 줄은 꼭 주고, 남는 줄은 차례로 하나씩 더 줍니다.
     counts: [묶음마다 필요한 줄 수] → [묶음마다 받은 줄 수] */
  function shareLines(counts, max) {
    var out = [];
    var left = max;
    var i, gave;
    for (i = 0; i < counts.length; i++) { out.push(1); left--; }
    do {
      gave = false;
      for (i = 0; i < counts.length && left > 0; i++) {
        if (out[i] < counts[i]) { out[i]++; left--; gave = true; }
      }
    } while (gave && left > 0);
    return out;
  }

  /* 여러 줄 글 → 빈 줄을 뺀 줄 목록 */
  function lines(text) {
    var parts = String(text || '').split(/\r?\n/);
    var out = [];
    var i, s;
    for (i = 0; i < parts.length; i++) {
      s = parts[i].replace(/^\s+|\s+$/g, '');
      if (s) { out.push(s); }
    }
    return out;
  }

  /* ---------- D-day ---------- */

  /* "2026-12-31" → "20261231". 읽지 못하면 '' */
  function dateKey(text) {
    var m = /^\s*(\d{4})\D?(\d{1,2})\D?(\d{1,2})\s*$/.exec(String(text || ''));
    var mo, d;
    if (!m) { return ''; }
    mo = parseInt(m[2], 10);
    d = parseInt(m[3], 10);
    if (mo < 1 || mo > 12 || d < 1 || d > 31) { return ''; }
    return m[1] + pad(mo) + pad(d);
  }

  /* 지나지 않은 것만, 가까운 것부터. 돌려주는 것: [{ name, date, days, label }] */
  function ddayList(events, today) {
    var out = [];
    var i, key, days;
    for (i = 0; events && i < events.length; i++) {
      key = dateKey(events[i].date);
      if (!key || !events[i].name) { continue; }
      days = daysBetween(today, key);
      if (days < 0) { continue; }
      out.push({ name: events[i].name, date: key, days: days, label: days === 0 ? 'D-DAY' : 'D-' + days });
    }
    out.sort(function (a, b) { return a.days - b.days; });
    return out;
  }

  /* "20261231" → "12월 31일 목요일" */
  function dateText(ymd, withDay) {
    var d = toDate(ymd);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일' + (withDay ? ' ' + DAY_NAMES[d.getDay()] + '요일' : '');
  }

  /* ---------- 명단과 생일 ---------- */

  /* 화면에 보일 이름. 번호로 보이기를 켰거나 이름이 비어 있으면 "7번" */
  function displayName(roster, number) {
    var s = roster && roster.students ? roster.students[number - 1] : null;
    if (!s || !s.name || roster.showNumbers) { return number + '번'; }
    return s.name;
  }

  /* 이번 달 생일. 표시를 끈 학생은 빠집니다. 돌려주는 것: [{ number, day, today }] (날짜 순) */
  function birthdaysIn(roster, today) {
    var month = parseInt(String(today).substring(4, 6), 10);
    var day = parseInt(String(today).substring(6, 8), 10);
    var out = [];
    var list = roster && roster.students ? roster.students : [];
    var i, s;
    for (i = 0; i < list.length; i++) {
      s = list[i];
      if (!s || s.hideBirthday || parseInt(s.bm, 10) !== month || !(parseInt(s.bd, 10) >= 1)) { continue; }
      out.push({ number: i + 1, day: parseInt(s.bd, 10), today: parseInt(s.bd, 10) === day });
    }
    out.sort(function (a, b) { return a.day - b.day || a.number - b.number; });
    return out;
  }

  CDB.school = {
    DAY_NAMES: DAY_NAMES,
    DEFAULT_PERIODS: DEFAULT_PERIODS,
    toDate: toDate,
    toYmd: toYmd,
    addDays: addDays,
    weekday: weekday,
    daysBetween: daysBetween,
    isSchoolDay: isSchoolDay,
    nextSchoolDay: nextSchoolDay,
    schoolDayOnOrAfter: schoolDayOnOrAfter,
    mondayOf: mondayOf,
    minutes: minutes,
    clock: clock,
    isNight: isNight,
    subjectsFor: subjectsFor,
    neisTimetable: neisTimetable,
    weekFromAuto: weekFromAuto,
    notesAt: notesAt,
    shareLines: shareLines,
    mergeDday: mergeDday,
    scheduleRow: scheduleRow,
    holidaysOf: holidaysOf,
    scheduleEvents: scheduleEvents,
    currentPeriod: currentPeriod,
    dutyFor: dutyFor,
    notesFor: notesFor,
    suppliesLabel: suppliesLabel,
    pruneNotes: pruneNotes,
    lines: lines,
    dateKey: dateKey,
    ddayList: ddayList,
    dateText: dateText,
    displayName: displayName,
    birthdaysIn: birthdaysIn
  };
})();

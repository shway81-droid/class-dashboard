/* 데이터 출처: 학교, 날씨와 미세먼지(Open-Meteo), 급식(나이스 교육정보 개방 포털).
   위젯은 여기서 값을 받아 쓰기만 하고, 주소나 응답 모양은 알 필요가 없습니다.
   인증키는 코드에 넣지 않습니다. 나이스는 인증키 없이 부릅니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var R = CDB.rules;
  var S = CDB.school;

  /* ---------- 학교 ---------- */
  /* 저장 모양: { name, office, code, address, lat, lon, place } */
  function getSchool() {
    var s = CDB.store.get('school', null);
    return s && s.code ? s : null;
  }

  function setSchool(s) {
    CDB.store.set('school', s);
    CDB.data.forget('weather');
    CDB.data.forget('meal');
    CDB.data.forget('timetable');
    CDB.store.remove('cache.schedule');
    scheduleTried = 0;
    CDB.data.retryNow();
  }

  /* ---------- 날씨와 미세먼지 ---------- */
  function fetchWeather(lat, lon, done) {
    var q = 'latitude=' + lat + '&longitude=' + lon + '&timezone=Asia%2FSeoul';
    CDB.net.getJSON('https://api.open-meteo.com/v1/forecast?' + q +
      '&current=temperature_2m,precipitation,weather_code' +
      '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code' +
      '&daily=temperature_2m_max,temperature_2m_min&forecast_days=2',
      function (err, data) {
        var out, i, h;
        if (err || !data || !data.current || !data.hourly) { return done(err || '날씨 응답이 비어 있습니다'); }
        h = data.hourly;
        out = {
          temp: data.current.temperature_2m,
          code: data.current.weather_code,
          precip: data.current.precipitation,
          max: data.daily ? data.daily.temperature_2m_max[0] : null,
          min: data.daily ? data.daily.temperature_2m_min[0] : null,
          hours: [],
          pm10: null,
          pm25: null
        };
        for (i = 0; i < h.time.length; i++) {
          out.hours.push({
            t: String(h.time[i]).substring(0, 13), /* "2026-12-15T16" */
            temp: h.temperature_2m[i],
            prob: h.precipitation_probability ? h.precipitation_probability[i] : null,
            precip: h.precipitation ? h.precipitation[i] : null,
            code: h.weather_code[i]
          });
        }
        /* 미세먼지는 따로 받습니다. 실패해도 날씨는 보여 줍니다 */
        CDB.net.getJSON('https://air-quality-api.open-meteo.com/v1/air-quality?' + q + '&current=pm10,pm2_5',
          function (err2, air) {
            if (!err2 && air && air.current) {
              out.pm10 = air.current.pm10;
              out.pm25 = air.current.pm2_5;
            }
            done(null, out);
          });
      });
  }

  /* 돌려주는 것: { need } 또는 CDB.data.use의 결과 */
  function weather() {
    var s = getSchool();
    if (!s) { return { need: 'school' }; }
    if (typeof s.lat !== 'number' || typeof s.lon !== 'number') { return { need: 'location' }; }
    return CDB.data.use('weather', s.lat + ',' + s.lon, 30 * 60, function (done) { fetchWeather(s.lat, s.lon, done); });
  }

  /* 지금부터 n시간의 예보 */
  function nextHours(value, n) {
    var key = R.hourKey(new Date());
    var out = [];
    var i;
    for (i = 0; i < value.hours.length && out.length < n; i++) {
      if (value.hours[i].t > key) { out.push(value.hours[i]); }
    }
    return out;
  }

  /* 바깥놀이 신호등. 선생님이 오늘 하루만 덮어쓴 값이 있으면 그 값을 씁니다 */
  function signalNow(value) {
    var settings = CDB.board.getSettings();
    var over = settings.signalOverride;
    var next = nextHours(value, 1)[0] || {};
    var result;
    if (over && over.date === R.ymd(new Date()) && over.level) {
      return { level: over.level, reason: 'manual', text: R.SIGNAL_TEXT.manual };
    }
    result = R.signal({
      temp: value.temp,
      precipNow: value.precip,
      code: value.code,
      nextProb: next.prob,
      nextPrecip: next.precip,
      pm10: value.pm10,
      pm25: value.pm25
    }, settings.signalLimits);
    return result;
  }

  /* ---------- 급식 ---------- */
  function fetchMeal(school, ymd, done) {
    var url = 'https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json&pIndex=1&pSize=5' +
      '&ATPT_OFCDC_SC_CODE=' + encodeURIComponent(school.office) +
      '&SD_SCHUL_CODE=' + encodeURIComponent(school.code) +
      '&MLSV_YMD=' + ymd;
    CDB.net.getJSON(url, function (err, data) {
      var body, rows, lunch, i, code, meal;
      if (err) { return done(err); }
      body = data && data.mealServiceDietInfo;
      rows = body && body.length > 1 ? body[1].row : null;
      if (!rows || !rows.length) {
        code = data && data.RESULT && data.RESULT.CODE;
        /* INFO-200은 '그날 급식 없음'입니다. 그 밖의 응답은 오류로 봅니다 */
        if (code === 'INFO-200') { return done(null, { none: true }); }
        return done(code || '급식 응답을 읽지 못했습니다');
      }
      /* 점심(코드 2)을 먼저 찾고, 없으면 첫 번째 것을 씁니다 */
      lunch = rows[0];
      for (i = 0; i < rows.length; i++) { if (rows[i].MMEAL_SC_CODE === '2') { lunch = rows[i]; } }
      meal = R.parseMeal(lunch);
      meal.none = false;
      done(null, meal);
    });
  }

  function meal() {
    var s = getSchool();
    var ymd;
    if (!s) { return { need: 'school' }; }
    ymd = R.ymd(new Date());
    return CDB.data.use('meal', s.code + '|' + ymd, 6 * 60 * 60, function (done) { fetchMeal(s, ymd, done); });
  }

  /* ---------- 나이스 공통 ---------- */
  /* 인증키 없이는 한 번에 5건까지만 주고 다음 쪽도 주지 않습니다.
     그래서 한 번의 요청이 5건을 넘지 않도록 잘게 나눠 받습니다. */
  function neis(service, query, done) {
    CDB.net.getJSON('https://open.neis.go.kr/hub/' + service + '?Type=json&pIndex=1&pSize=5&' + query, function (err, data) {
      var body, code;
      if (err) { return done(err); }
      body = data && data[service];
      if (body && body.length > 1 && body[1].row) { return done(null, body[1].row); }
      code = data && data.RESULT && data.RESULT.CODE;
      if (code === 'INFO-200') { return done(null, []); } /* 해당 자료 없음 */
      done(code || '나이스 응답을 읽지 못했습니다');
    });
  }

  function schoolQuery(s) {
    return 'ATPT_OFCDC_SC_CODE=' + encodeURIComponent(s.office) + '&SD_SCHUL_CODE=' + encodeURIComponent(s.code);
  }

  /* ---------- 시간표 (나이스 초등 시간표) ---------- */
  var MAX_PERIOD = 7;

  /* 한 주(월~금)를 교시별로 나눠 받습니다. 교시 하나에 닷새치 = 5건 */
  function fetchTimetable(s, grade, classNm, monday, done) {
    var rows = [];
    var left = MAX_PERIOD;
    var failed = null;
    var p;
    function one(period) {
      neis('elsTimetable', schoolQuery(s) + '&GRADE=' + encodeURIComponent(grade) + '&CLASS_NM=' + encodeURIComponent(classNm) +
        '&TI_FROM_YMD=' + monday + '&TI_TO_YMD=' + S.addDays(monday, 4) + '&PERIO=' + period, function (err, list) {
        if (err) { failed = err; } else { rows = rows.concat(list); }
        left--;
        /* 일부만 받으면 반쪽 시간표가 되므로, 하나라도 실패하면 전체를 실패로 봅니다 */
        if (left === 0) { if (failed) { done(failed); } else { done(null, S.neisTimetable(rows)); } }
      });
    }
    for (p = 1; p <= MAX_PERIOD; p++) { one(p); }
  }

  /* 볼 주: 오늘이 든 주. 주말에는 다음 주 */
  function timetableMonday() {
    return S.mondayOf(S.schoolDayOnOrAfter(S.toYmd(new Date())));
  }

  /* auto: { on, grade, classNm }. 돌려주는 것: CDB.data.use의 결과 (value는 { 날짜: [과목] }) 또는 null */
  function timetableAuto(auto) {
    var s = getSchool();
    var monday;
    if (!s || !auto || !auto.on || !auto.grade || !auto.classNm) { return null; }
    monday = timetableMonday();
    return CDB.data.use('timetable', s.code + '|' + auto.grade + '|' + auto.classNm + '|' + monday, 12 * 60 * 60,
      function (done) { fetchTimetable(s, auto.grade, auto.classNm, monday, done); });
  }

  /* ---------- 학사일정 (나이스) ---------- */
  /* 5건씩만 오므로 날짜를 이어 가며 여러 번 받고, 받은 것은 기기에 쌓아 둡니다.
     저장 모양(cdb.cache.schedule): { id: 학교 코드, t: 받은 시각, until: 여기까지 받음, rows: { "날짜|이름": {d, n, k, g} } } */
  var SCHEDULE_AHEAD = 150;  /* 오늘부터 며칠 뒤까지 */
  var SCHEDULE_CALLS = 6;    /* 한 번 새로 받을 때 요청 수 */
  var SCHEDULE_EVERY = 12 * 60 * 60 * 1000;
  var scheduleBusy = false;
  var scheduleTried = 0;

  function loadSchedule(s) {
    var sc = CDB.store.get('cache.schedule', null);
    if (!sc || sc.id !== s.code || !sc.rows) { sc = { id: s.code, t: 0, until: '', rows: {} }; }
    return sc;
  }

  function refreshSchedule(s, sc) {
    var today = S.toYmd(new Date());
    var end = S.addDays(today, SCHEDULE_AHEAD);
    var calls = 0;
    var key;
    scheduleBusy = true;
    scheduleTried = new Date().getTime();
    /* 일주일에 한 번은 먼 날짜까지 처음부터 다시 받아, 바뀐 일정을 반영합니다 */
    if (sc.full && Math.abs(scheduleTried - sc.full) > 7 * 24 * 60 * 60 * 1000) { sc.until = ''; sc.full = 0; }
    /* 200일보다 오래된 것은 버립니다 */
    for (key in sc.rows) { if (sc.rows.hasOwnProperty(key) && S.daysBetween(sc.rows[key].d, today) > 200) { delete sc.rows[key]; } }

    function finish(ok) {
      scheduleBusy = false;
      /* 끝까지 다 받았을 때만 '받았음'으로 적습니다. 덜 받았으면 5분 뒤에 이어서 받습니다 */
      if (ok && sc.until >= end) {
        sc.t = new Date().getTime();
        if (!sc.full) { sc.full = sc.t; }
      }
      CDB.store.set('cache.schedule', sc);
      if (CDB.board.refreshSoon) { CDB.board.refreshSoon(); }
    }

    function step(from) {
      if (from > end) { sc.until = end; return finish(true); }
      if (calls >= SCHEDULE_CALLS) { return finish(true); }
      calls++;
      neis('SchoolSchedule', schoolQuery(s) + '&AA_FROM_YMD=' + from + '&AA_TO_YMD=' + end, function (err, list) {
        var i, r, last, next;
        if (err) { return finish(calls > 1); }
        for (i = 0; i < list.length; i++) {
          r = S.scheduleRow(list[i]);
          sc.rows[r.d + '|' + r.n] = r;
        }
        if (list.length < 5) { sc.until = end; return finish(true); }
        last = String(list[list.length - 1].AA_YMD);
        /* 마지막 날짜에 행사가 더 있을 수 있어 그 날짜부터 다시 받되, 5건이 모두 같은 날이면 다음 날로 넘어갑니다 */
        next = String(list[0].AA_YMD) === last ? S.addDays(last, 1) : last;
        if (next > sc.until) { sc.until = next; }
        /* 가까운 날짜를 두 번 받은 뒤에는, 전에 받아 둔 곳 뒤로 건너뛰어 이어서 받습니다 */
        if (calls >= 2 && sc.until > next) { next = sc.until; }
        step(next);
      });
    }
    step(today);
  }

  /* 쌓아 둔 학사일정 행 목록. 오래됐으면 뒤에서 새로 받습니다 */
  function schedule() {
    var s = getSchool();
    var sc, now, rows, key;
    if (!s) { return []; }
    sc = loadSchedule(s);
    now = new Date().getTime();
    if (!scheduleBusy && Math.abs(now - sc.t) > SCHEDULE_EVERY && Math.abs(now - scheduleTried) > 5 * 60 * 1000) { refreshSchedule(s, sc); }
    rows = [];
    for (key in sc.rows) { if (sc.rows.hasOwnProperty(key)) { rows.push(sc.rows[key]); } }
    return rows;
  }

  /* 쉬는 평일 { 날짜: 이름 }과 그 날짜 목록 */
  function holidays() { return S.holidaysOf(schedule()); }

  function holidayList() {
    var map = holidays();
    var out = [];
    var k;
    for (k in map) { if (map.hasOwnProperty(k)) { out.push(k); } }
    return out;
  }

  /* D-day에 쓸 다가오는 학사일정. 우리 반 학년을 알면 그 학년 것만 */
  function scheduleEvents() {
    var c = getClass();
    return S.scheduleEvents(schedule(), S.toYmd(new Date()), c ? c.grade : '');
  }

  /* 우리 반: { grade, classNm }. 시간표 입력 화면에서 정합니다 */
  function getClass() {
    var tt = CDB.store.get('timetable', null);
    return tt && tt.auto && tt.auto.grade ? tt.auto : null;
  }

  /* "14:05" 꼴의 받은 시각 */
  function timeText(t) {
    var d = new Date(t);
    return R.pad(d.getHours()) + ':' + R.pad(d.getMinutes());
  }

  CDB.sources = {
    getSchool: getSchool,
    setSchool: setSchool,
    weather: weather,
    nextHours: nextHours,
    signalNow: signalNow,
    meal: meal,
    timetableAuto: timetableAuto,
    fetchTimetable: fetchTimetable,
    timetableMonday: timetableMonday,
    schedule: schedule,
    holidays: holidays,
    holidayList: holidayList,
    scheduleEvents: scheduleEvents,
    getClass: getClass,
    timeText: timeText
  };
})();

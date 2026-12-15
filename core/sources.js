/* 데이터 출처: 학교, 날씨와 미세먼지(Open-Meteo), 급식(나이스 교육정보 개방 포털).
   위젯은 여기서 값을 받아 쓰기만 하고, 주소나 응답 모양은 알 필요가 없습니다.
   인증키는 코드에 넣지 않습니다. 나이스는 인증키 없이 부릅니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var R = CDB.rules;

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
    timeText: timeText
  };
})();

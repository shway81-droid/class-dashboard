/* 규칙: 화면도 인터넷도 쓰지 않는 순수 계산입니다. 단위 테스트로 확인합니다.
   - 미세먼지 등급 (환경부 구간)
   - 날씨 코드의 뜻
   - 바깥놀이 신호등 */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  var GRADES = ['좋음', '보통', '나쁨', '매우 나쁨'];

  /* 환경부 구간. 미세먼지: 0~30, 31~80, 81~150, 151 이상 */
  function pm10Grade(v) {
    if (typeof v !== 'number' || isNaN(v)) { return -1; }
    return v <= 30 ? 0 : v <= 80 ? 1 : v <= 150 ? 2 : 3;
  }

  /* 초미세먼지: 0~15, 16~35, 36~75, 76 이상 */
  function pm25Grade(v) {
    if (typeof v !== 'number' || isNaN(v)) { return -1; }
    return v <= 15 ? 0 : v <= 35 ? 1 : v <= 75 ? 2 : 3;
  }

  /* 둘 중 나쁜 쪽을 따릅니다. 값이 없으면 -1 */
  function dustGrade(pm10, pm25) {
    return Math.max(pm10Grade(pm10), pm25Grade(pm25));
  }

  /* Open-Meteo가 주는 날씨 코드(WMO) → 말, 그림 글자, 비나 눈이 오는지 */
  function weatherInfo(code) {
    if (code === 0) { return { text: '맑음', icon: '☀️', wet: false }; }
    if (code === 1) { return { text: '대체로 맑음', icon: '🌤️', wet: false }; }
    if (code === 2) { return { text: '구름 조금', icon: '⛅', wet: false }; }
    if (code === 3) { return { text: '흐림', icon: '☁️', wet: false }; }
    if (code === 45 || code === 48) { return { text: '안개', icon: '🌫️', wet: false }; }
    if (code >= 51 && code <= 57) { return { text: '이슬비', icon: '🌦️', wet: true }; }
    if (code >= 61 && code <= 67) { return { text: '비', icon: '🌧️', wet: true }; }
    if (code >= 71 && code <= 77) { return { text: '눈', icon: '🌨️', wet: true }; }
    if (code >= 80 && code <= 82) { return { text: '소나기', icon: '🌧️', wet: true }; }
    if (code === 85 || code === 86) { return { text: '눈', icon: '🌨️', wet: true }; }
    if (code >= 95) { return { text: '천둥번개', icon: '⛈️', wet: true }; }
    return { text: '날씨', icon: '🌡️', wet: false };
  }

  /* 바깥놀이 신호등의 출발값. 학교나 교육청 기준이 있으면 설정에서 바꿉니다 */
  var SIGNAL_LIMITS = { hot: 33, warm: 31, cold: -5, rainSoon: 60 };

  var SIGNAL_TEXT = {
    ok: '운동장에서 놀기 좋은 날씨예요',
    dust: '미세먼지가 나빠요. 실내에서 놀아요',
    rain: '비나 눈이 와요. 실내에서 놀아요',
    hot: '너무 더워요. 실내에서 놀아요',
    soon: '곧 비나 눈 소식이 있어요',
    warm: '더워요. 물을 자주 마셔요',
    cold: '추워요. 따뜻하게 입고 나가요',
    manual: '선생님이 정한 신호예요'
  };

  /* 넣는 값: { temp, precipNow, code, nextProb, nextPrecip, pm10, pm25 }
     돌려주는 값: { level: 'go' | 'care' | 'stop', reason, text }
     빨강: 미세먼지나 초미세먼지가 나쁨 이상, 지금 비나 눈, 기온이 hot 이상
     노랑: 한 시간 안에 비 예보, 기온이 warm 이상 또는 cold 이하
     초록: 그 밖 */
  function signal(w, limits) {
    var L = limits || SIGNAL_LIMITS;
    var reason = 'ok';
    var level = 'go';

    if (dustGrade(w.pm10, w.pm25) >= 2) { level = 'stop'; reason = 'dust'; }
    else if (w.precipNow > 0 || weatherInfo(w.code).wet) { level = 'stop'; reason = 'rain'; }
    else if (w.temp >= L.hot) { level = 'stop'; reason = 'hot'; }
    else if (w.nextProb >= L.rainSoon || w.nextPrecip > 0) { level = 'care'; reason = 'soon'; }
    else if (w.temp >= L.warm) { level = 'care'; reason = 'warm'; }
    else if (w.temp <= L.cold) { level = 'care'; reason = 'cold'; }

    return { level: level, reason: reason, text: SIGNAL_TEXT[reason] };
  }

  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  /* 날짜 → "20261215" */
  function ymd(d) {
    return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
  }

  /* 날짜 → "2026-12-15T16" (Open-Meteo의 시간별 값과 비교할 때 씁니다) */
  function hourKey(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours());
  }

  /* 급식 한 줄 "카레라이스 (1.2.5)" → { name: '카레라이스', allergy: '1.2.5' } */
  function parseDish(text) {
    var s = String(text || '').replace(/^\s+|\s+$/g, '');
    var m = /^(.*?)\s*\(([\d.\s]+)\)\s*$/.exec(s);
    if (m) { return { name: m[1].replace(/\s+$/, ''), allergy: m[2].replace(/\s/g, '').replace(/\.$/, '') }; }
    return { name: s, allergy: '' };
  }

  /* 나이스 급식 한 건 → { dishes: [...], kcal: '642 kcal' } */
  function parseMeal(row) {
    var parts = String(row.DDISH_NM || '').split(/<br\s*\/?>/i);
    var dishes = [];
    var i, d, k;
    for (i = 0; i < parts.length; i++) {
      d = parseDish(parts[i]);
      if (d.name) { dishes.push(d); }
    }
    k = parseFloat(row.CAL_INFO);
    return { dishes: dishes, kcal: isNaN(k) ? '' : Math.round(k) + ' kcal' };
  }

  CDB.rules = {
    GRADES: GRADES,
    SIGNAL_LIMITS: SIGNAL_LIMITS,
    SIGNAL_TEXT: SIGNAL_TEXT,
    pm10Grade: pm10Grade,
    pm25Grade: pm25Grade,
    dustGrade: dustGrade,
    weatherInfo: weatherInfo,
    signal: signal,
    pad: pad,
    ymd: ymd,
    hourKey: hourKey,
    parseDish: parseDish,
    parseMeal: parseMeal
  };
})();

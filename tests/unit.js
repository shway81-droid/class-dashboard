/* 단위 테스트: 키와 인터넷 없이 도는 순수 계산만 확인합니다.
   브라우저에서는 tests/unit.html, 터미널에서는 `node tests/unit.js`로 돌립니다. */
(function () {
  'use strict';
  var isNode = typeof window === 'undefined';
  var root = isNode ? global : window;
  var results = [];

  if (isNode) {
    /* 브라우저용 파일을 그대로 불러오기 위해 window를 흉내 냅니다 */
    root.window = root;
    require('../core/registry.js');
    require('../core/layout.js');
    require('../core/rules.js');
    require('../core/school-rules.js');
    require('../core/backup.js');
    require('../core/awake.js');
  }

  var CDB = root.CDB;

  function test(name, fn) {
    try { fn(); results.push({ name: name, ok: true }); }
    catch (e) { results.push({ name: name, ok: false, error: e.message }); }
  }

  function same(actual, expected, what) {
    var a = JSON.stringify(actual);
    var b = JSON.stringify(expected);
    if (a !== b) { throw new Error((what || '값') + ': ' + a + ' ≠ ' + b); }
  }

  function items(sizes) {
    var list = [];
    var i;
    for (i = 0; i < sizes.length; i++) { list.push({ uid: 'w' + (i + 1), id: 'x', size: sizes.charAt(i) }); }
    return list;
  }

  /* 쪽마다 "uid@칸,줄" 꼴로 줄여서 비교합니다 */
  function shape(pages) {
    var out = [];
    var p, i, row;
    for (p = 0; p < pages.length; p++) {
      row = [];
      for (i = 0; i < pages[p].length; i++) { row.push(pages[p][i].item.uid + '@' + pages[p][i].col + ',' + pages[p][i].row); }
      out.push(row.join(' '));
    }
    return out;
  }

  /* ---------- 배치 계산 ---------- */
  test('위젯이 없으면 쪽도 없다', function () {
    same(CDB.paginate([]), []);
  });

  test('작게 8개는 한 쪽에 6개까지만 놓이고 나머지는 다음 쪽', function () {
    same(shape(CDB.paginate(items('SSSSSSSS'))), [
      'w1@0,0 w2@1,0 w3@2,0 w4@3,0 w5@0,1 w6@1,1',
      'w7@0,0 w8@1,0'
    ]);
  });

  test('크게 2개가 한 쪽을 꽉 채운다', function () {
    same(shape(CDB.paginate(items('LL'))), ['w1@0,0 w2@2,0']);
  });

  test('크게 3개면 세 번째는 다음 쪽', function () {
    same(shape(CDB.paginate(items('LLL'))), ['w1@0,0 w2@2,0', 'w3@0,0']);
  });

  test('크게가 들어갈 자리가 없으면 다음 쪽으로 넘긴다', function () {
    same(shape(CDB.paginate(items('SMLLSM'))), [
      'w1@0,0 w2@1,0',
      'w3@0,0 w4@2,0',
      'w5@0,0 w6@1,0'
    ]);
  });

  test('기본 구성(크게, 보통, 작게, 작게, 크게, 보통)은 두 쪽', function () {
    same(shape(CDB.paginate(items('LMSSLM'))), [
      'w1@0,0 w2@2,0 w3@2,1 w4@3,1',
      'w5@0,0 w6@2,0'
    ]);
  });

  test('앞쪽에 빈자리가 있어도 지나간 쪽으로 돌아가지 않는다 (순서 유지)', function () {
    same(shape(CDB.paginate(items('SMLS'))), ['w1@0,0 w2@1,0', 'w3@0,0 w4@2,0']);
  });

  test('보통은 줄 끝에 걸치지 않고 다음 줄로 내려간다', function () {
    same(shape(CDB.paginate(items('SSSM'))), ['w1@0,0 w2@1,0 w3@2,0 w4@0,1']);
  });

  test('크게 옆의 빈칸을 작게가 채운다', function () {
    same(shape(CDB.paginate(items('LSSSS'))), ['w1@0,0 w2@2,0 w3@3,0 w4@2,1 w5@3,1']);
  });

  test('모르는 크기는 작게로 다룬다', function () {
    var pages = CDB.paginate([{ uid: 'w1', id: 'x', size: '?' }]);
    same([pages[0][0].w, pages[0][0].h], [1, 1]);
  });

  test('모든 위젯이 격자(4칸 x 2줄) 안에 있고 서로 겹치지 않는다', function () {
    var pages = CDB.paginate(items('MSLSMSSLMSLLSMS'));
    var p, i, r, c, used, place, count = 0;
    for (p = 0; p < pages.length; p++) {
      used = {};
      if (pages[p].length > 6) { throw new Error((p + 1) + '쪽에 6개 초과'); }
      for (i = 0; i < pages[p].length; i++) {
        place = pages[p][i];
        count++;
        for (r = place.row; r < place.row + place.h; r++) {
          for (c = place.col; c < place.col + place.w; c++) {
            if (c > 3 || r > 1) { throw new Error('격자 밖: ' + place.item.uid); }
            if (used[c + ',' + r]) { throw new Error('겹침: ' + place.item.uid); }
            used[c + ',' + r] = true;
          }
        }
      }
    }
    same(count, 15, '놓인 개수');
  });

  /* ---------- 위젯 등록 ---------- */
  test('위젯 등록: 빠진 칸은 기본값으로 채운다', function () {
    var def = CDB.registerWidget({ id: 'unit-a', name: '시험', render: function () {} });
    same([def.size, def.needs, def.privacy], ['S', [], '없음']);
  });

  test('위젯 등록: 같은 id를 두 번 등록하면 오류', function () {
    var threw = false;
    try { CDB.registerWidget({ id: 'unit-a', name: '시험', render: function () {} }); } catch (e) { threw = true; }
    same(threw, true);
  });

  test('위젯 등록: render가 없으면 오류', function () {
    var threw = false;
    try { CDB.registerWidget({ id: 'unit-b', name: '시험' }); } catch (e) { threw = true; }
    same(threw, true);
  });

  /* ---------- 미세먼지 등급 (환경부 구간) ---------- */
  var R = CDB.rules;

  test('미세먼지 등급 경계: 30 좋음, 31 보통, 80 보통, 81 나쁨, 150 나쁨, 151 매우 나쁨', function () {
    same([R.pm10Grade(0), R.pm10Grade(30), R.pm10Grade(31), R.pm10Grade(80), R.pm10Grade(81), R.pm10Grade(150), R.pm10Grade(151)],
      [0, 0, 1, 1, 2, 2, 3]);
  });

  test('초미세먼지 등급 경계: 15 좋음, 16 보통, 35 보통, 36 나쁨, 75 나쁨, 76 매우 나쁨', function () {
    same([R.pm25Grade(15), R.pm25Grade(16), R.pm25Grade(35), R.pm25Grade(36), R.pm25Grade(75), R.pm25Grade(76)],
      [0, 1, 1, 2, 2, 3]);
  });

  test('둘 중 나쁜 쪽 등급을 따르고, 값이 없으면 -1', function () {
    same([R.dustGrade(10, 40), R.dustGrade(90, 5), R.dustGrade(null, null), R.dustGrade(20, null)], [2, 2, -1, 0]);
  });

  /* ---------- 바깥놀이 신호등 ---------- */
  function sig(over) {
    var w = { temp: 20, precipNow: 0, code: 1, nextProb: 0, nextPrecip: 0, pm10: 20, pm25: 10 };
    var k;
    for (k in over) { if (over.hasOwnProperty(k)) { w[k] = over[k]; } }
    return R.signal(w);
  }

  test('신호등: 맑고 좋은 날은 초록', function () {
    same([sig({}).level, sig({}).reason], ['go', 'ok']);
  });

  test('신호등: 미세먼지나 초미세먼지가 나쁨 이상이면 빨강', function () {
    same([sig({ pm10: 81 }).level, sig({ pm25: 36 }).level, sig({ pm10: 80, pm25: 35 }).level], ['stop', 'stop', 'go']);
  });

  test('신호등: 지금 비나 눈이 오면 빨강', function () {
    same([sig({ precipNow: 0.2 }).level, sig({ code: 61 }).level, sig({ code: 73 }).reason], ['stop', 'stop', 'rain']);
  });

  test('신호등: 33도 이상이면 빨강, 31도 이상이면 노랑', function () {
    same([sig({ temp: 33 }).level, sig({ temp: 32.9 }).level, sig({ temp: 31 }).level, sig({ temp: 30.9 }).level], ['stop', 'care', 'care', 'go']);
  });

  test('신호등: 영하 5도 이하이면 노랑', function () {
    same([sig({ temp: -5 }).level, sig({ temp: -4.9 }).level], ['care', 'go']);
  });

  test('신호등: 한 시간 안에 비 예보가 있으면 노랑', function () {
    same([sig({ nextProb: 60 }).reason, sig({ nextPrecip: 0.3 }).reason, sig({ nextProb: 59 }).level], ['soon', 'soon', 'go']);
  });

  test('신호등: 미세먼지 값이 없어도 날씨만으로 판단한다', function () {
    same(sig({ pm10: null, pm25: null }).level, 'go');
  });

  test('신호등: 기준을 바꿔 넣으면 그 기준을 따른다', function () {
    var w = { temp: 30, precipNow: 0, code: 0, nextProb: 0, nextPrecip: 0, pm10: 10, pm25: 5 };
    same(R.signal(w, { hot: 30, warm: 28, cold: -5, rainSoon: 60 }).level, 'stop');
  });

  /* ---------- 날씨 코드, 날짜 ---------- */
  test('날씨 코드: 0 맑음, 3 흐림, 63 비(젖음), 75 눈(젖음)', function () {
    same([R.weatherInfo(0).text, R.weatherInfo(3).text, R.weatherInfo(63).wet, R.weatherInfo(75).wet, R.weatherInfo(2).wet],
      ['맑음', '흐림', true, true, false]);
  });

  test('날짜를 8자리와 시간 열쇠로 바꾼다', function () {
    var d = new Date(2026, 2, 5, 9, 7);
    same([R.ymd(d), R.hourKey(d)], ['20260305', '2026-03-05T09']);
  });

  /* ---------- 급식 ---------- */
  test('급식 한 줄에서 이름과 알레르기 번호를 나눈다', function () {
    same([R.parseDish('카레라이스 (1.2.5.6)'), R.parseDish('피망나물무침 '), R.parseDish('클로렐라쌀밥(대저중앙)')],
      [{ name: '카레라이스', allergy: '1.2.5.6' }, { name: '피망나물무침', allergy: '' }, { name: '클로렐라쌀밥(대저중앙)', allergy: '' }]);
  });

  test('나이스 급식 한 건을 메뉴 목록과 열량으로 바꾼다', function () {
    var meal = R.parseMeal({ DDISH_NM: '인도커리라이스 (1.2.5)<br/>깍두기 (9)<br/>바나나 <br/>', CAL_INFO: '842.9 Kcal' });
    same([meal.dishes.length, meal.dishes[1], meal.kcal], [3, { name: '깍두기', allergy: '9' }, '843 kcal']);
  });

  /* ---------- 등교일 ---------- */
  var S = CDB.school;

  test('등교일: 금요일 다음은 월요일, 쉬는 날은 건너뛴다', function () {
    /* 2026-12-18은 금요일 */
    same([S.weekday('20261218'), S.nextSchoolDay('20261218'), S.nextSchoolDay('20261218', ['20261221']), S.schoolDayOnOrAfter('20261219')],
      [5, '20261221', '20261222', '20261221']);
  });

  /* ---------- 지금 교시 ---------- */
  var P = S.DEFAULT_PERIODS;

  test('지금 교시: 수업 중이면 그 교시, 쉬는 시간이면 다음 교시', function () {
    same([S.currentPeriod(P, 6, 9 * 60), S.currentPeriod(P, 6, 9 * 60 + 39), S.currentPeriod(P, 6, 9 * 60 + 40), S.currentPeriod(P, 6, 12 * 60 + 30)],
      [{ index: 0, state: 'now' }, { index: 0, state: 'now' }, { index: 1, state: 'next' }, { index: 4, state: 'next' }]);
  });

  test('지금 교시: 등교 전에는 1교시가 다음, 마지막 교시가 끝나면 끝', function () {
    same([S.currentPeriod(P, 6, 8 * 60), S.currentPeriod(P, 6, 14 * 60 + 30), S.currentPeriod(P, 4, 12 * 60 + 10)],
      [{ index: 0, state: 'next' }, { index: 6, state: 'done' }, { index: 4, state: 'done' }]);
  });

  test('지금 교시: 시각이 비어 있으면 강조하지 않는다', function () {
    same(S.currentPeriod([{ start: '', end: '' }], 1, 600), { index: -1, state: 'none' });
  });

  test('시각 읽기: 9:05, 09:05, 0905는 같고, 25:00은 틀린 값', function () {
    same([S.minutes('9:05'), S.minutes('09:05'), S.minutes('0905'), S.minutes('25:00'), S.minutes('아홉시'), S.clock(545)], [545, 545, 545, -1, -1, '09:05']);
  });

  /* ---------- 시간표 ---------- */
  var TT = { days: { 2: ['국어', '수학', '', '체육', '', ''], 3: ['과학', '과학', '영어'] }, today: { date: '20261215', subjects: ['미술', '미술', '', ''] } };

  test('시간표: 요일에 맞는 과목을 주고 끝의 빈 교시는 자른다', function () {
    /* 2026-12-16은 수요일 */
    same(S.subjectsFor(TT, '20261216'), { subjects: ['과학', '과학', '영어'], changed: false });
  });

  test("시간표: '오늘만 바꾸기'는 그날에만 쓰이고 다음 주 같은 요일에는 원래대로", function () {
    same([S.subjectsFor(TT, '20261215'), S.subjectsFor(TT, '20261222')],
      [{ subjects: ['미술', '미술'], changed: true }, { subjects: ['국어', '수학', '', '체육'], changed: false }]);
  });

  test('시간표: 주말과 넣지 않은 요일은 빈 목록', function () {
    same([S.subjectsFor(TT, '20261219').subjects, S.subjectsFor(TT, '20261214').subjects, S.subjectsFor(null, '20261215').subjects], [[], [], []]);
  });

  /* ---------- 당번 순환 ---------- */
  /* 2026-12-14는 월요일. 5명, 2명씩, 14일에 1번부터 */
  var DUTY = { per: 2, cycle: 'day', anchor: '20261214', first: 1, skips: [] };

  test('당번: 매일 두 명씩 차례로 돌고 끝에서 처음으로 이어진다', function () {
    same([S.dutyFor(DUTY, 5, '20261214').numbers, S.dutyFor(DUTY, 5, '20261215').numbers, S.dutyFor(DUTY, 5, '20261216').numbers, S.dutyFor(DUTY, 5, '20261217').numbers],
      [[1, 2], [3, 4], [5, 1], [2, 3]]);
  });

  test('당번: 주말에는 월요일 당번을 보여 주고, 주말은 차례에 넣지 않는다', function () {
    var sat = S.dutyFor(DUTY, 5, '20261219');
    same([S.dutyFor(DUTY, 5, '20261218').numbers, sat.numbers, sat.date, sat.isToday, S.dutyFor(DUTY, 5, '20261221').numbers],
      [[4, 5], [1, 2], '20261221', false, [1, 2]]);
  });

  test('당번: 쉬는 날은 건너뛰어 그날 당번이 다음 등교일로 미뤄진다', function () {
    var cfg = { per: 2, cycle: 'day', anchor: '20261214', first: 1, skips: ['20261215'] };
    var off = S.dutyFor(cfg, 5, '20261215');
    same([off.numbers, off.date, off.isToday, S.dutyFor(cfg, 5, '20261216').numbers, S.dutyFor(cfg, 5, '20261217').numbers],
      [[3, 4], '20261216', false, [3, 4], [5, 1]]);
  });

  test('당번: 매주 바꾸면 한 주 내내 같고 다음 주 월요일에 바뀐다', function () {
    var cfg = { per: 1, cycle: 'week', anchor: '20261216', first: 3, skips: [] };
    same([S.dutyFor(cfg, 4, '20261214').numbers, S.dutyFor(cfg, 4, '20261218').numbers, S.dutyFor(cfg, 4, '20261221').numbers, S.dutyFor(cfg, 4, '20261228').numbers, S.dutyFor(cfg, 4, '20270104').numbers],
      [[3], [3], [4], [1], [2]]);
  });

  test('당번: 인원이 없으면 빈 목록, 한 번에 뽑는 수가 인원보다 많으면 인원만큼', function () {
    same([S.dutyFor(DUTY, 0, '20261214').numbers, S.dutyFor({ per: 6, anchor: '20261214', first: 1 }, 3, '20261214').numbers], [[], [1, 2, 3]]);
  });

  /* ---------- 날짜별 알림 ---------- */
  var NOTES = { '20261214': { notice: '월요일 알림' }, '20261215': { notice: '화요일 알림' }, '20261120': { notice: '오래된 알림' } };

  test('알림: 오늘 것이 있으면 오늘 것, 없으면 가장 최근 것', function () {
    var tue = S.notesFor(NOTES, '20261215');
    var wed = S.notesFor(NOTES, '20261216');
    same([tue.date, tue.isToday, wed.date, wed.isToday, wed.entry.notice], ['20261215', true, '20261215', false, '화요일 알림']);
  });

  test('알림: 2주보다 오래된 것은 보여 주지 않고, 앞날의 것은 고르지 않는다', function () {
    same([S.notesFor({ '20261120': {} }, '20261215'), S.notesFor(NOTES, '20261213'), S.notesFor(NOTES, '20261201').date, S.notesFor({}, '20261215')], [null, null, '20261120', null]);
  });

  test('알림: 준비물 제목이 보는 날에 맞게 바뀐다 (내일 → 오늘, 금요일에는 월요일)', function () {
    same([S.suppliesLabel('20261215', '20261215'), S.suppliesLabel('20261215', '20261216'), S.suppliesLabel('20261218', '20261218'), S.suppliesLabel('20261218', '20261221'), S.suppliesLabel('20261215', '20261217')],
      ['내일 준비물', '오늘 준비물', '월요일 준비물', '오늘 준비물', '준비물']);
  });

  test('알림: 오래된 날짜는 지우고, 여러 줄 글은 빈 줄을 뺀 목록으로', function () {
    same([S.pruneNotes(NOTES, '20261215', 10), S.lines(' 가 \n\n나\r\n ')], [{ '20261214': { notice: '월요일 알림' }, '20261215': { notice: '화요일 알림' } }, ['가', '나']]);
  });

  /* ---------- D-day, 생일 ---------- */
  test('D-day: 지난 날은 빼고 가까운 것부터, 당일은 D-DAY', function () {
    var list = S.ddayList([{ name: '졸업', date: '2027-02-10' }, { name: '방학', date: '2026-12-31' }, { name: '지난 일', date: '2026-12-01' }, { name: '오늘', date: '20261215' }, { name: '', date: '2026-12-20' }], '20261215');
    same([list.length, list[0].label, list[1].name, list[1].label, list[2].name], [3, 'D-DAY', '방학', 'D-16', '졸업']);
  });

  test('날짜 읽기: 2026-12-31, 2026.1.5, 20261231을 읽고 틀린 날짜는 빈 값', function () {
    same([S.dateKey('2026-12-31'), S.dateKey('2026.1.5'), S.dateKey('20261231'), S.dateKey('2026-13-01'), S.dateKey('내일'), S.dateText('20261231', true)],
      ['20261231', '20260105', '20261231', '', '', '12월 31일 목요일']);
  });

  var ROSTER = { showNumbers: false, students: [{ name: '가', bm: 12, bd: 15 }, { name: '나', bm: 12, bd: 3, hideBirthday: true }, { name: '', bm: 12, bd: 20 }, { name: '라', bm: 3, bd: 1 }] };

  test('생일: 이번 달 것만 날짜 순으로, 표시를 끈 학생은 뺀다', function () {
    same(S.birthdaysIn(ROSTER, '20261215'), [{ number: 1, day: 15, today: true }, { number: 3, day: 20, today: false }]);
  });

  test('이름 표시: 이름이 없거나 번호로 보이기를 켜면 번호만 나온다', function () {
    var hidden = { showNumbers: true, students: ROSTER.students };
    same([S.displayName(ROSTER, 1), S.displayName(ROSTER, 3), S.displayName(hidden, 1), S.displayName(hidden, 4), S.displayName(ROSTER, 9)], ['가', '3번', '1번', '4번', '9번']);
  });

  test('나이스 시간표: 날짜별 교시 순으로 묶고, 과목이 없는 행과 빈 교시를 다룬다', function () {
    var rows = [
      { ALL_TI_YMD: '20261221', PERIO: '2', ITRT_CNTNT: '과학' }, { ALL_TI_YMD: '20261221', PERIO: '1', ITRT_CNTNT: '국어' },
      { ALL_TI_YMD: '20261222', PERIO: '3', ITRT_CNTNT: '수학' }, { ALL_TI_YMD: '20261225', PERIO: '1', ITRT_CNTNT: null }
    ];
    var map = S.neisTimetable(rows);
    same([map, S.weekFromAuto(map, '20261221')[2], S.weekFromAuto(map, '20261221')[5]],
      [{ '20261221': ['국어', '과학'], '20261222': ['', '', '수학'] }, ['', '', '수학'], []]);
  });

  test('시간표 자동: 받은 주는 나이스 것을, 통째로 빈 주와 끈 때는 직접 넣은 표를, 오늘만 바꾸기는 가장 먼저', function () {
    var tt = { days: { 1: ['국어'], 2: ['수학'] }, auto: { on: true, grade: '5', classNm: '1' } };
    var auto = { '20261221': ['과학', '도덕'] };
    var off = { days: tt.days, auto: { on: false } };
    var changed = { days: tt.days, auto: tt.auto, today: { date: '20261221', subjects: ['체육'] } };
    same([S.subjectsFor(tt, '20261221', auto), S.subjectsFor(tt, '20261222', auto), S.subjectsFor(tt, '20261221', {}), S.subjectsFor(tt, '20261221', null), S.subjectsFor(off, '20261221', auto), S.subjectsFor(changed, '20261221', auto)],
      [{ subjects: ['과학', '도덕'], changed: false, auto: true }, { subjects: [], changed: false, auto: true }, { subjects: ['국어'], changed: false, auto: false },
        { subjects: ['국어'], changed: false, auto: false }, { subjects: ['국어'], changed: false, auto: false }, { subjects: ['체육'], changed: true, auto: false }]);
  });

  test('학사일정: 쉬는 평일만 고르고, D-day에는 우리 학년 행사와 방학 첫날만 가까운 순으로', function () {
    var raw = [
      { AA_YMD: '20261225', EVENT_NM: '성탄절', SBTR_DD_SC_NM: '공휴일', FIV_GRADE_EVENT_YN: 'Y', SIX_GRADE_EVENT_YN: 'Y' },
      { AA_YMD: '20261226', EVENT_NM: '토요휴업일', SBTR_DD_SC_NM: '휴업일', FIV_GRADE_EVENT_YN: 'Y' },
      { AA_YMD: '20270108', EVENT_NM: '졸업식', SBTR_DD_SC_NM: '해당없음', ONE_GRADE_EVENT_YN: 'N', TW_GRADE_EVENT_YN: 'N', THREE_GRADE_EVENT_YN: 'N', FR_GRADE_EVENT_YN: 'N', FIV_GRADE_EVENT_YN: 'N', SIX_GRADE_EVENT_YN: 'Y' },
      { AA_YMD: '20270112', EVENT_NM: '겨울방학', SBTR_DD_SC_NM: '휴업일' }, { AA_YMD: '20270111', EVENT_NM: '겨울방학', SBTR_DD_SC_NM: '휴업일' },
      { AA_YMD: '20270106', EVENT_NM: ' 학예회 ', SBTR_DD_SC_NM: '해당없음' }, { AA_YMD: '20270107', EVENT_NM: '학예회', SBTR_DD_SC_NM: '해당없음' }
    ];
    var rows = [];
    var i;
    for (i = 0; i < raw.length; i++) { rows.push(S.scheduleRow(raw[i])); }
    same([rows[2], S.holidaysOf(rows), S.scheduleEvents(rows, '20261223', '5'), S.scheduleEvents(rows, '20261223', '6').length, S.scheduleEvents(rows, '20270111', '5')],
      [{ d: '20270108', n: '졸업식', k: 'event', g: '6' }, { '20261225': '성탄절', '20270111': '겨울방학', '20270112': '겨울방학' },
        [{ name: '학예회', date: '2027-01-06', auto: true }, { name: '겨울방학', date: '2027-01-11', auto: true }], 3, []]);
  });

  test('D-day 합치기: 직접 넣은 것을 앞에 두고, 숨긴 이름과 이름이 같은 자동 일정은 뺀다', function () {
    same(S.mergeDday([{ name: '겨울방학', date: '2027-01-09' }], [{ name: '겨울방학', date: '2027-01-11' }, { name: '학예회', date: '2027-01-06' }, { name: '졸업식', date: '2027-01-08' }], { '졸업식': true }),
      [{ name: '겨울방학', date: '2027-01-09' }, { name: '학예회', date: '2027-01-06' }]);
  });

  test('미리 넣은 알림장: 정한 시각 전에는 전날 것, 뒤에는 그날 것. 전날 것이 없거나 직접 쓴 것은 바로', function () {
    var notes = { '20261221': { notice: '월' }, '20261222': { notice: '화', pre: true }, '20261223': { notice: '수' } };
    same([S.notesAt(notes, '20261222', 779, 780).date, S.notesAt(notes, '20261222', 780, 780).date, S.notesAt(notes, '20261223', 500, 780).date,
      S.notesAt({ '20261222': { notice: '화', pre: true } }, '20261222', 500, 780).date, S.notesAt({}, '20261222', 500, 780)],
      ['20261221', '20261222', '20261223', '20261222', null]);
  });

  test('쉬는 날: 학사일정의 공휴일을 건너뛰어 당번을 미루고 준비물 요일을 부른다', function () {
    var cfg = { per: 1, cycle: 'day', anchor: '20261223', first: 1, skips: ['20261225'] };
    same([S.dutyFor(cfg, 10, '20261224').numbers, S.dutyFor(cfg, 10, '20261225').numbers, S.dutyFor(cfg, 10, '20261225').date, S.dutyFor(cfg, 10, '20261228').numbers,
      S.suppliesLabel('20261224', '20261224', ['20261225']), S.suppliesLabel('20261224', '20261224')],
      [[2], [3], '20261228', [3], '월요일 준비물', '내일 준비물']);
  });

  test('알림장 카드: 줄을 묶음마다 하나는 주고 남는 줄을 고르게 나눈다', function () {
    same([S.shareLines([1, 0, 2], 9), S.shareLines([10, 1, 10], 9), S.shareLines([5, 5, 5], 9)], [[1, 1, 2], [4, 1, 4], [3, 3, 3]]);
  });

  test('알림장 카드: 예전 숙제 카드는 알림장이 있으면 빼고, 없으면 그 자리를 알림장으로 바꾼다', function () {
    same([CDB.mergeNoteCards([{ uid: 'w1', id: 'notice', size: 'M' }, { uid: 'w2', id: 'homework', size: 'M' }, { uid: 'w3', id: 'duty', size: 'S' }]),
      CDB.mergeNoteCards([{ uid: 'w2', id: 'homework', size: 'L' }, { uid: 'w3', id: 'duty', size: 'S' }])],
      [[{ uid: 'w1', id: 'notice', size: 'M' }, { uid: 'w3', id: 'duty', size: 'S' }], [{ uid: 'w2', id: 'notice', size: 'L' }, { uid: 'w3', id: 'duty', size: 'S' }]]);
  });

  test('어두운 화면: 16:30부터 자정을 넘겨 07:30 전까지, 끄면 언제나 아님', function () {
    var a = S.minutes('16:30');
    var b = S.minutes('07:30');
    same([S.isNight(a - 1, a, b), S.isNight(a, a, b), S.isNight(0, a, b), S.isNight(b - 1, a, b), S.isNight(b, a, b), S.isNight(a, S.minutes(''), b), S.isNight(600, 540, 660), S.isNight(660, 540, 660), S.isNight(a, a, a)],
      [false, true, true, true, false, false, true, false, false]);
  });

  test('화면 켜 두기: 하교 전까지는 어두운 화면에서 놓고, 밤에도는 계속 켜고, 끔이거나 안 보이면 놓는다', function () {
    var w = CDB.awake.wanted;
    same([w('day', false, false), w('day', true, false), w('always', true, false), w('off', false, false), w('always', false, true)],
      [true, false, true, false, false]);
  });

  /* ---------- 꾸러미와 켜고 끄기 ---------- */
  var W = {
    clock: { id: 'clock', bundle: '아침', size: 'S' }, meal: { id: 'meal', bundle: '아침', size: 'M' }, dust: { id: 'dust', bundle: '아침', size: 'S', optional: true },
    notice: { id: 'notice', bundle: '알림', size: 'M' }, duty: { id: 'duty', bundle: '운영', size: 'S' }
  };
  var ORDER = ['clock', 'meal', 'dust', 'notice', 'duty'];
  function ids(list) { var o = []; var i; for (i = 0; i < list.length; i++) { o.push(list[i].id); } return o.join(','); }

  test('꾸러미: 고른 꾸러미의 위젯만 놓고, 꾸미기에서만 넣는 위젯은 저절로 넣지 않는다', function () {
    same([ids(CDB.layoutForBundles(W, ORDER, ['아침', '운영'], [])), ids(CDB.layoutForBundles(W, ORDER, [], [])), ids(CDB.layoutForBundles(W, ORDER, ['아침', '알림', '운영'], null))],
      ['clock,meal,duty', '', 'clock,meal,notice,duty']);
  });

  test('꾸러미: 이미 놓인 위젯은 순서, 크기, 제목을 그대로 두고 빠진 것만 뒤에 더한다', function () {
    var now = [{ uid: 'w7', id: 'duty', size: 'M', title: '청소 당번' }, { uid: 'w2', id: 'meal', size: 'L' }, { uid: 'w3', id: 'notice', size: 'M' }, { uid: 'w9', id: 'dust', size: 'S' }];
    var out = CDB.layoutForBundles(W, ORDER, ['아침', '운영'], now);
    same([ids(out), out[0].title, out[1].size, out[3].uid], ['duty,meal,dust,clock', '청소 당번', 'L', 'w10']);
  });

  test('켜고 끄기: 꺼진 위젯은 맨 뒤에 새 번호로 더하고, 켜진 위젯은 모두 뺀다', function () {
    var now = [{ uid: 'w1', id: 'clock', size: 'S' }, { uid: 'w4', id: 'duty', size: 'S' }, { uid: 'w5', id: 'duty', size: 'S' }];
    var on = CDB.toggleWidget(W, 'meal', now);
    same([ids(on), on[3].uid, on[3].size, ids(CDB.toggleWidget(W, 'duty', now)), now.length], ['clock,duty,duty,meal', 'w6', 'M', 'clock', 3]);
  });

  /* ---------- 설정 내보내기와 가져오기 ---------- */
  test('내보내기: 허용된 설정만 담고 잠금 숫자와 받아 둔 급식·날씨는 뺀다', function () {
    var text = CDB.backup.pack({ school: { name: '가' }, pin: '1234', 'cache.meal': { v: 1 }, 'duty.w7': { per: 2 }, roster: { students: [] }, motto: null, check: 1 }, '20261223');
    var obj = JSON.parse(text);
    var names = [];
    var k;
    for (k in obj.data) { if (obj.data.hasOwnProperty(k)) { names.push(k); } }
    same([obj.app, obj.savedAt, names.sort()], ['class-dashboard', '20261223', ['duty.w7', 'roster', 'school']]);
  });

  test('가져오기: 내보낸 글을 그대로 되돌리고, 끼워 넣은 다른 이름은 버린다', function () {
    var data = { school: { name: '가', code: '1' }, timetable: { days: { 1: ['국어'] } }, 'duty.w7': { per: 2, skips: [] } };
    var back = CDB.backup.unpack(CDB.backup.pack(data, '20261223'));
    var tampered = CDB.backup.unpack(JSON.stringify({ app: 'class-dashboard', version: 1, data: { pin: '0000', 'cache.meal': 1, motto: { text: '가' } } }));
    same([back.ok, back.data, back.savedAt, tampered.data], [true, data, '20261223', { motto: { text: '가' } }]);
  });

  test('가져오기: 깨진 글, 다른 앱의 글, 더 새 버전의 글은 받지 않는다', function () {
    same([CDB.backup.unpack('{깨진 글').ok, CDB.backup.unpack('').ok, CDB.backup.unpack('{"app":"other","data":{}}').ok, CDB.backup.unpack('{"app":"class-dashboard","version":99,"data":{}}').ok, CDB.backup.unpack('[1,2]').ok],
      [false, false, false, false, false]);
  });

  /* ---------- 결과 ---------- */
  var failed = 0;
  var i, line, box, node;
  for (i = 0; i < results.length; i++) { if (!results[i].ok) { failed++; } }

  if (isNode) {
    for (i = 0; i < results.length; i++) {
      console.log((results[i].ok ? '통과  ' : '실패  ') + results[i].name + (results[i].ok ? '' : '\n      ' + results[i].error));
    }
    console.log('\n' + results.length + '개 중 ' + (results.length - failed) + '개 통과, ' + failed + '개 실패');
    process.exit(failed ? 1 : 0);
  } else {
    box = document.getElementById('out');
    for (i = 0; i < results.length; i++) {
      line = (results[i].ok ? '통과  ' : '실패  ') + results[i].name + (results[i].ok ? '' : ' → ' + results[i].error);
      node = document.createElement('div');
      node.style.color = results[i].ok ? '#17642a' : '#9b1c1c';
      node.appendChild(document.createTextNode(line));
      box.appendChild(node);
    }
    document.getElementById('sum').appendChild(document.createTextNode(
      results.length + '개 중 ' + (results.length - failed) + '개 통과, ' + failed + '개 실패'));
  }
})();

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

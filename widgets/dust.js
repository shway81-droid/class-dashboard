/* 미세먼지 (조사 3번): 격자에 크게 따로 놓고 싶을 때 쓰는 위젯입니다.
   맨 위 날씨 카드에도 등급이 나오므로 처음 구성에는 들어가지 않습니다.
   Open-Meteo의 값은 측정소 실측이 아니라 예보 모델값이라 '예보값'이라고 표시합니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var R = CDB.rules;
  var COLORS = ['#2f6fde', '#2b9a4b', '#e07a10', '#d0392b'];

  CDB.registerWidget({
    id: 'dust', name: '미세먼지', icon: '😷', color: 'sky', number: 3, bundle: '아침', size: 'S',
    needs: ['위치'], optional: true,
    refresh: 60,
    render: function (box, ctx) {
      var src = CDB.sources.weather();
      var w = src.value;
      var wrap = el('div', 'w-center');
      var grade, big;

      if (src.need) { wrap.appendChild(el('div', 'w-msg', '학교를 고르면 나와요')); box.appendChild(wrap); return; }
      grade = w ? R.dustGrade(w.pm10, w.pm25) : -1;
      if (grade < 0) {
        wrap.appendChild(el('div', 'w-msg', src.loading ? '받는 중이에요…' : '미세먼지를 받지 못했어요'));
        box.appendChild(wrap);
        return;
      }
      big = el('div', 'w-big', R.GRADES[grade]);
      big.style.color = COLORS[grade];
      /* '매우 나쁨'은 길어서 조금 작게 */
      if (ctx.size === 'M') { big.style.fontSize = '2.8rem'; }
      if (grade === 3 && ctx.size !== 'L') { big.style.fontSize = '2.2rem'; }
      wrap.appendChild(big);
      wrap.appendChild(el('div', 'w-sub', '미세 ' + Math.round(w.pm10) + ' · 초미세 ' + Math.round(w.pm25)));
      wrap.appendChild(el('div', 'w-note', '예보값' + (src.stale ? ' · ' + CDB.sources.timeText(src.time) + ' 기준' : '')));
      box.appendChild(wrap);
    }
  });
})();

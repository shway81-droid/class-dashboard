/* 날씨 (조사 2번): 맨 위 하늘 오른쪽 카드.
   지금 기온과 날씨, 최고·최저, 시간대별 예보에 더해 미세먼지 네모와 바깥놀이 신호등 한 줄을 함께 보여 줍니다.
   학교 위치로 Open-Meteo에서 30분마다 받습니다. 미세먼지는 측정소 실측이 아니라 예보 모델값입니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var R = CDB.rules;

  var DUST_CLASS = ['h-dust-good', 'h-dust-ok', 'h-dust-bad', 'h-dust-worst'];
  var DUST_FACE = ['😊', '🙂', '😷', '😷'];

  function deg(v) { return Math.round(v) + '°'; }

  function message(box, text) {
    var card = el('div', 'h-weather');
    card.appendChild(el('div', 'h-msg', text));
    box.appendChild(card);
  }

  CDB.registerWidget({
    id: 'weather', name: '날씨와 미세먼지', icon: '⛅', number: 2, bundle: '아침',
    zone: 'header', side: 'right', needs: ['위치'],
    refresh: 60, /* 1분마다 다시 그리며, 받은 지 30분이 넘었으면 새로 받습니다 */
    render: function (box) {
      var src = CDB.sources.weather();
      var w = src.value;
      var card, row, dust, grade, info, text, hours, i, hour, line, sig, tail;

      if (src.need === 'school') { return message(box, '꾸미기에서 학교를 고르면 날씨가 나와요'); }
      if (src.need === 'location') { return message(box, '학교 위치를 찾지 못했어요. 꾸미기에서 위치를 다시 찾아 주세요'); }
      if (!w) { return message(box, src.failed ? '날씨를 받지 못했어요. 인터넷을 확인해 주세요' : '날씨를 받는 중이에요…'); }

      card = el('div', 'h-weather');
      row = el('div', 'h-row');

      /* 미세먼지 네모: 미세먼지와 초미세먼지 가운데 나쁜 쪽 등급 */
      grade = R.dustGrade(w.pm10, w.pm25);
      dust = el('div', 'h-dust ' + (grade < 0 ? 'h-dust-none' : DUST_CLASS[grade]), '미세먼지');
      dust.appendChild(el('b', '', grade < 0 ? '–' : DUST_FACE[grade]));
      dust.appendChild(document.createTextNode(grade < 0 ? '모름' : R.GRADES[grade]));
      row.appendChild(dust);

      info = R.weatherInfo(w.code);
      row.appendChild(el('div', 'h-icon', info.icon));
      /* 두 자리 기온과 영하는 자리를 많이 차지하므로 글자를 줄여 최고·최저가 잘리지 않게 합니다 */
      row.appendChild(el('div', 'h-temp' + (deg(w.temp).length > 3 ? ' h-temp-4' : deg(w.temp).length > 2 ? ' h-temp-3' : ''), deg(w.temp)));

      text = el('div', 'h-text');
      text.appendChild(el('b', '', info.text));
      if (w.max !== null && w.min !== null) { text.appendChild(el('div', '', '최고 ' + deg(w.max) + ' · 최저 ' + deg(w.min))); }
      if (grade >= 0) { text.appendChild(el('div', '', '미세 ' + Math.round(w.pm10) + ' · 초미세 ' + Math.round(w.pm25))); }
      row.appendChild(text);

      /* 기온이나 미세먼지 숫자가 길면 시간대 예보를 한 칸 줄여 자리를 만듭니다 */
      hours = CDB.sources.nextHours(w, deg(w.temp).length > 3 || w.pm10 >= 100 || w.pm25 >= 100 ? 3 : 4);
      for (i = 0; i < hours.length; i++) {
        hour = el('div', 'h-hour', parseInt(hours[i].t.substring(11, 13), 10) + '시');
        hour.appendChild(el('div', '', R.weatherInfo(hours[i].code).icon));
        hour.appendChild(el('b', '', deg(hours[i].temp)));
        row.appendChild(hour);
      }
      card.appendChild(row);

      /* 바깥놀이 신호등 한 줄 + 출처 표기 */
      sig = CDB.sources.signalNow(w);
      line = el('div', 'h-line');
      tail = el('span', 'h-tail', src.stale ? CDB.sources.timeText(src.time) + ' 받음 · Open-Meteo' : 'Open-Meteo 예보값');
      line.appendChild(tail);
      line.appendChild(el('b', '', '바깥놀이'));
      line.appendChild(el('span', 'h-light h-light-' + sig.level));
      line.appendChild(document.createTextNode(sig.text));
      card.appendChild(line);

      box.appendChild(card);
    }
  });
})();

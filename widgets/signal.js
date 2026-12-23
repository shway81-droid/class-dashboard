/* 바깥놀이 신호등 (조사 4번): 격자에 크게 따로 놓고 싶을 때 쓰는 위젯입니다.
   맨 위 날씨 카드에도 한 줄로 나오므로 처음 구성에는 들어가지 않습니다.
   규칙은 core/rules.js의 signal에 있고, 선생님이 꾸미기에서 오늘 하루만 덮어쓸 수 있습니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var WORDS = { go: '운동장 가능', care: '주의', stop: '실내 놀이' };

  CDB.registerWidget({
    id: 'signal', name: '바깥놀이 신호등', icon: '🚦', color: 'mint', number: 4, bundle: '아침', size: 'S',
    needs: ['위치'], optional: true,
    refresh: 60,
    render: function (box) {
      var src = CDB.sources.weather();
      var wrap = el('div', 'w-center');
      var sig, lamp;

      if (src.need) { wrap.appendChild(el('div', 'w-msg', '학교를 고르면 나와요')); box.appendChild(wrap); return; }
      if (!src.value) {
        wrap.appendChild(el('div', 'w-msg', src.loading ? '받는 중이에요…' : '날씨를 받지 못했어요'));
        box.appendChild(wrap);
        return;
      }
      sig = CDB.sources.signalNow(src.value);
      lamp = el('div', 'w-lamp-box');
      lamp.appendChild(el('span', 'w-lamp h-light-' + sig.level));
      wrap.appendChild(lamp);
      wrap.appendChild(el('div', 'w-lamp-word', WORDS[sig.level]));
      wrap.appendChild(el('div', 'w-note w-lamp-note', sig.text));
      box.appendChild(wrap);
    }
  });
})();

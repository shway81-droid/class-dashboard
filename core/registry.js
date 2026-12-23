/* 위젯 목록: 위젯 파일이 스스로 CDB.registerWidget(...)으로 등록합니다.
   위젯을 더할 때 틀(core/)은 고치지 않습니다.

   등록 약속
     id, name   위젯 식별자와 화면에 보이는 이름
     shortName  작게 놓았을 때 쓰는 짧은 이름 (없으면 name)
     number     조사 문서의 위젯 번호
     bundle     속한 꾸러미 (아침, 알림, 운영)
     icon       탭과 목록에 붙는 그림 글자 (예: '🍚')
     color      제목과 강조 색 'sky', 'mint', 'peach', 'lemon', 'lilac', 'rose'
     zone       'header'면 격자가 아니라 맨 위 하늘에 놓입니다. side는 'left' 또는 'right'
     size       기본 크기 'S'(작게 1칸), 'M'(보통 2칸), 'L'(크게 4칸)
     optional   true면 처음 구성에 넣지 않고 꾸미기에서만 넣을 수 있습니다
     needs      필요한 것 ['학교', '위치', '명단', '시간표']
     privacy    '없음' 또는 '이름'. '이름'이면 번호 표시 선택지를 반드시 제공
     render     function (칸, ctx) 위젯 칸에 내용을 그립니다. ctx = { size, item, store }
     edit       function (칸, ctx) 편집 화면을 그립니다 (입력 위젯만)
     refresh    새로 고치는 주기(초). 없으면 한 번만 그립니다 */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  /* 격자는 가로 4칸, 세로 2칸입니다 */
  CDB.SIZES = {
    S: { w: 1, h: 1, name: '작게' },
    M: { w: 2, h: 1, name: '보통' },
    L: { w: 2, h: 2, name: '크게' }
  };
  CDB.SIZE_ORDER = ['S', 'M', 'L'];

  /* 색 이름. 실제 색은 core/style.css의 .w-c-이름 에 있습니다 */
  CDB.COLORS = { sky: 1, mint: 1, peach: 1, lemon: 1, lilac: 1, rose: 1 };

  CDB.widgets = {};      /* id → 위젯 정의 */
  CDB.widgetOrder = [];  /* 등록된 순서 */

  CDB.registerWidget = function (def) {
    if (!def || !def.id || !def.name || typeof def.render !== 'function') {
      throw new Error('위젯 등록에는 id, name, render가 필요합니다');
    }
    if (CDB.widgets[def.id]) { throw new Error('이미 등록된 위젯입니다: ' + def.id); }
    if (!CDB.SIZES[def.size]) { def.size = 'S'; }
    if (!def.needs) { def.needs = []; }
    if (!def.privacy) { def.privacy = '없음'; }
    if (!CDB.COLORS[def.color]) { def.color = 'sky'; }
    CDB.widgets[def.id] = def;
    CDB.widgetOrder.push(def.id);
    return def;
  };
})();

/* 시작: 위젯 파일이 모두 등록된 뒤 마지막에 불립니다 */
(function () {
  'use strict';
  var CDB = window.CDB;

  function start() {
    CDB.board.fitFont();
    window.onresize = CDB.board.fitFont;

    CDB.board.bindPaging();
    CDB.board.render();

    /* 톱니: 편집 잠금을 풀어야 구성 화면이 열립니다 */
    document.getElementById('btnEdit').onclick = function () {
      CDB.lock.ask(function () { CDB.editor.open(); });
    };

    if (!CDB.store.persistent) {
      document.getElementById('warn').style.display = 'inline';
    }
  }

  start();
})();

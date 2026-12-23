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

    /* 꺼 두었던 화면이 다시 켜지면 그날 내용으로 바로 다시 그리고, 오래된 값은 새로 받습니다 */
    if (document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden) { CDB.data.retryNow(); }
      }, false);
    }

    CDB.night.start();
    CDB.awake.start();
    CDB.fullscreen.start();

    /* 한 번도 설정하지 않은 기기에서는 처음 설정을 엽니다 */
    CDB.setup.openIfFirstRun();

    if (!CDB.store.persistent) {
      document.getElementById('warn').style.display = 'inline';
    }
  }

  start();
})();

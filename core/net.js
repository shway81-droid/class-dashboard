/* 데이터 받기: 인터넷에서 받아 온 값을 받은 시각과 함께 기기에 저장합니다.
   새로 받기에 실패하면 저장된 값을 그대로 돌려주고 '오래됨' 표시를 붙입니다.
   낡은 브라우저를 위해 fetch 대신 XMLHttpRequest를 씁니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  var RETRY_MS = 5 * 60 * 1000; /* 실패한 뒤 다시 시도하기까지 기다리는 시간 */
  var inflight = {};
  var lastTry = {};
  var failed = {};

  function now() { return new Date().getTime(); }

  function getJSON(url, cb) {
    var done = false;
    var xhr;
    function finish(err, data) {
      if (done) { return; }
      done = true;
      cb(err, data);
    }
    try {
      xhr = new XMLHttpRequest();
      xhr.open('GET', url, true);
      xhr.timeout = 15000;
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4) { return; }
        if (xhr.status >= 200 && xhr.status < 300) {
          try { finish(null, JSON.parse(xhr.responseText)); }
          catch (e) { finish('응답을 읽지 못했습니다'); }
        } else {
          finish(xhr.status === 0 ? '인터넷에 연결하지 못했습니다' : '서버 응답 ' + xhr.status);
        }
      };
      xhr.ontimeout = function () { finish('응답이 없습니다'); };
      xhr.onerror = function () { finish('인터넷에 연결하지 못했습니다'); };
      xhr.send();
    } catch (e2) {
      finish('요청을 보내지 못했습니다');
    }
  }

  /* 저장된 값을 바로 돌려주고, 오래됐으면 뒤에서 새로 받습니다. 새 값이 오면 화면을 다시 그립니다.
       key        저장 이름 (cdb.cache.이름)
       id         무엇에 대한 값인지 (학교, 위치, 날짜). 달라지면 저장된 값을 버립니다
       maxAgeSec  이보다 오래되면 새로 받습니다
       fetcher    function (done) 새로 받아 done(오류, 값)을 부릅니다
     돌려주는 것: { value, time, stale, loading, failed }
       stale   저장된 값이 오래됐는데 새로 받기에 실패함 → '마지막으로 받은 때'를 보여 줄 것
       loading 저장된 값이 없고 받는 중
       failed  저장된 값이 없고 받기에 실패함 */
  function use(key, id, maxAgeSec, fetcher) {
    var entry = CDB.store.get('cache.' + key, null);
    var t = now();
    var k = key + '|' + id;
    var old;
    if (entry && entry.id !== id) { entry = null; }
    old = !entry || (t - entry.t) > maxAgeSec * 1000;

    if (old && !inflight[k] && (!lastTry[k] || t - lastTry[k] > RETRY_MS)) {
      inflight[k] = true;
      lastTry[k] = t;
      fetcher(function (err, value) {
        inflight[k] = false;
        if (err) {
          failed[k] = true;
        } else {
          failed[k] = false;
          CDB.store.set('cache.' + key, { id: id, t: now(), v: value });
        }
        if (CDB.board && CDB.board.refreshSoon) { CDB.board.refreshSoon(); }
      });
    }

    return {
      value: entry ? entry.v : null,
      time: entry ? entry.t : null,
      stale: !!(entry && old && failed[k]),
      loading: !entry && !!inflight[k],
      failed: !entry && !inflight[k] && !!failed[k]
    };
  }

  /* 실패 기록을 지워 바로 다시 받게 합니다 (인터넷이 돌아왔을 때, 학교를 바꿨을 때) */
  function retryNow() {
    lastTry = {};
    failed = {};
    if (CDB.board && CDB.board.refreshSoon) { CDB.board.refreshSoon(); }
  }

  function forget(key) {
    CDB.store.remove('cache.' + key);
  }

  if (window.addEventListener) { window.addEventListener('online', retryNow, false); }

  CDB.net = { getJSON: getJSON };
  CDB.data = { use: use, retryNow: retryNow, forget: forget };
})();

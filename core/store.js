/* 저장: 이 기기의 브라우저(localStorage)에만 저장합니다. 서버로 보내지 않습니다.
   키 이름은 모두 'cdb.'로 시작합니다. 낡은 기기를 위해 ES5 문법만 씁니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var PREFIX = 'cdb.';
  var memory = {}; /* 저장소를 못 쓰는 기기(사생활 보호 모드 등)에서 임시로 쓰는 곳 */

  function works() {
    try {
      window.localStorage.setItem(PREFIX + 'check', '1');
      window.localStorage.removeItem(PREFIX + 'check');
      return true;
    } catch (e) { return false; }
  }

  var persistent = works();

  CDB.store = {
    /* 새로 고쳐도 남는 저장소인지 여부. false면 화면에 경고를 띄웁니다 */
    persistent: persistent,

    get: function (name, fallback) {
      var raw;
      try {
        raw = persistent ? window.localStorage.getItem(PREFIX + name) : memory[name];
        if (raw === null || raw === undefined) { return fallback; }
        return JSON.parse(raw);
      } catch (e) { return fallback; }
    },

    set: function (name, value) {
      var raw = JSON.stringify(value);
      try {
        if (persistent) { window.localStorage.setItem(PREFIX + name, raw); }
        else { memory[name] = raw; }
        return true;
      } catch (e) {
        /* 용량이 찼을 때 등. 이번 화면에서는 보이도록 메모리에 둡니다 */
        memory[name] = raw;
        return false;
      }
    },

    remove: function (name) {
      try {
        if (persistent) { window.localStorage.removeItem(PREFIX + name); }
        delete memory[name];
      } catch (e) { /* 지울 것이 없으면 넘어갑니다 */ }
    }
  };
})();

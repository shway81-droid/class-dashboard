/* 익명 사용 통계(2026-12-29) — 짬짬이 교실 모아보기와 같은 스크립트입니다.
   일일 방문 수, 재방문 비율, 머문 시간만 셉니다. 이름, 계정, IP, 쓴 내용, 주소(#뒤 글자 포함)는 보내지 않습니다.
   받는 곳은 통계 전용 Supabase(jjam-analytics)의 events 표이고, 이 열쇠로는 쓰기만 됩니다.
   실제 주소(shway81-droid.github.io/class-dashboard/)에서만 보냅니다. 로컬과 자동 브라우저는 세지 않습니다.
   무엇이 실패해도 조용히 넘어가며 화면에는 영향이 없습니다. */
(function () {
  try {
    if (location.hostname !== 'shway81-droid.github.io' || location.pathname.indexOf('/class-dashboard/') !== 0 || navigator.webdriver) return;
    var ENDPOINT = 'https://whynmjgkdvdwqhztyojm.supabase.co/rest/v1/events';
    var KEY = 'sb_publishable_uqDEP8KLALiIPfjYiiX9Eg_e1mcQD3s';
    var APP = 'class-dashboard';
    var uuid = function () {
      if (crypto.randomUUID) return crypto.randomUUID();
      var b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
      var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
      return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
    };
    var device;
    try {
      device = localStorage.getItem('jjam-device-id');
      if (!device) { device = uuid(); localStorage.setItem('jjam-device-id', device); }
    } catch (e) { device = uuid(); }
    var session = uuid();
    var send = function (event, sec) {
      try {
        fetch(ENDPOINT, {
          method: 'POST',
          keepalive: true,
          headers: { apikey: KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
          body: JSON.stringify({ app: APP, event: event, device_id: device, session_id: session, duration_sec: sec }),
        }).catch(function () {});
      } catch (e) {}
    };
    send('visit', null);
    /* 머문 시간 = 화면이 보이는 동안만 더한 초. 화면이 가려질 때마다 누적값을 보내고,
       집계할 때 방문마다 가장 큰 값을 쓴다(표는 쓰기만 되어 고쳐 쓸 수 없다). */
    var active = 0;
    var since = document.visibilityState === 'visible' ? Date.now() : 0;
    var pause = function () {
      if (!since) return;
      active += Date.now() - since;
      since = 0;
      send('leave', Math.min(43200, Math.round(active / 1000)));
    };
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') pause();
      else if (!since) since = Date.now();
    });
    addEventListener('pagehide', pause);
  } catch (e) {}
})();

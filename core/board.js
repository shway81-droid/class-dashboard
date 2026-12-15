/* 화면: 저장된 구성을 격자에 그리고 쪽을 넘깁니다.
   CSS 격자(grid) 없이 퍼센트 위치로 놓아 낡은 브라우저에서도 같은 모양이 나옵니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  var refreshTimers = [];
  var flipTimer = null;
  var state = { pages: [], current: 0, paused: false };

  /* 요소 만들기 도우미. 글자는 textContent로만 넣어 입력값이 태그로 해석되지 않게 합니다 */
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined && text !== null) { node.appendChild(document.createTextNode(String(text))); }
    return node;
  }
  CDB.el = el;

  function clear(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }
  CDB.clear = clear;

  /* ---------- 구성 읽기와 쓰기 ---------- */
  function defaultLayout() {
    var items = [];
    var i, def;
    for (i = 0; i < CDB.widgetOrder.length; i++) {
      def = CDB.widgets[CDB.widgetOrder[i]];
      items.push({ uid: 'w' + (i + 1), id: def.id, size: def.size });
    }
    return items;
  }

  function getLayout() {
    var saved = CDB.store.get('layout', null);
    var items = [];
    var i;
    /* 한 번도 저장한 적이 없으면 등록된 위젯을 기본 크기로 모두 놓습니다 */
    if (!saved || typeof saved.length !== 'number') { return defaultLayout(); }
    for (i = 0; i < saved.length; i++) {
      /* 지금은 없는 위젯(파일이 빠졌거나 이름이 바뀜)은 건너뜁니다 */
      if (saved[i] && CDB.widgets[saved[i].id]) { items.push(saved[i]); }
    }
    return items;
  }

  function saveLayout(items) {
    CDB.store.set('layout', items);
  }

  function getSettings() {
    var s = CDB.store.get('settings', null) || {};
    if (typeof s.flipSeconds !== 'number') { s.flipSeconds = 20; } /* 0이면 자동 넘김 끔 */
    return s;
  }

  function saveSettings(s) {
    CDB.store.set('settings', s);
  }

  function newUid(items) {
    var max = 0;
    var i, n;
    for (i = 0; i < items.length; i++) {
      n = parseInt(String(items[i].uid).replace(/\D/g, ''), 10);
      if (n > max) { max = n; }
    }
    return 'w' + (max + 1);
  }

  /* ---------- 그리기 ---------- */
  function stopRefresh() {
    while (refreshTimers.length) { window.clearInterval(refreshTimers.pop()); }
  }

  function drawWidget(body, def, item) {
    clear(body);
    try {
      def.render(body, { size: item.size, item: item, store: CDB.store });
    } catch (e) {
      /* 위젯 하나가 고장 나도 나머지 화면은 그대로 보이게 합니다 */
      clear(body);
      body.appendChild(el('p', 'w-error', '표시하지 못했어요'));
      if (window.console && console.error) { console.error('[' + def.id + ']', e); }
    }
  }

  function buildCell(place) {
    var g = CDB.GRID;
    var item = place.item;
    var def = CDB.widgets[item.id];
    var cell = el('div', 'w-cell w-size-' + item.size);
    var card = el('div', 'w-card');
    var body = el('div', 'w-body');

    cell.style.left = (place.col * 100 / g.cols) + '%';
    cell.style.top = (place.row * 100 / g.rows) + '%';
    cell.style.width = (place.w * 100 / g.cols) + '%';
    cell.style.height = (place.h * 100 / g.rows) + '%';

    card.appendChild(el('div', 'w-title', item.title || def.name));
    card.appendChild(body);
    cell.appendChild(card);

    drawWidget(body, def, item);
    if (def.refresh > 0) {
      refreshTimers.push(window.setInterval(function () { drawWidget(body, def, item); }, def.refresh * 1000));
    }
    return cell;
  }

  function render() {
    var board = document.getElementById('board');
    var dots = document.getElementById('dots');
    var pages = CDB.paginate(getLayout());
    var p, i, pageEl, dot;

    stopRefresh();
    clear(board);
    clear(dots);
    state.pages = [];

    if (!pages.length) {
      board.appendChild(el('p', 'board-empty', '놓인 위젯이 없습니다. 아래 톱니를 눌러 위젯을 넣어 주세요.'));
    }

    for (p = 0; p < pages.length; p++) {
      pageEl = el('div', 'page');
      for (i = 0; i < pages[p].length; i++) { pageEl.appendChild(buildCell(pages[p][i])); }
      board.appendChild(pageEl);
      state.pages.push(pageEl);

      dot = el('button', 'dot');
      dot.setAttribute('type', 'button');
      dot.setAttribute('aria-label', (p + 1) + '쪽');
      dot.setAttribute('data-page', p);
      dots.appendChild(dot);
    }

    if (state.current >= pages.length) { state.current = Math.max(0, pages.length - 1); }
    show(state.current);
    restartFlip();
  }

  /* ---------- 쪽 넘김 ---------- */
  function show(index) {
    var dots = document.getElementById('dots').childNodes;
    var i;
    state.current = index;
    for (i = 0; i < state.pages.length; i++) {
      state.pages[i].style.display = i === index ? 'block' : 'none';
      if (dots[i]) { dots[i].className = i === index ? 'dot dot-on' : 'dot'; }
    }
    /* 쪽이 하나뿐이면 점을 숨깁니다 */
    document.getElementById('dots').style.visibility = state.pages.length > 1 ? 'visible' : 'hidden';
  }

  function go(index) {
    var n = state.pages.length;
    if (!n) { return; }
    show(((index % n) + n) % n);
  }

  function next() { go(state.current + 1); }
  function prev() { go(state.current - 1); }

  function restartFlip() {
    var seconds = getSettings().flipSeconds;
    if (flipTimer) { window.clearInterval(flipTimer); flipTimer = null; }
    if (seconds > 0 && state.pages.length > 1 && !state.paused) {
      flipTimer = window.setInterval(next, seconds * 1000);
    }
  }

  /* 구성 화면이나 잠금 화면이 떠 있는 동안에는 자동 넘김을 멈춥니다 */
  function pause(on) {
    state.paused = !!on;
    restartFlip();
  }

  /* 손으로 넘기면 자동 넘김 시간을 처음부터 다시 셉니다 */
  function userGo(fn) {
    return function () { fn(); restartFlip(); };
  }

  function bindPaging() {
    var board = document.getElementById('board');
    var startX = null;
    var startY = null;

    document.getElementById('dots').onclick = function (e) {
      var t = (e || window.event).target;
      var p = t && t.getAttribute ? t.getAttribute('data-page') : null;
      if (p !== null) { go(parseInt(p, 10)); restartFlip(); }
    };
    document.getElementById('btnPrev').onclick = userGo(prev);
    document.getElementById('btnNext').onclick = userGo(next);

    /* 손가락으로 옆으로 밀기 */
    if (board.addEventListener) {
      board.addEventListener('touchstart', function (e) {
        if (e.touches && e.touches.length === 1) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }
      }, false);
      board.addEventListener('touchend', function (e) {
        var t = e.changedTouches && e.changedTouches[0];
        var dx, dy;
        if (startX === null || !t) { return; }
        dx = t.clientX - startX;
        dy = t.clientY - startY;
        startX = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          if (dx < 0) { next(); } else { prev(); }
          restartFlip();
        }
      }, false);
    }

    document.onkeydown = function (e) {
      var key = (e || window.event).keyCode;
      if (state.paused) { return; }
      if (key === 37) { prev(); restartFlip(); }
      if (key === 39) { next(); restartFlip(); }
    };
  }

  /* ---------- 글자 크기: 화면 크기에 맞춰 기준 글자 크기를 정합니다 ---------- */
  function fitFont() {
    var w = window.innerWidth || document.documentElement.clientWidth;
    var h = window.innerHeight || document.documentElement.clientHeight;
    var size = Math.max(11, Math.min(w / 50, h / 30));
    document.documentElement.style.fontSize = size + 'px';
  }

  CDB.board = {
    render: render,
    next: next,
    prev: prev,
    go: go,
    pause: pause,
    restartFlip: restartFlip,
    bindPaging: bindPaging,
    fitFont: fitFont,
    getLayout: getLayout,
    saveLayout: saveLayout,
    getSettings: getSettings,
    saveSettings: saveSettings,
    newUid: newUid,
    current: function () { return state.current; },
    pageCount: function () { return state.pages.length; }
  };
})();

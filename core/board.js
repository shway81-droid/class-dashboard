/* 화면: 저장된 구성을 그립니다.
   - 맨 위 탭: 쪽마다 하나씩, 누르면 그 쪽으로 넘어갑니다.
   - 머리띠: 하늘 배경 위에 늘 떠 있는 자리(왼쪽 시계, 오른쪽 날씨). zone이 'header'인 위젯이 들어갑니다.
   - 격자: 나머지 위젯을 가로 4칸, 세로 2칸에 놓고 쪽으로 나눕니다.
   CSS 격자(grid) 없이 퍼센트 위치로 놓아 낡은 브라우저에서도 같은 모양이 나옵니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  var refreshTimers = [];
  var flipTimer = null;
  var state = { pages: [], tabs: [], current: 0, paused: false };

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
      /* optional인 위젯은 처음 구성에 넣지 않고, 꾸미기에서 넣을 수 있게만 둡니다 */
      if (def.optional) { continue; }
      items.push({ uid: 'w' + (i + 1), id: def.id, size: def.size });
    }
    return items;
  }

  /* 위젯 구성이 크게 바뀌면 숫자를 올립니다. 예전에 저장된 구성은 버리고 처음 구성으로 돌아갑니다 */
  var LAYOUT_VERSION = 5;

  function getLayout() {
    var saved;
    if (CDB.store.get('layoutVersion', 0) !== LAYOUT_VERSION) {
      CDB.store.remove('layout');
      CDB.store.set('layoutVersion', LAYOUT_VERSION);
    }
    saved = CDB.store.get('layout', null);
    var items = [];
    var i;
    /* 한 번도 저장한 적이 없으면 등록된 위젯을 기본 크기로 모두 놓습니다 */
    if (!saved || typeof saved.length !== 'number') { return defaultLayout(); }
    saved = CDB.mergeNoteCards(saved);
    for (i = 0; i < saved.length; i++) {
      /* 지금은 없는 위젯(파일이 빠졌거나 이름이 바뀜)은 건너뜁니다 */
      if (saved[i] && CDB.widgets[saved[i].id]) { items.push(saved[i]); }
    }
    return items;
  }

  function saveLayout(items) {
    CDB.store.set('layout', items);
  }

  /* 머리띠에 놓이는 것과 격자에 놓이는 것을 나눕니다 */
  function splitZones(items) {
    var out = { header: [], grid: [] };
    var i;
    for (i = 0; i < items.length; i++) {
      if (CDB.widgets[items[i].id].zone === 'header') { out.header.push(items[i]); }
      else { out.grid.push(items[i]); }
    }
    return out;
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

  function drawWidget(body, def, item, size) {
    clear(body);
    try {
      def.render(body, { size: size, item: item, store: CDB.store });
    } catch (e) {
      /* 위젯 하나가 고장 나도 나머지 화면은 그대로 보이게 합니다 */
      clear(body);
      body.appendChild(el('p', 'w-error', '표시하지 못했어요'));
      if (window.console && console.error) { console.error('[' + def.id + ']', e); }
    }
  }

  function keepFresh(body, def, item, size) {
    drawWidget(body, def, item, size);
    if (def.refresh > 0) {
      refreshTimers.push(window.setInterval(function () { drawWidget(body, def, item, size); }, def.refresh * 1000));
    }
  }

  function buildCell(place) {
    var g = CDB.GRID;
    var item = place.item;
    var def = CDB.widgets[item.id];
    var cell = el('div', 'w-cell w-size-' + item.size);
    var card = el('div', 'w-card w-c-' + def.color);
    var body = el('div', 'w-body');

    cell.style.left = (place.col * 100 / g.cols) + '%';
    cell.style.top = (place.row * 100 / g.rows) + '%';
    cell.style.width = (place.w * 100 / g.cols) + '%';
    cell.style.height = (place.h * 100 / g.rows) + '%';

    card.appendChild(el('div', 'w-title', item.title || (item.size === 'S' && def.shortName) || def.name));
    card.appendChild(body);
    /* 입력 위젯은 카드를 누르면 편집 잠금을 거쳐 입력 화면이 열립니다 */
    if (def.edit) {
      card.className += ' w-editable';
      card.onclick = function () {
        CDB.lock.ask(function () { def.edit({ item: item }); });
      };
    }
    cell.appendChild(card);
    keepFresh(body, def, item, item.size);
    return cell;
  }

  /* 머리띠: 왼쪽(시계)과 오른쪽(날씨) 자리에 위젯을 그립니다. 크기는 'H'로 알려 줍니다 */
  function renderHeader(items) {
    var left = document.getElementById('headLeft');
    var right = document.getElementById('headRight');
    var i, def, slot;
    clear(left);
    clear(right);
    for (i = 0; i < items.length; i++) {
      def = CDB.widgets[items[i].id];
      slot = el('div', 'h-slot');
      (def.side === 'right' ? right : left).appendChild(slot);
      keepFresh(slot, def, items[i], 'H');
    }
    document.body.className = items.length ? '' : 'no-header';
  }

  /* 탭 이름: 그 쪽에 놓인 위젯 이름 두 개까지 */
  function tabLabel(places) {
    var names = [];
    var i, item;
    for (i = 0; i < places.length && i < 2; i++) {
      item = places[i].item;
      names.push(item.title || CDB.widgets[item.id].name);
    }
    return names.join(' · ') + (places.length > 2 ? ' …' : '');
  }

  function render() {
    var board = document.getElementById('board');
    var tabs = document.getElementById('tabs');
    var zones = splitZones(getLayout());
    var pages = CDB.paginate(zones.grid);
    var p, i, pageEl, tab, def;

    stopRefresh();
    clear(board);
    clear(tabs);
    state.pages = [];
    state.tabs = [];

    renderHeader(zones.header);

    if (!pages.length) {
      board.appendChild(el('p', 'board-empty', '놓인 위젯이 없습니다. 오른쪽 위 꾸미기를 눌러 위젯을 넣어 주세요.'));
    }

    for (p = 0; p < pages.length; p++) {
      pageEl = el('div', 'page');
      for (i = 0; i < pages[p].length; i++) { pageEl.appendChild(buildCell(pages[p][i])); }
      board.appendChild(pageEl);
      state.pages.push(pageEl);

      def = CDB.widgets[pages[p][0].item.id];
      tab = el('button', 'tab');
      tab.setAttribute('type', 'button');
      tab.setAttribute('data-page', p);
      if (def.icon) { tab.appendChild(el('span', 'tab-icon', def.icon)); }
      tab.appendChild(el('span', '', tabLabel(pages[p])));
      tabs.appendChild(tab);
      state.tabs.push(tab);
    }

    if (state.current >= pages.length) { state.current = Math.max(0, pages.length - 1); }
    show(state.current);
    restartFlip();
  }

  /* ---------- 쪽 넘김 ---------- */
  function show(index) {
    var i;
    state.current = index;
    for (i = 0; i < state.pages.length; i++) {
      state.pages[i].style.display = i === index ? 'block' : 'none';
      state.tabs[i].className = i === index ? 'tab tab-on' : 'tab';
    }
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

  function bindPaging() {
    var board = document.getElementById('board');
    var startX = null;
    var startY = null;

    /* 탭 누르기 (탭 안의 글자를 눌러도 되도록 위로 올라가며 찾습니다) */
    document.getElementById('tabs').onclick = function (e) {
      var t = (e || window.event).target;
      while (t && t !== this) {
        if (t.getAttribute && t.getAttribute('data-page') !== null) {
          go(parseInt(t.getAttribute('data-page'), 10));
          restartFlip(); /* 손으로 넘기면 자동 넘김 시간을 처음부터 다시 셉니다 */
          return;
        }
        t = t.parentNode;
      }
    };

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

  /* 새 데이터가 도착했을 때: 여러 번 불려도 잠깐 모았다가 한 번만 다시 그립니다 */
  var soonTimer = null;
  function refreshSoon() {
    if (soonTimer) { return; }
    soonTimer = window.setTimeout(function () { soonTimer = null; render(); }, 300);
  }

  /* 작은 안내 창: 제목, 줄 목록, 닫기 */
  function popup(title, lines, note) {
    var overlay = el('div', 'overlay');
    var box = el('div', 'pop-box');
    var list = el('div', 'pop-list');
    var close = el('button', 'btn btn-main', '닫기');
    var i;
    box.appendChild(el('h2', 'ed-sub', title));
    if (note) { box.appendChild(el('p', 'ed-note', note)); }
    for (i = 0; i < lines.length; i++) { list.appendChild(el('span', 'pop-item', lines[i])); }
    box.appendChild(list);
    close.setAttribute('type', 'button');
    box.appendChild(close);
    overlay.appendChild(box);
    function shut() {
      if (overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
      pause(false);
    }
    close.onclick = shut;
    overlay.onclick = function (e) { if ((e || window.event).target === overlay) { shut(); } };
    pause(true);
    document.body.appendChild(overlay);
  }
  CDB.popup = popup;

  /* ---------- 글자 크기: 화면 크기에 맞춰 기준 글자 크기를 정합니다 ---------- */
  function fitFont() {
    var w = window.innerWidth || document.documentElement.clientWidth;
    var h = window.innerHeight || document.documentElement.clientHeight;
    var size = Math.max(10, Math.min(w / 56, h / 34));
    document.documentElement.style.fontSize = size + 'px';
  }

  CDB.board = {
    render: render,
    buildCell: buildCell, /* 점검 페이지(tests/cards.html)가 같은 카드를 그릴 때 씁니다 */
    refreshSoon: refreshSoon,
    next: next,
    prev: prev,
    go: go,
    pause: pause,
    restartFlip: restartFlip,
    bindPaging: bindPaging,
    fitFont: fitFont,
    getLayout: getLayout,
    saveLayout: saveLayout,
    splitZones: splitZones,
    getSettings: getSettings,
    saveSettings: saveSettings,
    newUid: newUid,
    current: function () { return state.current; },
    pageCount: function () { return state.pages.length; }
  };
})();

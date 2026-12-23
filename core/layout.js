/* 배치 계산: 위젯 목록을 쪽으로 나누고 각 위젯의 자리를 정합니다.
   화면을 건드리지 않는 순수 계산이라 단위 테스트로 확인합니다.

   규칙
     - 한 쪽은 가로 4칸, 세로 2칸입니다.
     - 순서대로 놓되, 빈자리가 있으면 위에서 아래, 왼쪽에서 오른쪽으로 먼저 채웁니다.
     - 자리가 없거나 한 쪽에 6개가 차면 다음 쪽으로 넘깁니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};

  CDB.GRID = { cols: 4, rows: 2, maxPerPage: 6 };

  function emptyPage(cols, rows) {
    var cells = [];
    var i;
    for (i = 0; i < cols * rows; i++) { cells.push(false); }
    return { cells: cells, placed: [] };
  }

  function fits(page, col, row, w, h, cols, rows) {
    var r, c;
    if (col + w > cols || row + h > rows) { return false; }
    for (r = row; r < row + h; r++) {
      for (c = col; c < col + w; c++) {
        if (page.cells[r * cols + c]) { return false; }
      }
    }
    return true;
  }

  function findSpot(page, w, h, cols, rows) {
    var r, c;
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        if (fits(page, c, r, w, h, cols, rows)) { return { col: c, row: r }; }
      }
    }
    return null;
  }

  function put(page, item, spot, w, h, cols) {
    var r, c;
    for (r = spot.row; r < spot.row + h; r++) {
      for (c = spot.col; c < spot.col + w; c++) { page.cells[r * cols + c] = true; }
    }
    page.placed.push({ item: item, col: spot.col, row: spot.row, w: w, h: h });
  }

  /* items: [{ uid, id, size }] → [[{ item, col, row, w, h }, ...], ...] */
  CDB.paginate = function (items, grid) {
    var g = grid || CDB.GRID;
    var pages = [];
    var page = null;
    var i, item, dim, spot;
    for (i = 0; i < items.length; i++) {
      item = items[i];
      dim = CDB.SIZES[item.size] || CDB.SIZES.S;
      spot = page && page.placed.length < g.maxPerPage ? findSpot(page, dim.w, dim.h, g.cols, g.rows) : null;
      if (!spot) {
        page = emptyPage(g.cols, g.rows);
        pages.push(page);
        spot = { col: 0, row: 0 };
      }
      put(page, item, spot, dim.w, dim.h, g.cols);
    }
    for (i = 0; i < pages.length; i++) { pages[i] = pages[i].placed; }
    return pages;
  };

  /* ---------- 꾸러미와 켜고 끄기 (순수 계산) ---------- */
  function nextUid(items) {
    var max = 0;
    var i, n;
    for (i = 0; i < items.length; i++) {
      n = parseInt(String(items[i].uid).replace(/\D/g, ''), 10);
      if (n > max) { max = n; }
    }
    return 'w' + (max + 1);
  }

  /* 고른 꾸러미로 구성을 만듭니다.
     이미 놓인 위젯은 크기, 순서, 제목을 그대로 두고, 고르지 않은 꾸러미의 것은 빼고, 빠진 것은 뒤에 더합니다.
     optional인 위젯은 저절로 더하지 않습니다(이미 놓여 있으면 그대로 둡니다). */
  CDB.layoutForBundles = function (widgets, order, selected, current) {
    var on = {};
    var have = {};
    var out = [];
    var i, def;
    for (i = 0; i < selected.length; i++) { on[selected[i]] = true; }
    for (i = 0; current && i < current.length; i++) {
      def = widgets[current[i].id];
      if (def && on[def.bundle]) { out.push(current[i]); have[current[i].id] = true; }
    }
    for (i = 0; i < order.length; i++) {
      def = widgets[order[i]];
      if (on[def.bundle] && !def.optional && !have[def.id]) {
        out.push({ uid: nextUid(out.concat(current || [])), id: def.id, size: def.size });
      }
    }
    return out;
  };

  /* 예전의 '숙제와 준비물' 카드는 알림장 카드에 합쳤습니다.
     저장된 구성(가져온 파일 포함)에 알림장이 있으면 빼고, 없으면 그 자리를 알림장 카드로 바꿉니다 */
  CDB.mergeNoteCards = function (items) {
    var out = [];
    var has = false;
    var i, k, copy;
    for (i = 0; i < items.length; i++) { if (items[i] && items[i].id === 'notice') { has = true; } }
    for (i = 0; i < items.length; i++) {
      if (!items[i] || items[i].id !== 'homework') { out.push(items[i]); continue; }
      if (has) { continue; }
      copy = {};
      for (k in items[i]) { if (items[i].hasOwnProperty(k)) { copy[k] = items[i][k]; } }
      copy.id = 'notice';
      has = true;
      out.push(copy);
    }
    return out;
  };

  /* 위젯 하나를 켜거나 끕니다. 켜져 있으면 그 위젯을 모두 빼고, 꺼져 있으면 맨 뒤에 하나 더합니다 */
  CDB.toggleWidget = function (widgets, id, current) {
    var out = [];
    var found = false;
    var i;
    for (i = 0; i < current.length; i++) {
      if (current[i].id === id) { found = true; } else { out.push(current[i]); }
    }
    if (!found) { out.push({ uid: nextUid(current), id: id, size: widgets[id].size }); }
    return out;
  };
})();

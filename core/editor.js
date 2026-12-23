/* 구성 화면: 놓인 위젯의 크기와 순서를 바꾸고, 빼고, 새로 넣습니다.
   바꿀 때마다 바로 저장하고 뒤의 화면을 다시 그립니다.
   끌어서 옮기기는 낡은 기기에서 불안정해 위아래 버튼만 씁니다.
   (처음 설정과 꾸러미 고르기는 5단계에서 이 화면에 더합니다) */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;
  var overlay = null;
  var showAll = false; /* 준비 중인 것까지 전체 목록을 펼쳤는지 */

  function button(text, cls, action, arg) {
    var b = el('button', cls || 'btn', text);
    b.setAttribute('type', 'button');
    b.setAttribute('data-action', action);
    if (arg !== undefined) { b.setAttribute('data-arg', arg); }
    return b;
  }

  function apply(items) {
    CDB.board.saveLayout(items);
    CDB.board.render();
    draw();
  }

  function act(action, arg) {
    var items = CDB.board.getLayout();
    var i = parseInt(arg, 10);
    var parts, moved, settings;

    if (action === 'close') { return close(); }
    if (action === 'up' && i > 0) {
      moved = items[i]; items[i] = items[i - 1]; items[i - 1] = moved;
      return apply(items);
    }
    if (action === 'down' && i < items.length - 1) {
      moved = items[i]; items[i] = items[i + 1]; items[i + 1] = moved;
      return apply(items);
    }
    if (action === 'remove') {
      items.splice(i, 1);
      return apply(items);
    }
    if (action === 'size') {
      parts = String(arg).split(':'); /* "순번:크기" */
      items[parseInt(parts[0], 10)].size = parts[1];
      return apply(items);
    }
    if (action === 'add') {
      items.push({ uid: CDB.board.newUid(items), id: arg, size: CDB.widgets[arg].size });
      return apply(items);
    }
    if (action === 'flip') {
      settings = CDB.board.getSettings();
      settings.flipSeconds = parseInt(arg, 10);
      CDB.board.saveSettings(settings);
      CDB.board.restartFlip();
      return draw();
    }
    if (action === 'pin') {
      /* 잠금 화면이 닫히면서 자동 넘김을 다시 켜므로, 구성 화면이 떠 있는 동안은 다시 멈춥니다 */
      return CDB.lock.change(function () { CDB.board.pause(true); draw('편집 잠금 숫자를 바꿨습니다.'); });
    }
    if (action === 'nightStart' || action === 'nightEnd') {
      settings = CDB.board.getSettings();
      settings[action] = arg === 'off' ? '' : arg;
      CDB.board.saveSettings(settings);
      return draw();
    }
    if (action === 'awake') {
      settings = CDB.board.getSettings();
      settings.keepAwake = arg;
      CDB.board.saveSettings(settings);
      CDB.awake.check(true);
      return draw();
    }
    if (action === 'nightPreview') { close(); return CDB.night.preview(); }
    if (action === 'toggle') {
      return apply(CDB.toggleWidget(CDB.widgets, arg, items));
    }
    if (action === 'showAll') { showAll = !showAll; return draw(); }
    if (action === 'backup') { return CDB.backup.open(); }
    if (action === 'guide') { window.location.href = 'guide.html'; return; }
    if (action === 'setup') { return CDB.setup.open(); }
    if (action === 'edit') {
      return CDB.widgets[items[i].id].edit({ item: items[i] });
    }
    if (action === 'roster') { return CDB.roster.edit(); }
    if (action === 'school') {
      return CDB.schoolPicker.open(function (school, err) {
        CDB.board.render();
        draw(school.name + (err ? '을(를) 골랐습니다. 위치는 찾지 못했습니다.' : '을(를) 골랐습니다.'));
      });
    }
    if (action === 'relocate') {
      draw('학교 위치를 찾는 중입니다…');
      return CDB.schoolPicker.relocate(function (err) {
        CDB.board.render();
        draw(err ? '위치를 찾지 못했습니다. 잠시 뒤에 다시 해 주세요.' : '학교 위치를 찾았습니다.');
      });
    }
    if (action === 'signal') {
      settings = CDB.board.getSettings();
      settings.signalOverride = arg === 'auto' ? null : { date: CDB.rules.ymd(new Date()), level: arg };
      CDB.board.saveSettings(settings);
      CDB.board.render();
      return draw();
    }
    if (action === 'reset') {
      CDB.store.remove('layout');
      CDB.board.render();
      return draw('처음 구성으로 되돌렸습니다.');
    }
  }

  function drawPlaced(panel, items) {
    var pages = CDB.paginate(CDB.board.splitZones(items).grid);
    var pageOf = {};
    var list = el('div', 'ed-list');
    var p, i, k, item, def, row, sizes, moves, b;

    for (p = 0; p < pages.length; p++) {
      for (i = 0; i < pages[p].length; i++) { pageOf[pages[p][i].item.uid] = p + 1; }
    }

    if (!items.length) { list.appendChild(el('p', 'ed-note', '놓인 위젯이 없습니다. 아래에서 넣어 주세요.')); }

    for (i = 0; i < items.length; i++) {
      item = items[i];
      def = CDB.widgets[item.id];
      row = el('div', 'ed-row');
      /* 머리띠에 놓이는 위젯(시계, 날씨)은 쪽과 크기가 없습니다 */
      row.appendChild(el('span', 'ed-page', pageOf[item.uid] ? pageOf[item.uid] + '쪽' : '맨 위'));
      row.appendChild(el('span', 'ed-name', item.title || def.name));

      if (def.edit) {
        sizes = el('span', 'ed-group');
        sizes.appendChild(button('내용 넣기', 'btn btn-main', 'edit', i));
        row.appendChild(sizes);
      }

      sizes = el('span', 'ed-group');
      for (k = 0; def.zone !== 'header' && k < CDB.SIZE_ORDER.length; k++) {
        b = button(CDB.SIZES[CDB.SIZE_ORDER[k]].name, item.size === CDB.SIZE_ORDER[k] ? 'btn btn-on' : 'btn', 'size', i + ':' + CDB.SIZE_ORDER[k]);
        sizes.appendChild(b);
      }
      row.appendChild(sizes);

      moves = el('span', 'ed-group');
      b = button('▲', 'btn', 'up', i);
      b.setAttribute('aria-label', '위로');
      if (i === 0) { b.disabled = true; }
      moves.appendChild(b);
      b = button('▼', 'btn', 'down', i);
      b.setAttribute('aria-label', '아래로');
      if (i === items.length - 1) { b.disabled = true; }
      moves.appendChild(b);
      moves.appendChild(button('빼기', 'btn btn-warn', 'remove', i));
      row.appendChild(moves);

      list.appendChild(row);
    }
    panel.appendChild(list);
  }

  function drawSchool(panel) {
    var s = CDB.sources.getSchool();
    var row = el('div', 'ed-row');
    var group = el('span', 'ed-group');
    row.appendChild(el('span', 'ed-name', s ? s.name : '학교를 아직 고르지 않았습니다'));
    group.appendChild(button(s ? '학교 바꾸기' : '학교 고르기', s ? 'btn' : 'btn btn-main', 'school'));
    if (s && typeof s.lat !== 'number') { group.appendChild(button('위치 다시 찾기', 'btn btn-main', 'relocate')); }
    row.appendChild(group);
    panel.appendChild(row);
    if (s) {
      panel.appendChild(el('p', 'ed-note', s.address + (s.place ? ' · 날씨 위치: ' + s.place + ' (위치 데이터 © OpenStreetMap)' : ' · 날씨 위치를 아직 찾지 못했습니다')));
    } else {
      panel.appendChild(el('p', 'ed-note', '학교를 고르면 급식, 날씨, 미세먼지가 자동으로 채워집니다.'));
    }
  }

  function drawRoster(panel) {
    var roster = CDB.roster.get();
    var n = roster.students.length;
    var row = el('div', 'ed-row');
    var group = el('span', 'ed-group');
    row.appendChild(el('span', 'ed-name', n ? '우리 반 ' + n + '명' : '명단을 아직 넣지 않았습니다'));
    group.appendChild(button(n ? '명단 고치기' : '명단 넣기', 'btn', 'roster'));
    row.appendChild(group);
    panel.appendChild(row);
    panel.appendChild(el('p', 'ed-note', '당번과 생일에 씁니다. 이 태블릿에만 저장되고' + (n && roster.showNumbers ? ', 화면에는 번호로 보입니다.' : ' 어디로도 보내지 않습니다.')));
  }

  /* 위젯 켜고 끄기: 꾸러미별로 묶어 보여 줍니다. 켜진 것은 진하게 */
  function drawCatalog(panel) {
    var placed = {};
    var items = CDB.board.getLayout();
    var box = el('div', 'ed-catalog');
    var i, k, def, b, line, g, group, id, chip, built;
    for (i = 0; i < items.length; i++) { placed[items[i].id] = true; }

    for (i = 0; i < CDB.BUNDLES.length; i++) {
      line = el('div', 'ed-bundle');
      line.appendChild(el('span', 'ed-bundle-name', CDB.BUNDLES[i].name));
      for (k = 0; k < CDB.widgetOrder.length; k++) {
        def = CDB.widgets[CDB.widgetOrder[k]];
        if (def.bundle !== CDB.BUNDLES[i].id) { continue; }
        b = button((def.icon ? def.icon + ' ' : '') + def.name, placed[def.id] ? 'btn btn-on' : 'btn', 'toggle', def.id);
        line.appendChild(b);
        /* 당번은 제목을 바꿔 여러 개 놓을 수 있습니다 */
        if (def.id === 'duty' && placed.duty) { line.appendChild(button('+ 당번 하나 더', 'btn', 'add', 'duty')); }
      }
      box.appendChild(line);
    }
    panel.appendChild(box);

    panel.appendChild(button(showAll ? '전체 목록 접기' : '전체 목록 보기 (103개, 준비 중 포함)', 'btn ed-more', 'showAll'));
    if (!showAll) { return; }

    /* 조사한 게시 항목 전체. 아직 만들지 않은 것은 흐리게 */
    panel.appendChild(el('p', 'ed-note', '교실에 게시할 수 있는 항목 103개입니다. 진한 것은 지금 쓸 수 있고, 흐린 것은 준비 중입니다. 필요한 것이 있으면 알려 주세요.'));
    box = el('div', 'ed-catalog');
    for (g = 0; g < CDB.CATALOG.length; g++) {
      group = CDB.CATALOG[g];
      line = el('div', 'ed-bundle');
      line.appendChild(el('span', 'ed-bundle-name', group.title));
      for (k = 0; k < group.items.length; k++) {
        id = CDB.BUILT[group.items[k][0]];
        built = id && CDB.widgets[id];
        chip = el('span', built ? 'ed-chip' : 'ed-chip ed-chip-soon', group.items[k][1] + (built ? '' : ' · 준비 중'));
        line.appendChild(chip);
      }
      box.appendChild(line);
    }
    panel.appendChild(box);
  }

  function drawSettings(panel) {
    var choices = [[0, '끔'], [10, '10초'], [20, '20초'], [30, '30초'], [60, '1분']];
    var lights = [['auto', '자동'], ['go', '초록'], ['care', '노랑'], ['stop', '빨강']];
    var starts = ['', '15:00', '15:30', '16:00', '16:30', '17:00', '18:00'];
    var ends = ['06:30', '07:00', '07:30', '08:00', '08:30'];
    var awakes = [['day', '하교 전까지'], ['always', '밤에도'], ['off', '끔']];
    var night = CDB.night.times();
    var settings = CDB.board.getSettings();
    var now = settings.flipSeconds;
    var over = settings.signalOverride;
    var light = over && over.date === CDB.rules.ymd(new Date()) ? over.level : 'auto';
    var row = el('div', 'ed-row');
    var group = el('span', 'ed-group');
    var i;

    row.appendChild(el('span', 'ed-name', '바깥놀이 (오늘만)'));
    for (i = 0; i < lights.length; i++) {
      group.appendChild(button(lights[i][1], light === lights[i][0] ? 'btn btn-on' : 'btn', 'signal', lights[i][0]));
    }
    row.appendChild(group);
    panel.appendChild(row);

    row = el('div', 'ed-row');
    group = el('span', 'ed-group');
    row.appendChild(el('span', 'ed-name', '쪽 자동 넘김'));
    for (i = 0; i < choices.length; i++) {
      group.appendChild(button(choices[i][1], now === choices[i][0] ? 'btn btn-on' : 'btn', 'flip', choices[i][0]));
    }
    row.appendChild(group);
    panel.appendChild(row);

    row = el('div', 'ed-row');
    group = el('span', 'ed-group');
    row.appendChild(el('span', 'ed-name', '화면 켜 두기'));
    for (i = 0; i < awakes.length; i++) {
      group.appendChild(button(awakes[i][1], CDB.awake.mode() === awakes[i][0] ? 'btn btn-on' : 'btn', 'awake', awakes[i][0]));
    }
    row.appendChild(group);
    panel.appendChild(row);
    panel.appendChild(el('p', 'ed-note', CDB.awake.status()));

    row = el('div', 'ed-row');
    group = el('span', 'ed-group');
    row.appendChild(el('span', 'ed-name', '하교 뒤 어둡게'));
    for (i = 0; i < starts.length; i++) {
      group.appendChild(button(starts[i] || '끔', night.start === starts[i] ? 'btn btn-on' : 'btn', 'nightStart', starts[i] || 'off'));
    }
    group.appendChild(button('미리 보기', 'btn', 'nightPreview'));
    row.appendChild(group);
    panel.appendChild(row);

    if (night.start) {
      row = el('div', 'ed-row');
      group = el('span', 'ed-group');
      row.appendChild(el('span', 'ed-name', '아침에 밝게'));
      for (i = 0; i < ends.length; i++) {
        group.appendChild(button(ends[i], night.end === ends[i] ? 'btn btn-on' : 'btn', 'nightEnd', ends[i]));
      }
      row.appendChild(group);
      panel.appendChild(row);
      panel.appendChild(el('p', 'ed-note', '그 사이에는 검은 바탕에 시계만 보입니다. 화면을 누르면 다시 보이고, 1분 동안 만지지 않으면 다시 어두워집니다.'));
    }

    row = el('div', 'ed-row');
    row.appendChild(el('span', 'ed-name', '그 밖에'));
    group = el('span', 'ed-group');
    group.appendChild(button('사용 안내', 'btn', 'guide'));
    group.appendChild(button('처음 설정 다시 하기', 'btn', 'setup'));
    group.appendChild(button('설정 내보내기와 가져오기', 'btn', 'backup'));
    group.appendChild(button('편집 잠금 숫자 바꾸기', 'btn', 'pin'));
    group.appendChild(button('처음 구성으로', 'btn btn-warn', 'reset'));
    row.appendChild(group);
    panel.appendChild(row);
  }

  function draw(message) {
    var panel, head, scrollTop;
    if (!overlay) { return; }
    panel = overlay.firstChild;
    scrollTop = panel.scrollTop;
    CDB.clear(panel);

    head = el('div', 'ed-head');
    head.appendChild(el('h1', 'ed-title', '화면 꾸미기'));
    head.appendChild(button('닫기', 'btn btn-main', 'close'));
    panel.appendChild(head);

    if (!CDB.store.persistent) {
      panel.appendChild(el('p', 'ed-note ed-note-warn', '이 브라우저는 저장이 막혀 있어, 새로 고치면 구성이 사라집니다.'));
    }
    if (message) { panel.appendChild(el('p', 'ed-note ed-note-ok', message)); }

    panel.appendChild(el('h2', 'ed-sub', '우리 학교'));
    drawSchool(panel);

    panel.appendChild(el('h2', 'ed-sub', '우리 반 명단'));
    drawRoster(panel);

    panel.appendChild(el('h2', 'ed-sub', '놓인 위젯'));
    panel.appendChild(el('p', 'ed-note', '「내용 넣기」로 시간표, 알림장 같은 내용을 넣습니다. 대시보드에서 카드를 눌러도 같은 화면이 열립니다. 시계와 날씨는 맨 위 하늘에 늘 떠 있습니다. 나머지는 한 쪽에 가로 4칸, 세로 2칸으로 놓입니다. 작게 1칸, 보통 2칸, 크게 4칸이고, 한 쪽에 6개까지입니다.'));
    drawPlaced(panel, CDB.board.getLayout());

    panel.appendChild(el('h2', 'ed-sub', '위젯 켜고 끄기'));
    panel.appendChild(el('p', 'ed-note', '누르면 켜지고, 다시 누르면 꺼집니다. 켠 위젯은 맨 뒤에 놓이니 위의 ▲▼로 자리를 옮깁니다.'));
    drawCatalog(panel);

    panel.appendChild(el('h2', 'ed-sub', '설정'));
    drawSettings(panel);

    panel.scrollTop = scrollTop;
  }

  function close() {
    if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
    overlay = null;
    CDB.board.pause(false);
  }

  function open() {
    var panel;
    if (overlay) { return; }
    CDB.board.pause(true);
    overlay = el('div', 'overlay overlay-editor');
    panel = el('div', 'ed-panel');
    overlay.appendChild(panel);
    panel.onclick = function (e) {
      var t = (e || window.event).target;
      while (t && t !== panel) {
        if (t.getAttribute && t.getAttribute('data-action')) {
          if (!t.disabled) { act(t.getAttribute('data-action'), t.getAttribute('data-arg')); }
          return;
        }
        t = t.parentNode;
      }
    };
    document.body.appendChild(overlay);
    draw();
  }

  CDB.editor = { open: open, close: close, redraw: function (message) { draw(message); }, isOpen: function () { return !!overlay; } };
})();

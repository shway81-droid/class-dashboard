/* 처음 설정: 새 기기에서 5분 안에 끝내도록 여섯 걸음으로 안내합니다.
   학교 → 꾸러미 → 시간표 → 명단과 당번 → 편집 잠금 → 태블릿 세워 두기.
   걸음마다 이미 있는 입력 화면(학교 고르기, 시간표, 명단, 당번)을 그대로 부릅니다.
   어느 걸음이든 건너뛸 수 있고, 꾸미기 화면에서 다시 열 수 있습니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;
  var overlay = null;
  var step = 0;
  var bundleChecks = null;

  function isOpen() { return !!overlay; }

  function placedIds() {
    var items = CDB.board.getLayout();
    var map = {};
    var i;
    for (i = 0; i < items.length; i++) { map[items[i].id] = items[i]; }
    return map;
  }

  /* 꾸러미에 든 위젯 이름들 (꾸미기에서만 넣는 것은 뺍니다) */
  function bundleNames(id) {
    var names = [];
    var i, def;
    for (i = 0; i < CDB.widgetOrder.length; i++) {
      def = CDB.widgets[CDB.widgetOrder[i]];
      if (def.bundle === id && !def.optional) { names.push(def.name); }
    }
    return names.join(', ');
  }

  function status(parent, done, text) {
    parent.appendChild(el('p', 'su-status ' + (done ? 'su-done' : 'su-todo'), (done ? '✔ ' : '· ') + text));
  }

  function action(parent, text, main, run) {
    var b = CDB.form.button(text, main ? 'btn btn-main su-action' : 'btn su-action', run);
    parent.appendChild(b);
    return b;
  }

  /* ---------- 걸음 ---------- */
  var STEPS = [
    {
      title: '우리 학교 고르기',
      note: '학교를 고르면 급식, 날씨, 미세먼지가 저절로 채워집니다.',
      draw: function (body) {
        var s = CDB.sources.getSchool();
        status(body, !!s, s ? s.name + ' (' + s.address + ')' : '아직 고르지 않았습니다');
        action(body, s ? '학교 바꾸기' : '학교 찾기', !s, function () {
          CDB.schoolPicker.open(function () { CDB.board.render(); draw(); });
        });
      }
    },
    {
      title: '꾸러미 고르기',
      note: '쓸 꾸러미를 고르면 그 안의 위젯이 한꺼번에 켜집니다. 위젯 하나하나는 나중에 꾸미기에서 켜고 끌 수 있습니다.',
      draw: function (body) {
        var placed = placedIds();
        var i, b, on, k, def, line;
        bundleChecks = [];
        for (i = 0; i < CDB.BUNDLES.length; i++) {
          b = CDB.BUNDLES[i];
          on = false;
          for (k = 0; k < CDB.widgetOrder.length; k++) {
            def = CDB.widgets[CDB.widgetOrder[k]];
            if (def.bundle === b.id && placed[def.id]) { on = true; }
          }
          line = CDB.form.check(on, b.name);
          line.className += ' su-bundle';
          line.bundleId = b.id;
          line.appendChild(el('span', 'su-bundle-note', bundleNames(b.id) + ' · ' + b.note));
          body.appendChild(line);
          bundleChecks.push(line);
        }
      },
      leave: function () {
        var selected = [];
        var i;
        if (!bundleChecks) { return; }
        for (i = 0; i < bundleChecks.length; i++) { if (bundleChecks[i].box.checked) { selected.push(bundleChecks[i].bundleId); } }
        CDB.board.saveLayout(CDB.layoutForBundles(CDB.widgets, CDB.widgetOrder, selected, CDB.board.getLayout()));
        CDB.board.render();
        bundleChecks = null;
      }
    },
    {
      title: '시간표 넣기',
      note: '학년과 반을 넣고 자동을 켜면 나이스 시간표를 저절로 받아 옵니다. 직접 표에 넣어도 됩니다. 교시가 시작하고 끝나는 시각은 학교 일과에 맞게 고쳐 주세요.',
      needs: 'timetable',
      draw: function (body) {
        var tt = CDB.store.get('timetable', null);
        status(body, !!tt, tt ? '시간표를 넣었습니다' : '아직 넣지 않았습니다');
        action(body, tt ? '시간표 고치기' : '시간표 넣기', !tt, function () { CDB.widgets.timetable.edit({}); });
      }
    },
    {
      title: '명단과 당번',
      note: '명단은 당번과 생일에 씁니다. 이름 없이 학생 수만 넣어도 번호로 돌아갑니다. 명단은 이 태블릿에만 저장됩니다.',
      needs: 'duty',
      draw: function (body) {
        var n = CDB.roster.get().students.length;
        var duty = placedIds().duty;
        var cfg = duty ? CDB.store.get('duty.' + duty.uid, null) : null;
        status(body, n > 0, n ? '명단 ' + n + '명' : '명단을 아직 넣지 않았습니다');
        action(body, n ? '명단 고치기' : '명단 넣기', !n, function () { CDB.roster.edit(); });
        if (duty) {
          status(body, !!cfg, cfg ? '당번: ' + cfg.per + '명씩, ' + (cfg.cycle === 'week' ? '매주' : '매일') : '당번 주기를 아직 정하지 않았습니다 (그대로 두면 2명씩 매일)');
          action(body, '당번 정하기', !!n && !cfg, function () { CDB.widgets.duty.edit({ item: duty }); });
        }
      }
    },
    {
      title: '편집 잠금 숫자',
      note: '학생이 실수로 화면을 바꾸지 않도록 숫자 4자리로 막습니다. 꾸미기와 입력 화면을 열 때 묻습니다. 보안 장치는 아닙니다.',
      draw: function (body) {
        var has = CDB.lock.hasPin();
        status(body, has, has ? '잠금 숫자를 정했습니다' : '아직 정하지 않았습니다');
        action(body, has ? '숫자 바꾸기' : '숫자 정하기', !has, function () {
          CDB.lock.change(function () { CDB.board.pause(true); draw(); });
        });
      }
    },
    {
      title: '태블릿 세워 두기',
      note: '마지막으로 태블릿에서 직접 해 두면 좋은 것입니다. 기기마다 메뉴 이름이 조금씩 다릅니다.',
      draw: function (body) {
        var tips = [
          ['홈 화면에 추가', '크롬은 오른쪽 위 ⋮ 메뉴, 사파리는 공유 버튼에서 "홈 화면에 추가"를 누릅니다. 다음부터는 아이콘만 눌러 엽니다. 아이패드에서 아이콘으로 열었을 때 설정이 비어 있으면, 그 화면에서 설정을 해 주세요.'],
          ['화면이 꺼지지 않게', '대시보드가 열려 있는 동안에는 화면이 저절로 꺼지지 않습니다. 그래도 꺼지면 꾸미기의 "화면 켜 두기"에 나오는 안내를 보고, 태블릿 설정의 디스플레이에서 자동 꺼짐 시간을 가장 길게 둡니다.'],
          ['충전기에 꽂고 가로로', '하루 종일 켜 두므로 충전기에 꽂아 가로로 세워 둡니다.'],
          ['하교할 때', '오후 4시 30분부터 검은 바탕에 시계만 남고, 조금 뒤 태블릿 화면이 저절로 꺼집니다. 아침에 전원 버튼을 한 번 누르면 됩니다. 시각과 밤에도 켜 둘지는 꾸미기에서 바꿉니다.']
        ];
        var i, p;
        for (i = 0; i < tips.length; i++) {
          p = el('p', 'su-tip');
          p.appendChild(el('b', '', tips[i][0]));
          p.appendChild(document.createTextNode(tips[i][1]));
          body.appendChild(p);
        }
      }
    }
  ];

  /* 꾸러미를 끄면 필요 없는 걸음은 건너뜁니다 */
  function usable(i) {
    return !STEPS[i].needs || !!placedIds()[STEPS[i].needs];
  }

  function move(dir) {
    var next = step + dir;
    if (STEPS[step].leave) { STEPS[step].leave(); }
    while (next >= 0 && next < STEPS.length && !usable(next)) { next += dir; }
    if (next < 0) { return draw(); }
    if (next >= STEPS.length) { return finish(); }
    step = next;
    draw();
  }

  function finish() {
    CDB.store.set('setupDone', true);
    close();
    CDB.board.render();
    if (CDB.editor.isOpen()) { CDB.editor.redraw(); }
  }

  function close() {
    if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
    overlay = null;
    bundleChecks = null;
    if (!CDB.editor.isOpen()) { CDB.board.pause(false); }
  }

  function draw() {
    var panel, head, body, foot, s, b;
    if (!overlay) { return; }
    CDB.board.pause(true);
    panel = overlay.firstChild;
    CDB.clear(panel);
    s = STEPS[step];

    head = el('div', 'ed-head');
    head.appendChild(el('h1', 'ed-title', '처음 설정 ' + (step + 1) + ' / ' + STEPS.length));
    b = CDB.form.button('나중에 하기', 'btn', finish);
    head.appendChild(b);
    panel.appendChild(head);

    panel.appendChild(el('h2', 'su-title', s.title));
    panel.appendChild(el('p', 'ed-note su-note', s.note));
    body = el('div', 'su-body');
    panel.appendChild(body);
    s.draw(body);

    foot = el('div', 'su-foot');
    if (step > 0) { foot.appendChild(CDB.form.button('이전', 'btn', function () { move(-1); })); }
    foot.appendChild(CDB.form.button(step === STEPS.length - 1 ? '끝내기' : '다음', 'btn btn-main', function () { move(1); }));
    panel.appendChild(foot);
    panel.scrollTop = 0;
  }

  function open() {
    var panel;
    if (overlay) { return; }
    step = 0;
    overlay = el('div', 'overlay overlay-editor overlay-setup');
    panel = el('div', 'ed-panel su-panel');
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    draw();
  }

  /* 한 번도 설정하지 않은 기기에서만 저절로 엽니다. 이미 학교를 고른 기기는 설정을 마친 것으로 봅니다 */
  function openIfFirstRun() {
    if (CDB.store.get('setupDone', false)) { return; }
    if (CDB.sources.getSchool()) { CDB.store.set('setupDone', true); return; }
    open();
  }

  CDB.setup = { open: open, close: close, redraw: draw, isOpen: isOpen, openIfFirstRun: openIfFirstRun };
})();

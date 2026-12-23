/* 입력 화면: 입력 위젯(시간표, 알림장, 당번 등)이 내용을 받는 화면의 틀입니다.
   위젯은 build에서 입력 칸을 놓고, save에서 값을 읽어 저장합니다.
   저장하면 화면을 닫고 대시보드를 다시 그립니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;
  var overlay = null;

  function close() {
    if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
    overlay = null;
    /* 꾸미기 화면 위에서 열렸으면 쪽 넘김은 계속 멈춰 둡니다 */
    if (!(CDB.editor && CDB.editor.isOpen()) && !(CDB.setup && CDB.setup.isOpen())) { CDB.board.pause(false); }
  }

  function afterSave() {
    CDB.board.render();
    if (CDB.editor && CDB.editor.isOpen()) { CDB.editor.redraw(); }
    if (CDB.setup && CDB.setup.isOpen()) { CDB.setup.redraw(); }
  }

  /* opts: { title, note, build(body), save() → 잘못된 점이 있으면 그 안내 글, noSave: 저장 버튼 없는 화면 } */
  function open(opts) {
    var panel, head, body, warn, b;
    if (overlay) { close(); }
    CDB.board.pause(true);

    overlay = el('div', 'overlay overlay-editor overlay-form');
    panel = el('div', 'ed-panel');
    head = el('div', 'ed-head');
    head.appendChild(el('h1', 'ed-title', opts.title));

    b = el('button', 'btn', '닫기');
    b.setAttribute('type', 'button');
    b.onclick = close;
    head.appendChild(b);

    b = el('button', 'btn btn-main', '저장');
    b.setAttribute('type', 'button');
    b.onclick = function () {
      var problem = opts.save();
      if (problem) {
        warn.style.display = '';
        CDB.clear(warn);
        warn.appendChild(document.createTextNode(problem));
        panel.scrollTop = 0;
        return;
      }
      close();
      afterSave();
    };
    if (!opts.noSave) { head.appendChild(b); }
    panel.appendChild(head);

    warn = el('p', 'ed-note ed-note-warn');
    warn.style.display = 'none';
    panel.appendChild(warn);
    if (opts.note) { panel.appendChild(el('p', 'ed-note', opts.note)); }

    body = el('div', 'fm-body');
    panel.appendChild(body);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    opts.build(body);
  }

  /* ---------- 입력 칸 ---------- */
  function input(value, placeholder, cls) {
    var i = el('input', 'fm-input' + (cls ? ' ' + cls : ''));
    i.setAttribute('type', 'text');
    i.setAttribute('autocomplete', 'off');
    if (placeholder) { i.setAttribute('placeholder', placeholder); }
    i.value = value === undefined || value === null ? '' : value;
    return i;
  }

  function area(value, placeholder, rows) {
    var t = el('textarea', 'fm-area');
    t.setAttribute('rows', rows || 4);
    if (placeholder) { t.setAttribute('placeholder', placeholder); }
    t.value = value || '';
    return t;
  }

  /* options: [[값, 보이는 글], ...] */
  function select(options, value) {
    var s = el('select', 'fm-select');
    var i, o;
    for (i = 0; i < options.length; i++) {
      o = el('option', '', options[i][1]);
      o.value = options[i][0];
      if (String(options[i][0]) === String(value)) { o.selected = true; }
      s.appendChild(o);
    }
    return s;
  }

  function check(checked, text) {
    var label = el('label', 'fm-check');
    var c = el('input', '');
    c.setAttribute('type', 'checkbox');
    c.checked = !!checked;
    label.appendChild(c);
    label.appendChild(document.createTextNode(' ' + text));
    label.box = c;
    return label;
  }

  /* 이름표와 입력 칸 한 줄 */
  function row(parent, label, node, hint) {
    var r = el('div', 'fm-row');
    r.appendChild(el('span', 'fm-label', label));
    r.appendChild(node);
    if (hint) { r.appendChild(el('span', 'fm-hint', hint)); }
    parent.appendChild(r);
    return r;
  }

  function heading(parent, text, note) {
    parent.appendChild(el('h2', 'ed-sub', text));
    if (note) { parent.appendChild(el('p', 'ed-note', note)); }
  }

  function button(text, cls, run) {
    var b = el('button', cls || 'btn', text);
    b.setAttribute('type', 'button');
    b.onclick = run;
    return b;
  }

  function trim(s) { return String(s === undefined || s === null ? '' : s).replace(/^\s+|\s+$/g, ''); }

  CDB.form = {
    open: open,
    close: close,
    input: input,
    area: area,
    select: select,
    check: check,
    row: row,
    heading: heading,
    button: button,
    trim: trim
  };
})();

/* 편집 잠금: 숫자 4자리로 구성 화면을 막습니다.
   학생이 실수로 바꾸는 일을 막는 용도이며 보안 장치는 아닙니다. 숫자는 이 기기에만 저장합니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;

  var overlay = null;
  var typed = '';
  var first = '';   /* 새 숫자를 정할 때 처음 넣은 값 */
  var mode = '';    /* 'check' 확인, 'set' 새로 정하기, 'confirm' 한 번 더 */
  var onDone = null;

  function hasPin() {
    return /^\d{4}$/.test(String(CDB.store.get('pin', '')));
  }

  function close() {
    if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
    overlay = null;
    CDB.board.pause(false);
  }

  function setMessage(text, isError) {
    var m = document.getElementById('lockMsg');
    CDB.clear(m);
    m.appendChild(document.createTextNode(text));
    m.className = isError ? 'lock-msg lock-msg-error' : 'lock-msg';
  }

  function drawDots() {
    var box = document.getElementById('lockDots');
    var i;
    CDB.clear(box);
    for (i = 0; i < 4; i++) { box.appendChild(el('span', i < typed.length ? 'lock-dot lock-dot-on' : 'lock-dot')); }
  }

  function prompt() {
    if (mode === 'check') { setMessage('편집 잠금 숫자 4자리를 눌러 주세요'); }
    if (mode === 'set') { setMessage('새 잠금 숫자 4자리를 정해 주세요'); }
    if (mode === 'confirm') { setMessage('같은 숫자를 한 번 더 눌러 주세요'); }
  }

  function complete() {
    var cb = onDone;
    if (mode === 'check') {
      if (typed === String(CDB.store.get('pin', ''))) { close(); if (cb) { cb(); } return; }
      typed = '';
      drawDots();
      setMessage('숫자가 맞지 않습니다. 다시 눌러 주세요', true);
      return;
    }
    if (mode === 'set') {
      first = typed;
      typed = '';
      mode = 'confirm';
      drawDots();
      prompt();
      return;
    }
    if (mode === 'confirm') {
      if (typed === first) {
        CDB.store.set('pin', typed);
        close();
        if (cb) { cb(); }
        return;
      }
      typed = '';
      first = '';
      mode = 'set';
      drawDots();
      setMessage('두 숫자가 다릅니다. 처음부터 다시 정해 주세요', true);
    }
  }

  function press(key) {
    if (key === 'cancel') { close(); return; }
    if (key === 'back') { typed = typed.substring(0, typed.length - 1); drawDots(); return; }
    if (typed.length >= 4) { return; }
    typed += key;
    drawDots();
    if (typed.length === 4) { window.setTimeout(complete, 150); }
  }

  function open(startMode, cb) {
    var box, pad, keys, i, b;
    if (overlay) { close(); }
    mode = startMode;
    typed = '';
    first = '';
    onDone = cb;
    CDB.board.pause(true);

    overlay = el('div', 'overlay');
    box = el('div', 'lock-box');
    box.appendChild(el('p', 'lock-msg', ''));
    box.lastChild.id = 'lockMsg';
    box.appendChild(el('div', 'lock-dots'));
    box.lastChild.id = 'lockDots';

    pad = el('div', 'lock-pad');
    keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'cancel', '0', 'back'];
    for (i = 0; i < keys.length; i++) {
      b = el('button', 'lock-key', keys[i] === 'cancel' ? '취소' : keys[i] === 'back' ? '지우기' : keys[i]);
      b.setAttribute('type', 'button');
      b.setAttribute('data-key', keys[i]);
      if (keys[i].length > 1) { b.className += ' lock-key-text'; }
      pad.appendChild(b);
    }
    pad.onclick = function (e) {
      var t = (e || window.event).target;
      var k = t && t.getAttribute ? t.getAttribute('data-key') : null;
      if (k) { press(k); }
    };
    box.appendChild(pad);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    drawDots();
    prompt();
  }

  CDB.lock = {
    hasPin: hasPin,
    /* 잠금을 풀면 cb를 부릅니다. 아직 숫자가 없으면 먼저 정하게 합니다 */
    ask: function (cb) { open(hasPin() ? 'check' : 'set', cb); },
    /* 숫자 바꾸기 (이미 풀린 구성 화면에서만 부릅니다) */
    change: function (cb) { open('set', cb); }
  };
})();

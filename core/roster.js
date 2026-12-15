/* 우리 반 명단: 당번과 생일 위젯이 함께 씁니다.
   이 기기의 브라우저에만 저장하고 어디로도 보내지 않습니다.
   저장 모양: { showNumbers: 번호로 보이기, students: [{ name, bm: 생일 월, bd: 생일 일, hideBirthday }] }
   줄 순서가 곧 번호입니다 (첫 줄이 1번). 이름을 비워 두면 번호로만 보입니다. 생일은 월과 일만 받습니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;

  function get() {
    var r = CDB.store.get('roster', null);
    if (!r || !r.students || typeof r.students.length !== 'number') { r = { showNumbers: false, students: [] }; }
    return r;
  }

  function save(r) { CDB.store.set('roster', r); }

  function edit() {
    var F = CDB.form;
    var roster = get();
    var rows = []; /* [{ name, bm, bd, show }] 입력 칸 묶음 */
    var countInput, numbersCheck, table, paste;

    function readRows() {
      var list = [];
      var i;
      for (i = 0; i < rows.length; i++) {
        list.push({
          name: F.trim(rows[i].name.value),
          bm: F.trim(rows[i].bm.value),
          bd: F.trim(rows[i].bd.value),
          hideBirthday: !rows[i].show.box.checked
        });
      }
      return list;
    }

    function drawRows(list) {
      var i, s, tr, r, cell;
      CDB.clear(table);
      rows = [];
      tr = el('div', 'fm-tr fm-th');
      tr.appendChild(el('span', 'fm-td fm-td-no', '번호'));
      tr.appendChild(el('span', 'fm-td fm-td-name', '이름 (비워 두면 번호로 보임)'));
      tr.appendChild(el('span', 'fm-td', '생일 (월, 일)'));
      table.appendChild(tr);
      for (i = 0; i < list.length; i++) {
        s = list[i] || {};
        r = {
          name: F.input(s.name, '', 'fm-in-name'),
          bm: F.input(s.bm, '월', 'fm-in-num'),
          bd: F.input(s.bd, '일', 'fm-in-num'),
          show: F.check(!s.hideBirthday, '생일 보이기')
        };
        r.bm.setAttribute('inputmode', 'numeric');
        r.bd.setAttribute('inputmode', 'numeric');
        tr = el('div', 'fm-tr');
        tr.appendChild(el('span', 'fm-td fm-td-no', (i + 1) + '번'));
        cell = el('span', 'fm-td fm-td-name');
        cell.appendChild(r.name);
        tr.appendChild(cell);
        cell = el('span', 'fm-td');
        cell.appendChild(r.bm);
        cell.appendChild(r.bd);
        cell.appendChild(r.show);
        tr.appendChild(cell);
        table.appendChild(tr);
        rows.push(r);
      }
    }

    /* 줄 수를 n으로 맞춥니다. 이미 넣은 값은 그대로 둡니다 */
    function resize(n) {
      var list = readRows();
      n = Math.max(0, Math.min(60, n));
      while (list.length < n) { list.push({}); }
      list.length = n;
      countInput.value = n;
      drawRows(list);
    }

    F.open({
      title: '우리 반 명단',
      note: '명단은 이 태블릿에만 저장되고 어디로도 보내지 않습니다. 이름 없이 학생 수만 넣어도 번호로 당번이 돌아갑니다.',
      build: function (body) {
        var line;

        F.heading(body, '학생 수와 보이는 방식');
        countInput = F.input(roster.students.length || '', '예: 24', 'fm-in-num');
        countInput.setAttribute('inputmode', 'numeric');
        line = F.row(body, '학생 수', countInput);
        line.appendChild(F.button('줄 맞추기', 'btn', function () {
          var n = parseInt(countInput.value, 10);
          resize(isNaN(n) ? 0 : n);
        }));
        numbersCheck = F.check(roster.showNumbers, '화면에는 이름 대신 번호로 보이기 (복도나 공개수업에서도 보이는 화면입니다)');
        body.appendChild(numbersCheck);

        F.heading(body, '이름 한꺼번에 넣기', '다른 곳에서 복사한 이름을 한 줄에 한 명씩 붙여 넣고 채우기를 누르면, 첫 줄부터 1번으로 들어갑니다.');
        paste = F.area('', '김○○\n이○○\n박○○', 3);
        body.appendChild(paste);
        body.appendChild(F.button('채우기', 'btn', function () {
          var names = CDB.school.lines(paste.value);
          var list = readRows();
          var i;
          if (!names.length) { return; }
          while (list.length < names.length) { list.push({}); }
          for (i = 0; i < names.length; i++) { list[i].name = names[i]; }
          countInput.value = list.length;
          drawRows(list);
          paste.value = '';
        }));

        F.heading(body, '명단', '생일은 월과 일만 넣습니다. 생일을 알리고 싶지 않은 학생은 생일 보이기를 끕니다.');
        table = el('div', 'fm-table');
        body.appendChild(table);
        drawRows(roster.students);
      },
      save: function () {
        var list = readRows();
        var i, m, d;
        for (i = 0; i < list.length; i++) {
          if (!list[i].bm && !list[i].bd) { continue; }
          m = parseInt(list[i].bm, 10);
          d = parseInt(list[i].bd, 10);
          if (!(m >= 1 && m <= 12 && d >= 1 && d <= 31)) { return (i + 1) + '번의 생일을 다시 봐 주세요. 월은 1~12, 일은 1~31입니다.'; }
          list[i].bm = m;
          list[i].bd = d;
        }
        save({ showNumbers: numbersCheck.box.checked, students: list });
      }
    });
  }

  CDB.roster = { get: get, save: save, edit: edit };
})();

/* 설정 내보내기와 가져오기: 기기를 바꾸거나 브라우저 기록이 지워질 때를 위한 것입니다.
   이 기기에 저장된 설정을 글(JSON) 하나로 묶어 파일로 저장하고, 다른 기기에서 다시 읽어 들입니다.
   내보낸 글에는 학생 이름과 생일이 들어 있으므로 내보내기 화면에 안내를 둡니다.
   넣지 않는 것: 편집 잠금 숫자, 인터넷에서 받아 둔 급식과 날씨(다시 받으면 됩니다).
   pack과 unpack은 화면도 저장소도 쓰지 않는 순수 계산이라 단위 테스트로 확인합니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var APP = 'class-dashboard';
  var VERSION = 1;

  /* 내보내는 저장 이름. 'duty.'로 시작하는 것은 놓인 당번 위젯마다 하나씩 있습니다 */
  var NAMES = ['layout', 'layoutVersion', 'settings', 'school', 'timetable', 'notes', 'roster', 'dday', 'motto', 'setupDone'];

  function allowed(name) {
    var i;
    for (i = 0; i < NAMES.length; i++) { if (NAMES[i] === name) { return true; } }
    return String(name).indexOf('duty.') === 0;
  }

  /* 저장된 값 묶음 { 이름: 값 } → 내보낼 글. 허용된 이름만 담습니다 */
  function pack(values, savedAt) {
    var data = {};
    var name;
    for (name in values) {
      if (values.hasOwnProperty(name) && allowed(name) && values[name] !== undefined && values[name] !== null) { data[name] = values[name]; }
    }
    return JSON.stringify({ app: APP, version: VERSION, savedAt: savedAt || '', data: data });
  }

  /* 내보낸 글 → { ok, data, savedAt, error }. 이 앱의 것이 아니거나 깨진 글은 받지 않습니다 */
  function unpack(text) {
    var obj, data, name;
    try { obj = JSON.parse(String(text || '').replace(/^\s+|\s+$/g, '')); }
    catch (e) { return { ok: false, error: '글을 읽지 못했습니다. 내보낸 글 전체를 그대로 넣어 주세요.' }; }
    if (!obj || obj.app !== APP || !obj.data || typeof obj.data !== 'object') {
      return { ok: false, error: '학급 대시보드에서 내보낸 설정이 아닙니다.' };
    }
    if (obj.version > VERSION) { return { ok: false, error: '더 새로운 버전에서 내보낸 설정입니다. 이 기기의 화면을 새로 고친 뒤 다시 해 주세요.' }; }
    data = {};
    for (name in obj.data) {
      if (obj.data.hasOwnProperty(name) && allowed(name)) { data[name] = obj.data[name]; }
    }
    return { ok: true, data: data, savedAt: obj.savedAt || '' };
  }

  /* ---------- 이 기기의 저장소와 주고받기 ---------- */
  function exportText() {
    var names = CDB.store.keys();
    var values = {};
    var i;
    for (i = 0; i < names.length; i++) { if (allowed(names[i])) { values[names[i]] = CDB.store.get(names[i], null); } }
    return pack(values, CDB.school.toYmd(new Date()));
  }

  /* 지금 설정을 지우고 가져온 것으로 바꿉니다. 돌려주는 것: 잘못된 점이 있으면 그 안내 글 */
  function importText(text) {
    var result = unpack(text);
    var names, i, name;
    if (!result.ok) { return result.error; }
    names = CDB.store.keys();
    for (i = 0; i < names.length; i++) { if (allowed(names[i])) { CDB.store.remove(names[i]); } }
    for (name in result.data) {
      if (result.data.hasOwnProperty(name)) { CDB.store.set(name, result.data[name]); }
    }
    /* 학교가 바뀌었을 수 있으니 받아 둔 급식과 날씨는 버리고 다시 받습니다 */
    CDB.data.forget('weather');
    CDB.data.forget('meal');
    CDB.data.retryNow();
    return '';
  }

  /* 글을 파일로 내려받습니다. 낡은 브라우저에서 안 되면 false */
  function download(text, filename) {
    var blob, url, a;
    try {
      blob = new Blob([text], { type: 'application/json' });
      url = (window.URL || window.webkitURL).createObjectURL(blob);
      a = document.createElement('a');
      if (!('download' in a)) { return false; }
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () { (window.URL || window.webkitURL).revokeObjectURL(url); }, 1000);
      return true;
    } catch (e) { return false; }
  }

  /* ---------- 화면 ---------- */
  function open() {
    var F = CDB.form;
    var el = CDB.el;
    var text = exportText();
    var roster = CDB.roster.get();
    var hasNames = false;
    var i;
    for (i = 0; i < roster.students.length; i++) { if (roster.students[i] && roster.students[i].name) { hasNames = true; } }

    F.open({
      title: '설정 내보내기와 가져오기',
      note: '태블릿을 바꾸거나 브라우저 기록이 지워질 때를 위해, 지금 설정을 파일로 따로 보관해 둡니다.',
      noSave: true,
      build: function (body) {
        var out, input, file, said;

        function say(message, ok) {
          CDB.clear(said);
          said.className = 'ed-note ' + (ok ? 'ed-note-ok' : 'ed-note-warn');
          said.appendChild(document.createTextNode(message));
        }

        F.heading(body, '내보내기');
        body.appendChild(el('p', 'ed-note ed-note-warn', hasNames
          ? '내보낸 파일에는 학생 이름과 생일이 들어 있습니다. 다른 사람에게 보내거나 함께 쓰는 폴더에 두지 마세요.'
          : '내보낸 파일에는 학교, 시간표, 알림장 내용이 들어 있습니다. 명단에 이름을 넣으면 학생 이름도 함께 들어갑니다.'));
        said = el('p', 'ed-note', '편집 잠금 숫자는 들어가지 않습니다. 가져온 기기에서 새로 정합니다.');
        body.appendChild(F.button('파일로 저장', 'btn btn-main', function () {
          var ok = download(text, '학급대시보드-설정-' + CDB.school.toYmd(new Date()) + '.json');
          say(ok ? '파일을 저장했습니다. 내려받기 폴더를 확인해 주세요.' : '이 브라우저는 파일 저장이 안 됩니다. 아래 글을 모두 복사해 메모에 붙여 두세요.', ok);
        }));
        body.appendChild(F.button('글 모두 고르기', 'btn', function () {
          try { out.focus(); out.select(); } catch (e) { /* 고르지 못해도 넘어갑니다 */ }
        }));
        out = F.area(text, '', 4);
        out.setAttribute('readonly', 'readonly');
        body.appendChild(out);

        F.heading(body, '가져오기', '내보낸 파일을 고르거나, 내보낸 글을 아래 칸에 붙여 넣습니다. 가져오면 지금 이 기기의 설정이 모두 바뀝니다.');
        file = el('input', 'fm-file');
        file.setAttribute('type', 'file');
        file.setAttribute('accept', '.json,application/json,text/plain');
        file.onchange = function () {
          var reader;
          if (!file.files || !file.files[0] || !window.FileReader) { return; }
          reader = new FileReader();
          reader.onload = function () { input.value = String(reader.result || ''); say('파일을 읽었습니다. 가져오기를 누르면 바뀝니다.', true); };
          reader.onerror = function () { say('파일을 읽지 못했습니다.', false); };
          reader.readAsText(file.files[0]);
        };
        body.appendChild(file);
        input = F.area('', '내보낸 글을 여기에 붙여 넣습니다', 4);
        body.appendChild(input);
        body.appendChild(F.button('가져오기', 'btn btn-warn', function () {
          var problem;
          if (!F.trim(input.value)) { return say('가져올 파일을 고르거나 글을 붙여 넣어 주세요.', false); }
          problem = importText(input.value);
          if (problem) { return say(problem, false); }
          F.close();
          CDB.board.render();
          if (CDB.editor.isOpen()) { CDB.editor.redraw('설정을 가져왔습니다.'); }
        }));
        body.appendChild(said);
      },
      save: function () { return ''; }
    });
  }

  CDB.backup = { pack: pack, unpack: unpack, exportText: exportText, importText: importText, open: open };
})();

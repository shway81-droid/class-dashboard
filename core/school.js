/* 학교 고르기: 이름으로 학교를 찾고, 학교가 있는 시·군·구의 위치를 찾아 함께 저장합니다.
   - 학교 찾기: 나이스 교육정보 개방 포털 (인증키 없이 한 번에 5건까지)
   - 위치 찾기: 오픈스트리트맵 Nominatim. 학교를 고를 때 한 번만 부르고 결과를 기기에 저장합니다.
     날씨 예보는 수 km 격자라 시·군·구 중심이면 충분합니다. */
(function () {
  'use strict';
  var CDB = window.CDB = window.CDB || {};
  var el = CDB.el;
  var overlay = null;
  var onDone = null;
  var found = [];

  /* "전라남도 무안군 ○○로 12" → { sido: "전라남도", sigungu: "무안군" }
     "경기도 수원시 영통구 ○○로" → sigungu: "수원시 영통구". 세종처럼 시·군·구가 없으면 시도만 */
  function regionOf(address) {
    var parts = String(address || '').replace(/^\s+|\s+$/g, '').split(/\s+/);
    var sido = parts[0] || '';
    var sigungu = '';
    if (parts.length > 1 && /(시|군|구)$/.test(parts[1])) {
      sigungu = parts[1];
      if (/시$/.test(parts[1]) && parts.length > 2 && /구$/.test(parts[2])) { sigungu += ' ' + parts[2]; }
    }
    return { sido: sido, sigungu: sigungu };
  }

  function osmSearch(query, cb) {
    CDB.net.getJSON('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=kr&accept-language=ko&q=' + encodeURIComponent(query), function (err, data) {
      var list = [];
      var i;
      if (err) { return cb(err, []); }
      /* 건물이나 가게가 아니라 행정구역 경계만 고릅니다 */
      for (i = 0; data && i < data.length; i++) {
        if (data[i].category === 'boundary') { list.push(data[i]); }
      }
      cb(null, list);
    });
  }

  /* 주소 → cb(오류, { lat, lon, place }) */
  function locate(address, cb) {
    var r = regionOf(address);
    /* 시도 이름이 바뀐 지역이 있어, 시도를 붙여 찾고 없으면 시·군·구 이름만으로 다시 찾습니다 */
    var queries = r.sigungu ? [r.sido + ' ' + r.sigungu, r.sigungu] : [r.sido];
    function next() {
      var q = queries.shift();
      osmSearch(q, function (err, list) {
        var pick, i, head;
        if (err) { return cb(err); }
        if (!list.length) { return queries.length ? next() : cb('위치를 찾지 못했습니다'); }
        /* 같은 이름이 여럿이면(고성군 등) 시도 이름 앞 두 글자가 들어 있는 곳을 고릅니다 */
        pick = list[0];
        head = r.sido.substring(0, 2);
        for (i = 0; i < list.length; i++) {
          if (String(list[i].display_name).indexOf(head) >= 0) { pick = list[i]; break; }
        }
        cb(null, {
          lat: Math.round(parseFloat(pick.lat) * 10000) / 10000,
          lon: Math.round(parseFloat(pick.lon) * 10000) / 10000,
          place: String(pick.display_name).replace(/,\s*대한민국$/, '')
        });
      });
    }
    next();
  }

  /* ---------- 화면 ---------- */
  function close() {
    if (overlay && overlay.parentNode) { overlay.parentNode.removeChild(overlay); }
    overlay = null;
  }

  function say(text, cls) {
    var out = document.getElementById('pickOut');
    CDB.clear(out);
    if (text) { out.appendChild(el('p', 'ed-note' + (cls ? ' ' + cls : ''), text)); }
    return out;
  }

  function search() {
    var name = document.getElementById('pickName').value.replace(/^\s+|\s+$/g, '');
    if (!name) { say('학교 이름을 넣어 주세요.', 'ed-note-warn'); return; }
    say('찾는 중입니다…');
    CDB.net.getJSON('https://open.neis.go.kr/hub/schoolInfo?Type=json&pIndex=1&pSize=5&SCHUL_NM=' + encodeURIComponent(name), function (err, data) {
      var body = data && data.schoolInfo;
      var rows = body && body.length > 1 ? body[1].row : null;
      var out, i, b;
      if (err) { say('학교를 찾지 못했습니다. ' + err, 'ed-note-warn'); return; }
      if (!rows || !rows.length) { say('그 이름의 학교가 없습니다. 이름을 바꿔 다시 찾아 주세요.', 'ed-note-warn'); return; }
      found = rows;
      out = say(rows.length >= 5 ? '5곳까지만 나옵니다. 우리 학교가 없으면 이름을 더 자세히 넣어 주세요.' : '학교를 골라 주세요.');
      for (i = 0; i < rows.length; i++) {
        b = el('button', 'pick-row');
        b.setAttribute('type', 'button');
        b.setAttribute('data-i', i);
        b.appendChild(el('b', '', rows[i].SCHUL_NM));
        b.appendChild(el('span', '', rows[i].ORG_RDNMA));
        out.appendChild(b);
      }
    });
  }

  function choose(i) {
    var row = found[i];
    var school = {
      name: row.SCHUL_NM,
      office: row.ATPT_OFCDC_SC_CODE,
      code: row.SD_SCHUL_CODE,
      address: row.ORG_RDNMA
    };
    say(row.SCHUL_NM + '의 위치를 찾는 중입니다…');
    locate(row.ORG_RDNMA, function (err, where) {
      var cb = onDone;
      if (!err) {
        school.lat = where.lat;
        school.lon = where.lon;
        school.place = where.place;
      }
      /* 위치를 못 찾아도 학교는 저장합니다. 급식은 나오고, 날씨는 위치를 다시 찾으면 나옵니다 */
      CDB.sources.setSchool(school);
      close();
      if (cb) { cb(school, err); }
    });
  }

  function open(cb) {
    var box, row, input, b;
    if (overlay) { close(); }
    onDone = cb;
    found = [];

    overlay = el('div', 'overlay');
    box = el('div', 'pick-box');
    box.appendChild(el('h2', 'ed-sub', '학교 고르기'));
    box.appendChild(el('p', 'ed-note', '학교 이름을 넣고 찾기를 눌러 주세요. 일부만 넣어도 됩니다.'));

    row = el('div', 'pick-line');
    input = el('input', 'pick-input');
    input.id = 'pickName';
    input.setAttribute('type', 'text');
    input.setAttribute('placeholder', '예: 중앙초등학교');
    input.setAttribute('autocomplete', 'off');
    input.onkeydown = function (e) { if ((e || window.event).keyCode === 13) { search(); } };
    row.appendChild(input);
    b = el('button', 'btn btn-main', '찾기');
    b.setAttribute('type', 'button');
    b.onclick = search;
    row.appendChild(b);
    b = el('button', 'btn', '닫기');
    b.setAttribute('type', 'button');
    b.onclick = close;
    row.appendChild(b);
    box.appendChild(row);

    row = el('div', '');
    row.id = 'pickOut';
    row.onclick = function (e) {
      var t = (e || window.event).target;
      while (t && t !== this) {
        if (t.getAttribute && t.getAttribute('data-i') !== null) { choose(parseInt(t.getAttribute('data-i'), 10)); return; }
        t = t.parentNode;
      }
    };
    box.appendChild(row);

    overlay.appendChild(box);
    document.body.appendChild(overlay);
    try { input.focus(); } catch (e) { /* 초점을 못 줘도 넘어갑니다 */ }
  }

  /* 위치만 다시 찾기 (처음에 실패했을 때) */
  function relocate(cb) {
    var s = CDB.sources.getSchool();
    if (!s) { return cb('학교가 없습니다'); }
    locate(s.address, function (err, where) {
      if (!err) {
        s.lat = where.lat;
        s.lon = where.lon;
        s.place = where.place;
        CDB.sources.setSchool(s);
      }
      cb(err);
    });
  }

  CDB.schoolPicker = { open: open, relocate: relocate, regionOf: regionOf };
})();

/* 카드 점검: 까다로운 가짜 내용으로 모든 카드를 세 크기로 그리고, 글자가 잘렸는지 잽니다.
   빨간 테두리: 글자가 위아래나 옆으로 잘림(고쳐야 함). 노란 점선: 긴 글을 '…'로 줄임(보고 판단).
   이름은 모두 지어낸 것입니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;

  /* 모양은 모두 화면에 비례하므로 가로세로 비율이 다른 화면 두셋이면 충분합니다 */
  var SCREENS = [[1280, 800], [1024, 768], [1340, 720]];
  var SCHOOL = { name: '한빛초등학교', office: 'X', code: '1', lat: 37, lon: 127 };
  var NAMES = ['김하늘', '이바다', '남궁한별', '박솔', '최가온', '황보누리', '정다온', '강마루'];

  function roster(birthdays, numbers) {
    var out = [];
    var i;
    for (i = 0; i < 24; i++) { out.push({ name: numbers ? '' : NAMES[i % 8], bm: birthdays && birthdays[i] ? '12' : '', bd: birthdays && birthdays[i] ? String(birthdays[i]) : '' }); }
    return { students: out, showNumbers: !!numbers };
  }

  function dishes(names, kcal, stale) {
    var out = [];
    var i;
    for (i = 0; i < names.length; i++) { out.push({ name: names[i], allergy: i % 2 ? '1.2.5.6.10.13.16.18' : '5.6' }); }
    return { v: { dishes: out, kcal: kcal }, stale: stale };
  }

  function sky(temp, code, pm10, pm25, max, min, stale) {
    var hours = [];
    var i;
    for (i = 0; i < 24; i++) { hours.push({ t: '2026-12-23T' + CDB.rules.pad(i), temp: temp - i % 3, prob: 10, precip: 0, code: code }); }
    return { v: { temp: temp, code: code, precip: 0, max: max, min: min, hours: hours, pm10: pm10, pm25: pm25 }, stale: stale };
  }

  function week(list) { return { days: { 1: list, 2: list, 3: list, 4: list, 5: list } }; }
  function note(notice, homework, supplies, day) {
    var n = {};
    n[day || '20261223'] = { notice: notice, homework: homework, supplies: supplies };
    return { notes: n };
  }
  var OFF = { id: '1', t: 1798000000000, until: '20270601', rows: { a: { d: '20261223', n: '학교장 재량휴업일', k: 'off', g: '123456' } } };
  var LONG = '가정통신문 보여 드리고 회신서 받아 오기\n줄넘기 연습하기\n겨울방학 계획표 생각해 오기\n도서관 책 반납하기\n실내화 빨아 오기';

  /* [카드, 경우 이름, 저장된 내용, 인터넷 결과, 카드 제목] */
  var CASES = [
    ['meal', '보통', {}, { meal: dishes(['현미밥', '미역국', '불고기', '배추김치', '귤'], '620.5 Kcal') }],
    ['meal', '많고 긴 메뉴, 예전 값', {}, { meal: dishes(['친환경발아현미찹쌀밥', '돼지고기김치콩나물국', '수제치즈돈가스&브라운소스', '유기농양배추샐러드/오리엔탈드레싱', '배추김치', '골뱅이진미채무침', '요구르트', '딸기생크림케이크', '감귤주스'], '1023.4 Kcal', true) }],
    ['meal', '급식 없는 날', {}, { meal: { v: { none: true } } }],
    ['meal', '받기 실패', {}, { meal: 'fail' }],
    ['meal', '학교를 안 고름', { school: null }, {}],
    ['timetable', '보통 5교시', { timetable: week(['국어', '수학', '과학', '체육', '음악']) }, {}],
    ['timetable', '7교시, 긴 과목', { timetable: week(['자율·자치활동', '창의적 체험활동', '학교자율시간(인공지능)', '동아리활동', '실과', '안전한 생활', '진로활동']) }, {}],
    ['timetable', '쉬는 날', { 'timetable': week(['국어']), 'cache.schedule': OFF }, {}],
    ['timetable', '나이스에 없음', { timetable: { auto: { on: true, grade: '5', classNm: '1' } } }, { timetable: { v: {} } }],
    ['timetable', '아직 안 넣음', {}, {}],
    ['notice', '보통', note('받아쓰기 연습하기', '수학 익힘책 32쪽', '리코더\n색연필'), {}],
    ['notice', '많고 긴 글, 어제 것', note(LONG, '독서 기록장 두 쪽 쓰기 (금요일까지)\n수학 익힘책 32쪽부터 35쪽까지\n영어 단어 열 개 외우기\n일기 쓰기', '리코더\n색연필과 사인펜\n두꺼운 도화지 두 장\n물통\n신문지', '20261222'), {}],
    ['notice', '한 칸만', note('', '', '리코더'), {}],
    ['notice', '아직 안 넣음', {}, {}],
    ['duty', '번호 2명', { roster: roster(null, true), 'duty.w1': { per: 2, cycle: 'day', anchor: '20261223', first: 23, skips: [] } }, {}],
    ['duty', '이름 1명', { roster: roster(), 'duty.w1': { per: 1, cycle: 'day', anchor: '20261223', first: 3, skips: [] } }, {}],
    ['duty', '이름 2명', { roster: roster(), 'duty.w1': { per: 2, cycle: 'day', anchor: '20261223', first: 1, skips: [] } }, {}],
    ['duty', '긴 이름 2명', { roster: roster(), 'duty.w1': { per: 2, cycle: 'day', anchor: '20261223', first: 2, skips: [] } }, {}],
    ['duty', '이름 3명, 긴 제목', { roster: roster(), 'duty.w1': { per: 3, cycle: 'week', anchor: '20261223', first: 2, skips: [] } }, {}, '특별실 청소와 우유 당번'],
    ['duty', '이름 6명, 쉬는 날', { roster: roster(), 'cache.schedule': OFF, 'duty.w1': { per: 6, cycle: 'day', anchor: '20261223', first: 1, skips: [] } }, {}],
    ['duty', '번호 6명', { roster: roster(null, true), 'duty.w1': { per: 6, cycle: 'day', anchor: '20261223', first: 11, skips: [] } }, {}],
    ['duty', '명단 없음', {}, {}],
    ['dday', '하나, 긴 이름', { dday: [{ name: '국립과천과학관 현장체험학습', date: '2027-03-31' }] }, {}],
    ['dday', '여러 개', { dday: [{ name: '학예회', date: '2026-12-23' }, { name: '국립과천과학관 현장체험학습', date: '2026-12-30' }, { name: '졸업식', date: '2027-01-08' }, { name: '겨울방학', date: '2027-01-11' }, { name: '개학', date: '2027-02-15' }, { name: '학부모 공개수업과 상담 주간', date: '2027-04-10' }] }, {}],
    ['dday', '아직 안 넣음', {}, {}],
    ['motto', '짧은 급훈', { motto: { text: '함께 자라자', sub: '5학년 1반' } }, {}],
    ['motto', '보통 급훈', { motto: { text: '서로 돕고 함께 자라는 우리', sub: '5학년 1반' } }, {}],
    ['motto', '긴 급훈', { motto: { text: '스스로 생각하고 서로를 존중하며 날마다 조금씩 더 나아지는 따뜻하고 씩씩한 우리 반이 되자', sub: '무엇이든 끝까지 해 보는 5학년 1반' } }, {}],
    ['motto', '아직 안 넣음', {}, {}],
    ['birthday', '오늘 1명', { roster: roster({ 2: 23 }) }, {}],
    ['birthday', '오늘 4명', { roster: roster({ 2: 23, 5: 23, 6: 23, 10: 23 }) }, {}],
    ['birthday', '이번 달 여러 명', { roster: roster({ 0: 3, 1: 9, 2: 14, 3: 24, 5: 25, 6: 28, 7: 30, 8: 31 }) }, {}],
    ['birthday', '이번 달 없음', { roster: roster() }, {}],
    ['birthday', '명단 없음', {}, {}],
    ['dust', '보통', {}, { weather: sky(8, 3, 45, 22, 10, 1) }],
    ['dust', '매우 나쁨, 예전 값', {}, { weather: sky(8, 3, 288, 142, 10, 1, true) }],
    ['dust', '받기 실패', {}, { weather: 'fail' }],
    ['signal', '초록', {}, { weather: sky(18, 1, 20, 10, 20, 9) }],
    ['signal', '노랑 (더위)', {}, { weather: sky(32, 1, 20, 10, 32, 24) }],
    ['signal', '빨강 (미세먼지)', {}, { weather: sky(18, 1, 288, 142, 20, 9) }],
    ['signal', '선생님이 정함', { settings: { signalOverride: { date: '20261223', level: 'stop' } } }, { weather: sky(18, 1, 20, 10, 20, 9) }],
    ['signal', '받기 실패', {}, { weather: 'fail' }],
    ['weather', '보통', {}, { weather: sky(4, 3, 22, 19, 8, -1) }],
    ['weather', '영하, 매우 나쁨, 예전 값', {}, { weather: sky(-12, 75, 288, 142, -10, -15, true) }],
    ['weather', '뇌우', {}, { weather: sky(33, 96, null, null, 35, 26) }],
    ['weather', '위치를 못 찾음', { school: { name: '한빛초등학교', office: 'X', code: '1' } }, {}],
    ['weather', '받기 실패', {}, { weather: 'fail' }],
    ['clock', '시계', {}, {}]
  ];

  /* ---------- 재기 ---------- */
  /* 글자마다 실제로 그려진 자리와, 그 글자를 자르는 바깥 칸의 자리를 견줍니다.
     글자 상자는 글자보다 위아래로 조금 크므로 글자 크기의 1/5까지는 봐줍니다 */
  function inspect(root) {
    var cut = [];
    var dots = [];
    var walker = document.createTreeWalker(root, 4, null, false);
    var node, range, rects, i, p, box, st, fs, bad, soft, text;
    while ((node = walker.nextNode())) {
      text = node.nodeValue.replace(/\s+/g, ' ');
      if (!text || text === ' ') { continue; }
      range = document.createRange();
      range.selectNodeContents(node);
      rects = range.getClientRects();
      fs = parseFloat(window.getComputedStyle(node.parentNode).fontSize);
      bad = false;
      soft = false;
      for (p = node.parentNode; p && p !== root.parentNode; p = p.parentNode) {
        st = window.getComputedStyle(p);
        if (st.overflowX === 'visible' && st.overflowY === 'visible') { continue; }
        box = p.getBoundingClientRect();
        for (i = 0; i < rects.length; i++) {
          if (rects[i].top < box.top - fs * 0.2 || rects[i].bottom > box.bottom + fs * 0.2) {
            /* 두 줄까지만 보이고 '…'로 끝나는 칸 */
            if (parseInt(st.webkitLineClamp, 10) > 0) { soft = true; } else if (!soft) { bad = true; }
          }
          if (rects[i].right > box.right + 1 || rects[i].left < box.left - 1) {
            if (st.textOverflow === 'ellipsis') { soft = true; } else if (!soft) { bad = true; }
          }
        }
      }
      /* 옆에 떠 있는 글(float)에 밀려 줄어든 경우 */
      for (p = node.parentNode.firstChild; p; p = p.nextSibling) {
        if (p.nodeType !== 1 || window.getComputedStyle(p).cssFloat === 'none') { continue; }
        box = p.getBoundingClientRect();
        for (i = 0; i < rects.length; i++) {
          if (rects[i].right > box.left + 1 && rects[i].left < box.right && rects[i].bottom > box.top && rects[i].top < box.bottom) { soft = true; }
        }
      }
      if (bad) { cut.push(text); } else if (soft) { dots.push(text); }
    }
    return { cut: cut, dots: dots };
  }

  /* ---------- 그리기 ---------- */
  function draw(screen, out) {
    var W = screen[0];
    var H = screen[1];
    var rem = Math.max(10, Math.min(W / 56, H / 34));
    var gridW = W - rem;
    var gridH = H - 12.3 * rem - 0.9 * rem;
    var result = [];
    var last = '';
    var c, k, s, def, sizes, dim, row, box, inner, found, group, slot, wide;

    document.documentElement.style.fontSize = rem + 'px';
    CDB.clear(out);
    for (c = 0; c < CASES.length; c++) {
      def = CDB.widgets[CASES[c][0]];
      if (def.id !== last) { out.appendChild(el('h2', 'tc-h', def.name)); last = def.id; }
      DATA = { school: SCHOOL, 'cache.schedule': { id: '1', t: new Date().getTime(), until: '20270601', rows: {} } };
      for (k in CASES[c][2]) { if (CASES[c][2].hasOwnProperty(k)) { DATA[k] = CASES[c][2][k]; } }
      if (DATA['cache.schedule'] === OFF) { DATA['cache.schedule'].t = new Date().getTime(); }
      NET = CASES[c][3];

      group = el('div', 'tc-ok');
      group.appendChild(el('div', 'tc-case', CASES[c][1]));
      row = el('div', 'tc-row');
      group.appendChild(row);
      out.appendChild(group);
      sizes = def.zone === 'header' ? ['H'] : CDB.SIZE_ORDER;
      for (s = 0; s < sizes.length; s++) {
        box = el('div', 'tc-box');
        inner = el('div', 'tc-in');
        box.appendChild(inner);
        row.appendChild(box);
        if (sizes[s] === 'H') {
          wide = def.side === 'right' ? 0.6 : 0.36;
          inner.style.width = (W * wide) + 'px';
          inner.style.height = (def.side === 'right' ? 7.2 : 8) * rem + 'px';
          if (def.side === 'left') { inner.style.background = '#8fc0f0'; }
          slot = el('div', 'h-slot');
          slot.style.overflow = 'hidden';
          inner.appendChild(slot);
          def.render(slot, { size: 'H', item: { uid: 'w1', id: def.id }, store: CDB.store });
        } else {
          dim = CDB.SIZES[sizes[s]];
          inner.style.width = (gridW * dim.w / 4) + 'px';
          inner.style.height = (gridH * dim.h / 2) + 'px';
          slot = CDB.board.buildCell({ item: { uid: 'w1', id: def.id, size: sizes[s], title: CASES[c][4] }, col: 0, row: 0, w: CDB.GRID.cols, h: CDB.GRID.rows });
          slot.firstChild.onclick = null;
          inner.appendChild(slot);
        }
        found = inspect(inner);
        if (inner.querySelector('.w-error')) { found.cut.push('표시하지 못했어요'); }
        if (found.cut.length || found.dots.length) {
          group.className = '';
          box.className += found.cut.length ? ' tc-cut' : ' tc-dots';
          result.push({ where: def.name + ' / ' + CASES[c][1] + ' / ' + (dim && sizes[s] !== 'H' ? dim.name : '머리띠'), cut: found.cut, dots: found.dots });
        }
        box.appendChild(el('div', 'tc-say', (sizes[s] === 'H' ? '머리띠' : dim.name) + (found.cut.length ? ' · 잘림: ' + found.cut.join(' / ') : '') + (found.dots.length ? ' · 줄임: ' + found.dots.join(' / ') : '')));
        box.style.width = inner.style.width;
      }
    }
    return result;
  }

  function count(list, kind) {
    var n = 0;
    var i;
    for (i = 0; i < list.length; i++) { if (list[i][kind].length) { n++; } }
    return n;
  }

  function open(index) {
    var out = document.getElementById('out');
    var bar = document.getElementById('sizes');
    var i, b, r;
    CDB.clear(bar);
    for (i = 0; i < SCREENS.length; i++) {
      b = el('button', i === index ? 'on' : '', SCREENS[i][0] + ' × ' + SCREENS[i][1]);
      b.setAttribute('type', 'button');
      b.onclick = (function (n) { return function () { open(n); }; })(i);
      bar.appendChild(b);
    }
    r = draw(SCREENS[index], out);
    CDB.clear(document.getElementById('sum'));
    document.getElementById('sum').appendChild(document.createTextNode('잘림 ' + count(r, 'cut') + '곳 · 줄임(…) ' + count(r, 'dots') + '곳'));
    return r;
  }

  document.getElementById('only').onclick = function () {
    var out = document.getElementById('out');
    var on = out.className !== 'tc-only';
    out.className = on ? 'tc-only' : '';
    this.className = on ? 'on' : '';
  };

  /* 글꼴이 다 온 뒤에 재야 정확합니다 */
  CDB.cards = { open: open, screens: SCREENS };
  if (document.fonts && document.fonts.load) {
    document.fonts.load('20px Jua', '가').then(function () { open(0); }, function () { open(0); });
  } else { window.onload = function () { open(0); }; }
})();

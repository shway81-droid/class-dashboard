/* 당번 순환 (조사 32~35번): 명단에서 정한 인원만큼 매일 또는 매주 자동으로 돌아갑니다.
   주말과, 학사일정(나이스)의 공휴일·휴업일은 저절로 건너뜁니다. 학사일정에 없는 날은 '오늘은 쉬는 날'로 하루 미룹니다.
   제목을 바꿀 수 있어 청소 당번, 급식 순서, 1인 1역으로도 쓰고, 같은 위젯을 여러 개 놓을 수 있습니다.
   놓인 위젯마다 따로 저장합니다(cdb.duty.<위젯 번호>): { per, cycle, anchor, first, skips } */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;
  var S = CDB.school;

  function load(uid) {
    var c = CDB.store.get('duty.' + uid, null) || {};
    if (!(c.per >= 1)) { c.per = 2; }
    if (c.cycle !== 'week') { c.cycle = 'day'; }
    if (!c.skips) { c.skips = []; }
    return c;
  }

  /* 직접 표시한 쉬는 날에 학사일정의 쉬는 날을 더한 설정 */
  function withHolidays(cfg) {
    return { per: cfg.per, cycle: cfg.cycle, anchor: cfg.anchor, first: cfg.first, skips: cfg.skips.concat(CDB.sources.holidayList()) };
  }

  function message(box, text) {
    var wrap = el('div', 'w-center');
    wrap.appendChild(el('div', 'w-msg', text));
    box.appendChild(wrap);
  }

  function render(box, ctx) {
    var roster = CDB.roster.get();
    var count = roster.students.length;
    var cfg = load(ctx.item.uid);
    var today = S.toYmd(new Date());
    var duty, wrap, row, i, name, numbered, sub;

    if (!count) { return message(box, '카드를 눌러 명단을 넣어 주세요'); }
    duty = S.dutyFor(withHolidays(cfg), count, today);

    wrap = el('div', 'w-center');
    /* 작은 칸에 이름이 둘이면(처음 값) 두 줄이 되어도 들어가게 글자를 조금 줄입니다 */
    row = el('div', (ctx.size === 'S' && duty.numbers.length === 2 ? 'w-chips-two ' : '') + 'w-chips w-chips-' + (duty.numbers.length > (ctx.size === 'S' ? 2 : 3) ? 'many' : 'few'));
    for (i = 0; i < duty.numbers.length; i++) {
      name = S.displayName(roster, duty.numbers[i]);
      numbered = name === duty.numbers[i] + '번';
      /* 번호는 동그라미에, 이름은 알약 모양에 담습니다 */
      row.appendChild(numbered ? el('span', 'w-num w-num-big w-tint', duty.numbers[i]) : el('span', 'w-chip w-tint', name));
    }
    wrap.appendChild(row);

    sub = cfg.cycle === 'week' ? '이번 주' : '오늘';
    if (!duty.isToday) { sub = S.DAY_NAMES[S.weekday(duty.date)] + '요일 (' + S.dateText(duty.date) + ')'; }
    wrap.appendChild(el('div', 'w-sub', sub));
    box.appendChild(wrap);
  }

  /* ---------- 입력 화면 ---------- */
  function edit(ctx) {
    var F = CDB.form;
    var uid = ctx.item.uid;
    var cfg = load(uid);
    var roster = CDB.roster.get();
    var count = roster.students.length;
    var today = S.toYmd(new Date());
    var skippedToday = false;
    var holiday = CDB.sources.holidays()[today];
    var current = count ? S.dutyFor(withHolidays(cfg), count, today) : null;
    var title, per, cycle, first, skip, i;

    for (i = 0; i < cfg.skips.length; i++) { if (cfg.skips[i] === today) { skippedToday = true; } }

    F.open({
      title: '당번',
      note: '명단에서 정한 인원만큼 차례로 돌아갑니다. 주말, 공휴일, 방학은 학사일정을 보고 저절로 건너뜁니다.',
      build: function (body) {
        var line;

        F.heading(body, '명단');
        line = el('p', 'ed-note', count ? '지금 명단은 ' + count + '명입니다. ' : '아직 명단이 없습니다. 먼저 명단을 넣어 주세요. ');
        line.appendChild(F.button(count ? '명단 고치기' : '명단 넣기', count ? 'btn' : 'btn btn-main', function () { CDB.roster.edit(); }));
        body.appendChild(line);

        F.heading(body, '당번 정하기');
        title = F.input(ctx.item.title || '오늘의 당번', '오늘의 당번', 'fm-in-name');
        F.row(body, '제목', title, '청소 당번, 급식 순서, 1인 1역처럼 바꿔 쓸 수 있습니다.');

        per = F.select([[1, '1명'], [2, '2명'], [3, '3명'], [4, '4명'], [5, '5명'], [6, '6명']], cfg.per);
        F.row(body, '한 번에', per);

        cycle = F.select([['day', '매일'], ['week', '매주 (월요일에 바뀜)']], cfg.cycle);
        F.row(body, '바뀌는 주기', cycle);

        first = F.input(current ? current.numbers[0] : 1, '1', 'fm-in-num');
        first.setAttribute('inputmode', 'numeric');
        F.row(body, '첫 당번 번호', first, current && !current.isToday ? '다음 등교일(' + S.dateText(current.date) + ') 당번이 몇 번부터인지 넣습니다.' : '오늘 당번이 몇 번부터인지 넣습니다. 그 뒤로는 차례대로 돌아갑니다.');

        F.heading(body, '쉬는 날');
        if (holiday) { body.appendChild(el('p', 'ed-note', '오늘은 학사일정의 쉬는 날(' + holiday + ')이라 이미 건너뛰고 있습니다.')); }
        skip = F.check(skippedToday, '오늘은 쉬는 날 (학사일정에 없는 재량휴업 등). 오늘 당번이 다음 등교일로 미뤄집니다.');
        body.appendChild(skip);
      },
      save: function () {
        var n = parseInt(first.value, 10);
        var skips = [];
        var items, k, name;
        if (count && !(n >= 1 && n <= count)) { return '첫 당번 번호는 1부터 ' + count + '까지입니다.'; }

        /* 지난 쉬는 날은 버리고, 오늘 것만 다시 정합니다 */
        for (k = 0; k < cfg.skips.length; k++) { if (cfg.skips[k] > today) { skips.push(cfg.skips[k]); } }
        if (skip.box.checked) { skips.push(today); }

        CDB.store.set('duty.' + uid, {
          per: parseInt(per.value, 10),
          cycle: cycle.value,
          /* 기준 날짜를 오늘(쉬는 날이면 다음 등교일)로 다시 잡습니다 */
          anchor: S.schoolDayOnOrAfter(today, skips.concat(CDB.sources.holidayList())),
          first: n >= 1 ? n : 1,
          skips: skips
        });

        /* 제목은 놓인 위젯에 저장합니다 */
        name = F.trim(title.value) || '오늘의 당번';
        items = CDB.board.getLayout();
        for (k = 0; k < items.length; k++) { if (items[k].uid === uid) { items[k].title = name; } }
        CDB.board.saveLayout(items);
      }
    });
  }

  CDB.registerWidget({
    id: 'duty', name: '오늘의 당번', icon: '🧹', color: 'lemon', number: 32, bundle: '운영', size: 'S',
    needs: ['명단'], privacy: '이름',
    refresh: 600,
    render: render,
    edit: edit
  });
})();

/* 급식 (조사 7번): 고른 학교의 오늘 점심을 나이스에서 받습니다.
   알레르기 번호는 나이스가 주는 그대로 보여 주고, 카드를 누르면 번호의 뜻이 나옵니다.
   학생별 알레르기 대조는 하지 않습니다. */
(function () {
  'use strict';
  var CDB = window.CDB;
  var el = CDB.el;

  function message(box, text) {
    var wrap = el('div', 'w-center');
    wrap.appendChild(el('div', 'w-msg', text));
    box.appendChild(wrap);
  }

  function showAllergy() {
    var names = CDB.ALLERGY || [];
    var lines = [];
    var i;
    for (i = 1; i < names.length; i++) { lines.push(i + '. ' + names[i]); }
    CDB.popup('알레르기 번호', lines, '급식 메뉴 옆 번호의 뜻입니다.');
  }

  function dishRow(dish, withAllergy) {
    /* 긴 이름은 글자를 줄여 되도록 다 보이게 합니다 */
    var row = el('div', 'w-item' + (dish.name.length > 9 ? ' w-item-long' : ''));
    row.appendChild(el('span', 'w-item-text', dish.name));
    if (withAllergy && dish.allergy) { row.appendChild(el('span', 'w-allergy', dish.allergy)); }
    return row;
  }

  /* 줄 수(max)를 넘으면 마지막 줄에 남은 가짓수를 알립니다 */
  function addDishes(list, dishes, max, withAllergy) {
    var n = dishes.length > max ? max - 1 : dishes.length;
    var i;
    for (i = 0; i < n; i++) { list.appendChild(dishRow(dishes[i], withAllergy)); }
    if (n < dishes.length) { list.appendChild(el('div', 'w-item w-item-time', '외 ' + (dishes.length - n) + '가지')); }
  }

  CDB.registerWidget({
    id: 'meal', name: '오늘 급식', icon: '🍚', color: 'peach', number: 7, bundle: '아침', size: 'M',
    needs: ['학교'],
    refresh: 600, /* 10분마다 다시 그리며, 날짜가 바뀌었거나 받은 지 6시간이 넘었으면 새로 받습니다 */
    render: function (box, ctx) {
      var src = CDB.sources.meal();
      var meal = src.value;
      var dishes, list, i, foot, max;

      box.onclick = null;

      if (src.need) { return message(box, '꾸미기에서 학교를 고르면 급식이 나와요'); }
      if (!meal) { return message(box, src.failed ? '급식을 받지 못했어요. 인터넷을 확인해 주세요' : '급식을 받는 중이에요…'); }
      if (meal.none) { return message(box, '오늘은 급식이 없어요'); }

      dishes = meal.dishes;
      /* 카드 누르면 알레르기 번호의 뜻 */
      box.onclick = showAllergy;

      if (ctx.size === 'L') {
        /* 크게: 한 줄에 하나씩, 알레르기 번호를 옆에 */
        list = el('div', 'w-list');
        addDishes(list, dishes, 8, true);
        foot = el('div', 'w-foot');
        if (meal.kcal) { foot.appendChild(el('span', 'w-badge w-tint w-accent', meal.kcal)); }
        if (src.stale) { foot.appendChild(el('span', 'w-note', ' 마지막으로 받은 때 ' + CDB.sources.timeText(src.time))); }
        list.appendChild(foot);
        box.appendChild(list);
        return;
      }

      if (ctx.size === 'M') {
        /* 보통: 두 줄로 나눠 담습니다. 여섯 칸 가운데 마지막은 열량 */
        list = el('div', 'w-cols');
        max = meal.kcal ? 5 : 6;
        for (i = 0; i < dishes.length && i < max; i++) { list.appendChild(dishRow(dishes[i], false)); }
        if (dishes.length > max) {
          /* 다 못 담으면 마지막 칸에 남은 가짓수를 알립니다 */
          list.removeChild(list.lastChild);
          list.appendChild(el('div', 'w-item', '외 ' + (dishes.length - max + 1) + '가지'));
        }
        if (meal.kcal) {
          foot = el('div', 'w-item');
          foot.appendChild(el('span', 'w-badge w-tint w-accent', meal.kcal));
          list.appendChild(foot);
        }
        box.appendChild(list);
        return;
      }

      /* 작게: 네 가지까지 */
      list = el('div', 'w-list');
      addDishes(list, dishes, 4, false);
      box.appendChild(list);
    }
  });
})();

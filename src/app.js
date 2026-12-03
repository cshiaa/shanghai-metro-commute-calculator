/* UI wiring for the Shanghai metro commute calculator. */
(function () {
  "use strict";
  const C = window.MetroCalc;
  const CAL = window.MetroCalendar;
  const DATA = window.METRO_DATA;
  const graph = C.buildGraph(DATA);
  const money = (n) => "¥" + n.toFixed(2).replace(/\.00$/, "");
  const $ = (id) => document.getElementById(id);
  const weekday = (iso) => "周" + "日一二三四五六"[new Date(iso + "T00:00:00Z").getUTCDay()];

  const byId = new Map(DATA.stations.map((s) => [s.id, s]));
  const byName = new Map();
  DATA.stations.forEach((s) => {
    if (!byName.has(s.name)) byName.set(s.name, []);
    byName.get(s.name).push(s);
  });
  const allNames = Array.from(byName.keys());

  const state = {
    from: null, to: null,
    fares: [], monthly: null, plans: [], monthlyRows: null, bestKey: null
  };

  // ---- station autocomplete ------------------------------------------------
  function setupPicker(inputId, listId, key) {
    const input = $(inputId);
    const box = $(listId);
    let options = [];
    let active = 0;

    function close() { box.hidden = true; box.textContent = ""; }
    function choose(item) {
      state[key] = item;
      input.value = item.name + (item.lines.length > 1 ? "（" + item.lines.map((l) => "L" + l).join("/") + "）" : "");
      close();
      recalc();
    }
    function render(list) {
      if (!list.length) { close(); return; }
      options = list;
      active = 0;
      box.textContent = "";
      list.slice(0, 40).forEach((s, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = i === 0 ? "active" : "";
        b.textContent = s.name;
        const span = document.createElement("span");
        span.className = "lines";
        span.textContent = s.lines.map((l) => (l === "PJ" ? "浦江线" : l + "号线")).join(" / ");
        b.appendChild(span);
        b.addEventListener("mousedown", (e) => { e.preventDefault(); choose(s); });
        box.appendChild(b);
      });
      box.hidden = false;
    }
    function search(q) {
      q = q.trim();
      if (!q) { render([]); return; }
      const exact = byName.get(q) || [];
      const starts = allNames.filter((n) => n.startsWith(q) && n !== q);
      const contains = allNames.filter((n) => n.includes(q) && !n.startsWith(q));
      const picks = [];
      [...exact, ...starts.map((n) => byName.get(n)[0]), ...contains.map((n) => byName.get(n)[0])]
        .forEach((s) => { if (s && !picks.some((x) => x.id === s.id)) picks.push(s); });
      render(picks);
    }
    input.addEventListener("input", () => { state[key] = null; search(input.value); });
    input.addEventListener("focus", () => search(input.value));
    input.addEventListener("blur", () => setTimeout(close, 150));
    input.addEventListener("keydown", (e) => {
      if (box.hidden) return;
      const items = box.querySelectorAll("button");
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!items.length) return;
        items[active].classList.remove("active");
        active = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[active].classList.add("active");
        items[active].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (items[active]) items[active].click();
      } else if (e.key === "Escape") close();
    });
  }
  setupPicker("fromInput", "fromSuggestions", "from");
  setupPicker("toInput", "toSuggestions", "to");

  $("swapBtn").addEventListener("click", () => {
    const f = $("fromInput"), t = $("toInput");
    [f.value, t.value] = [t.value, f.value];
    [state.from, state.to] = [state.to, state.from];
    recalc();
  });
  $("ridesPerDay").addEventListener("change", recalc);

  // ---- calculation ---------------------------------------------------------
  function recalc() {
    const result = $("routeResult");
    if (!state.from || !state.to) {
      result.innerHTML = '<div class="placeholder">请选择入站与出站</div>';
      $("strategyNote").textContent = "先选择路线，再比较各策略全年总支出。";
      $("strategyCards").textContent = "";
      $("recommend").textContent = "";
      $("monthTable").querySelector("tbody").innerHTML = '<tr><td colspan="8" class="placeholder">选择路线后显示</td></tr>';
      $("diagnosis").hidden = true;
      $("planDetail").hidden = true;
      return;
    }
    const sp = C.bestRoute(graph, state.from.id, state.to.id);
    if (!sp) { result.innerHTML = '<div class="placeholder">两站之间暂无连通路径</div>'; return; }
    const fare = sp.fare;
    const ridesPerDay = Number($("ridesPerDay").value);
    const workdays = CAL.WORKDAYS_2027;
    const fares = [];
    workdays.forEach(() => { for (let k = 0; k < ridesPerDay; k++) fares.push(fare); });
    const discount = C.simulateDiscount(fares, (i) => workdays[Math.floor(i / ridesPerDay)].m);
    const plans = C.PASSES.map((tier) => C.planPasses(workdays, ridesPerDay, fare, tier, discount));
    const allCosts = [
      { key: "full", name: "原价（无优惠）", total: C.money(fares.length * fare), icon: "" },
      { key: "discount", name: "满90后9折", total: discount.total, icon: "" },
      ...plans.map((p) => ({ key: p.tier.key, name: p.tier.rides + "次计次票", total: p.total, icon: "" }))
    ];
    const cheapest = allCosts.reduce((a, b) => (b.total < a.total ? b : a));
    state.fares = fares; state.monthly = discount; state.plans = plans;
    state.monthlyRows = C.monthlyStrategyCosts(workdays, ridesPerDay, fare, discount, plans);
    state.bestKey = cheapest.key;

    const lineNames = sp.path.map((p) => (p.line === "PJ" ? "浦江线" : p.line + "号线"));
    const routeNames = [state.from.name, ...sp.path.map((p) => byId.get(p.station).name)];
    const shownLines = [...new Set(lineNames)].join(" → ");
    const transferText = sp.transfers === 0 ? "直达" : sp.transfers + " 次换乘";
    const extra = sp.shortestKm !== undefined && sp.km > sp.shortestKm + 0.01
      ? '（比最短路径多 ' + (sp.km - sp.shortestKm).toFixed(1) + ' km，但同为 ' + money(fare) + ' 且少换乘）'
      : '（最短路径）';
    result.innerHTML =
      '<div class="fare-line"><span class="fare-value">' + money(fare) + '</span><span class="fare-unit">单程 · 估算票价</span></div>' +
      '<dl class="kv"><dt>里程</dt><dd>' + sp.km.toFixed(1) + ' km' + extra + '</dd>' +
      '<dt>换乘</dt><dd>' + transferText + ' · ' + sp.hops + ' 区间</dd>' +
      '<dt>线路</dt><dd>' + shownLines + '</dd>' +
      '<dt>路径</dt><dd>' + state.from.name + ' → ' + state.to.name + '</dd></dl>' +
      '<div class="route-path">' + (routeNames.length > 8 ? routeNames.slice(0, 4).join(" → ") + " → … → " + routeNames.slice(-3).join(" → ") : routeNames.join(" → ")) + '</div>';
    $("strategyNote").textContent = "按 2027 年 " + CAL.WORKDAY_COUNTS_2027.reduce((a, b) => a + b, 0) + " 个工作日 · 每天 " + ridesPerDay + " 次 · 共 " + fares.length + " 次通勤计算。";

    $("strategyCards").innerHTML = allCosts.map((c) => {
      const best = c.key === cheapest.key;
      const save = C.money(C.money(fares.length * fare) - c.total);
      return '<div class="card' + (best ? ' best' : '') + '">' +
        '<div class="card-name">' + c.name + (best ? '<span class="tag">最省</span>' : '') + '</div>' +
        '<div class="card-price">' + money(c.total) + '</div>' +
        '<div class="card-save">' + (save > 0 ? '省 ' + money(save) : (save === 0 ? '同原价' : '多花 ' + money(-save))) + '</div>' +
        '<div class="card-sub">' + (c.key === "full" ? "基准" :
          c.key === "discount" ? "月内满90后9折" :
          "激活 " + plans.find((p) => p.tier.key === c.key).packageCount + " 张") + '</div></div>';
    }).join("");

    const bestPlan = plans.find((p) => p.tier.key === cheapest.key);
    if (cheapest.key === "discount") {
      $("recommend").innerHTML = '<strong>结论：</strong>直接用交通卡刷满90后9折最省，全年 <strong>' + money(cheapest.total) + '</strong>，不必购买计次票。';
    } else if (bestPlan) {
      const firstBuy = bestPlan.packages[0];
      $("recommend").innerHTML = '<strong>结论：</strong>购买 <strong>' + bestPlan.tier.rides + '次计次票</strong>（共 ' + bestPlan.packageCount + ' 张，合计 ' + money(bestPlan.packageCount * bestPlan.tier.price) + '）最省，全年总支出 <strong>' + money(bestPlan.total) + '</strong>（购卡 ' + money(bestPlan.packageCount * bestPlan.tier.price) + ' + 零星行程 9 折 ' + money(bestPlan.paygCost) + '），比全程9折省 ' + money(C.money(discount.total - bestPlan.total)) + '。<strong>最佳购买时间：' + firstBuy.bestPurchase + '（' + weekday(firstBuy.bestPurchase) + '）买第一张并当天激活</strong>，之后见下方逐张购买清单。';
    } else {
      $("recommend").innerHTML = '<strong>结论：</strong>原价最省。';
    }

    const bestCol = cheapest.key;
    $("monthTable").querySelector("thead").innerHTML = '<tr><th scope="col">月份</th><th scope="col">工作日</th><th scope="col">原票价</th><th scope="col">满90后9折</th>' +
      C.PASSES.map((p) => '<th scope="col"' + (p.key === bestCol ? ' class="best-col"' : '') + '>' + p.rides + '次票</th>').join("") + '</tr>';
    $("monthTable").querySelector("tbody").innerHTML = state.monthlyRows.map((r) => {
      const cells = [
        '<td>' + r.m + '月</td><td>' + r.workdays + '</td><td>' + money(r.full) + '</td><td>' + money(r.discount) + '</td>'
      ];
      r.plans.forEach((p) => cells.push('<td' + (p.key === bestCol ? ' class="best-col"' : '') + '>' + money(p.cost) + '</td>'));
      return '<tr>' + cells.join("") + '</tr>';
    }).join("") + '<tr><td>全年</td><td>' + CAL.WORKDAY_COUNTS_2027.reduce((a, b) => a + b, 0) + '</td>' +
      allCosts.map((c) => '<td' + (c.key === bestCol ? ' class="best-col"' : '') + '>' + money(c.total) + '</td>').join("") + '</tr>';

    // 策略诊断：解释档位趋同的真实原因（9折均价 vs 单次成本、30天可用次数）
    const diag = C.strategyDiagnosis(workdays, ridesPerDay, fare, discount, plans);
    const tierReasons = diag.tiers.map((t) => {
      const reason = t.status === "unused" ? "30 天内最多坐 " + diag.maxRidesInWindow + " 次，用不完"
        : t.status === "worse" ? "单次 " + money(t.perRide) + " 高于 9 折均价 " + money(diag.avgDiscounted)
        : t.status === "marginal" ? "单次 " + money(t.perRide) + " 仅略低于 9 折均价 " + money(diag.avgDiscounted) + "，全年仅省 " + money(t.saving)
        : t.status === "tie" ? "与 9 折基本持平（全年省 " + money(t.saving) + "）"
        : "全年比 9 折省 " + money(t.saving);
      return "<li>" + t.rides + "次票 · " + money(t.price) + "（单次 " + money(t.perRide) + "）：" + reason + "</li>";
    }).join("");
    $("diagnosis").hidden = false;
    $("diagnosisBody").innerHTML =
      '<p class="muted">本线路单程 ' + money(fare) + '，全年 ' + fares.length + ' 次。满90后9折把平均单次成本压到 <strong>' +
      money(diag.avgDiscounted) + '</strong>；按每个工作日 ' + ridesPerDay + ' 次，一张计次票的 30 天有效期内最多只能坐 <strong>' +
      diag.maxRidesInWindow + '</strong> 次。因此：</p><ul>' + tierReasons + '</ul>' +
      '<p class="muted">月费相同是正常结果：9 折和未购卡的档位都按逐月实际扣费计；只有真正省钱的档位才会买卡，购卡费用按激活月计入。</p>';

    $("planDetail").hidden = !bestPlan || !bestPlan.packages.length;
    if (bestPlan && bestPlan.packages.length) {
      const first = bestPlan.packages[0];
      $("planBody").innerHTML =
        '<p class="buy-timing"><strong>最佳购买时间：' + first.bestPurchase + '（' + weekday(first.bestPurchase) + '）购买，当天立即激活。</strong>' +
        ' 有效期从激活日起算，提前买只会浪费 30 天窗口；官方要求购票后 7 自然日内激活，最早可 ' +
        first.purchaseWindow[0] + ' 起购买。</p>' +
        '<p class="muted">同一 ID 同时只能持有一张，用完这张再买下一张。每张覆盖 ' + bestPlan.tier.rides + ' 次乘车，' +
        '激活后 30 个自然日内有效；未覆盖的零星行程仍按满90后9折计价。购卡渠道：Metro大都会 / 上海交通卡 / 随申行 App。</p>' +
        '<ol class="buy-list">' + bestPlan.packages.map((p, i) =>
          '<li><strong>第 ' + (i + 1) + ' 张</strong>：' + p.bestPurchase + '（' + weekday(p.bestPurchase) + '）购买并激活 → ' +
          p.expires + ' 到期，覆盖 ' + p.rides + ' 次 · ' + money(p.price) +
          '<span class="buy-window">可购买窗口 ' + p.purchaseWindow[0] + ' ~ ' + p.purchaseWindow[1] + '</span></li>').join("") + '</ol>';
    }
  }

  $("genInfo").textContent = "站点数据快照 " + DATA.meta.asOf + " · 共 " + DATA.stations.length + " 站";
})();

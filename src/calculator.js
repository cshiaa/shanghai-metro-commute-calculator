/* Shanghai metro commute calculator — official-rule engine.
   All money values are in CNY yuan. Pure functions; no DOM. */
(function (root) {
  "use strict";

  // Official fare segments effective 2026-12-01, derived from the increments
  // 0-4km 3元; then +1元 per 4,4,4,7,7,10,10km; then +1元 per 15km over 50km.
  const FARE_STEPS = [4, 8, 12, 16, 23, 30, 40, 50];
  const FARE_BASE = 3;

  const PASSES = [
    { key: "p35", rides: 35, price: 190 },
    { key: "p45", rides: 45, price: 210 },
    { key: "p60", rides: 60, price: 270 },
    { key: "p90", rides: 90, price: 390 }
  ];
  const PASS_VALID_DAYS = 30;
  const PASS_ACTIVATION_DEADLINE_DAYS = 7; // purchase → manual activation, 自然日
  const DISCOUNT_THRESHOLD = 90;
  const DISCOUNT_RATE = 0.9;
  const RIDES_PER_WORKDAY = 2;

  const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

  /** Fare in yuan for a one-way trip of `km` kilometres. */
  function fareForKm(km) {
    if (!Number.isFinite(km) || km <= 0) throw new Error("km must be a positive number");
    for (let i = 0; i < FARE_STEPS.length; i++) {
      if (km <= FARE_STEPS[i]) return FARE_BASE + i;
    }
    return FARE_BASE + FARE_STEPS.length - 1 + Math.ceil((km - 50) / 15);
  }

  /**
   * Fare-zone limits: the maximum distance that still costs the same as `km`.
   * Used to find same-fare routes that trade a little distance for fewer transfers.
   */
  function fareZoneLimit(km) {
    const fare = fareForKm(km);
    if (fare <= FARE_BASE + FARE_STEPS.length - 1) {
      return FARE_STEPS[fare - FARE_BASE]; // upper edge of this fare bracket
    }
    return 50 + 15 * Math.ceil((km - 50) / 15);
  }

  /** Dijkstra over the station graph; returns {km, hops, path} or null. */
  function shortestPath(graph, fromId, toId) {
    const ids = Object.keys(graph);
    if (!ids.includes(fromId) || !ids.includes(toId)) return null;
    const dist = new Map(ids.map((id) => [id, Infinity]));
    const prev = new Map();
    const hops = new Map(ids.map((id) => [id, 0]));
    dist.set(fromId, 0);
    const visited = new Set();
    while (visited.size < ids.length) {
      let u = null;
      let best = Infinity;
      for (const id of ids) {
        if (!visited.has(id) && dist.get(id) < best) { best = dist.get(id); u = id; }
      }
      if (u === null || u === toId) break;
      visited.add(u);
      for (const e of graph[u]) {
        const alt = dist.get(u) + e.km;
        if (alt < dist.get(e.to)) {
          dist.set(e.to, alt);
          prev.set(e.to, { from: u, line: e.line, km: e.km });
          hops.set(e.to, hops.get(u) + 1);
        }
      }
    }
    if (!Number.isFinite(dist.get(toId))) return null;
    const path = [];
    for (let at = toId; at !== fromId; at = prev.get(at).from) {
      const p = prev.get(at);
      path.push({ station: at, from: p.from, line: p.line, km: p.km });
    }
    path.reverse();
    return { km: dist.get(toId), hops: hops.get(toId), path };
  }

  /**
   * Choose a route within the cheapest fare bracket that minimises transfers,
   * then distance. Returns the same shape as shortestPath plus `transfers`,
   * `shortestKm`, and `fare`. Falls back to the shortest path if no same-fare
   * alternative exists.
   */
  function bestRoute(graph, fromId, toId) {
    const sp = shortestPath(graph, fromId, toId);
    if (!sp) return null;
    const limit = fareZoneLimit(sp.km);
    const ids = Object.keys(graph);
    const INF = Infinity;
    // State: node + incoming line + transfer count. Cost is distance, but the
    // priority is (transfers, distance), so a 0-transfer 11.17km route beats a
    // 2-transfer 10.94km route when both cost the same.
    const dist = new Map();
    const prev = new Map();
    const key = (n, line, t) => n + "|" + line + "|" + t;
    const startKey = key(fromId, "", 0);
    dist.set(startKey, 0);
    for (const e of graph[fromId]) {
      if (e.km > limit) continue;
      const k = key(e.to, e.line, 0);
      dist.set(k, e.km);
      prev.set(k, { from: fromId, line: e.line, km: e.km, prevKey: startKey });
    }
    const queue = [];
    for (const [k, v] of dist) if (k !== startKey) queue.push({ k, t: 0, d: v });
    while (queue.length) {
      queue.sort((a, b) => a.t - b.t || a.d - b.d);
      const cur = queue.shift();
      const parts = cur.k.split("|");
      const node = parts[0], line = parts[1], t = Number(parts[2]);
      if (cur.d > (dist.get(cur.k) ?? INF)) continue;
      for (const e of graph[node]) {
        const nt = t + (e.line === line ? 0 : 1);
        if (nt > 8) continue;
        const nd = cur.d + e.km;
        if (nd > limit) continue;
        const nk = key(e.to, e.line, nt);
        if (nd < (dist.get(nk) ?? INF)) {
          dist.set(nk, nd);
          prev.set(nk, { from: node, line: e.line, km: e.km, prevKey: cur.k });
          queue.push({ k: nk, t: nt, d: nd });
        }
      }
    }
    let pick = null;
    for (const [k, dv] of dist) {
      const parts = k.split("|");
      if (parts[0] !== toId) continue;
      const t = Number(parts[2]);
      if (!pick || t < pick.t || (t === pick.t && dv < pick.d)) pick = { k, t, d: dv };
    }
    if (!pick) return { ...sp, transfers: new Set(sp.path.map((p) => p.line)).size - 1, shortestKm: sp.km, fare: fareForKm(sp.km) };
    const path = [];
    for (let k = pick.k; k && k !== startKey; k = prev.get(k)?.prevKey) {
      const p = prev.get(k);
      if (!p) break;
      path.push({ station: k.split("|")[0], from: p.from, line: p.line, km: p.km });
    }
    path.reverse();
    return {
      km: pick.d, hops: path.length, path, transfers: pick.t,
      shortestKm: sp.km, fare: fareForKm(pick.d)
    };
  }

  /** Build the adjacency map used by shortestPath from the JSON graph. */
  function buildGraph(data) {
    const graph = {};
    for (const s of data.stations) graph[s.id] = [];
    for (const e of data.edges) {
      graph[e.a].push({ to: e.b, line: e.line, km: e.km });
      graph[e.b].push({ to: e.a, line: e.line, km: e.km });
    }
    return graph;
  }

  /**
   * Month-by-month 满90后9折 simulation. `fares` is the ordered list of fares.
   * Rule: cumulative spend reaching/exceeding 90元 in a calendar month makes
   * only SUBSEQUENT rides 9折; the trigger ride is full price; resets monthly.
   */
  function simulateDiscount(fares, monthOfRide) {
    const monthly = new Map();
    let total = 0;
    const charges = [];
    fares.forEach((fare, i) => {
      const m = monthOfRide(i);
      const st = monthly.get(m) || { rides: 0, original: 0, paid: 0, discountedRides: 0, firstDiscountIndex: null };
      const charged = st.original >= DISCOUNT_THRESHOLD ? money(fare * DISCOUNT_RATE) : fare;
      st.rides++;
      st.original += fare;
      st.paid = money(st.paid + charged);
      if (charged < fare) {
        st.discountedRides++;
        if (st.firstDiscountIndex === null) st.firstDiscountIndex = i;
      }
      monthly.set(m, st);
      charges.push(charged);
      total = money(total + charged);
    });
    return { total: money(total), monthly: Object.fromEntries(monthly), charges };
  }

  /** UTC midnight ms for an ISO date string. */
  const isoToMs = (s) => {
    const ms = Date.parse(s + "T00:00:00Z");
    if (!Number.isFinite(ms)) throw new Error("invalid ISO date: " + s);
    return ms;
  };
  const msToIso = (ms) => new Date(ms).toISOString().slice(0, 10);
  const DAY_MS = 86400000;

  /**
   * Best time to buy a 计次票. Validity starts at activation and an unused
   * package must be activated within 7 自然日 of purchase, so buying on the
   * activation day itself is optimal — it maximises the 30-day window and
   * never leaves an idle package. Returns the full purchase/activation window
   * plus the validity expiry (30 自然日 including the activation day).
   */
  function purchaseWindow(activateDate) {
    const a = isoToMs(activateDate);
    return {
      activate: activateDate,
      bestPurchase: activateDate,
      earliestPurchase: msToIso(a - (PASS_ACTIVATION_DEADLINE_DAYS - 1) * DAY_MS),
      latestPurchase: activateDate,
      expires: msToIso(a + (PASS_VALID_DAYS - 1) * DAY_MS)
    };
  }

  /** All official 计次票 tiers, with cost per ride and break-even ride count. */
  function passEconomics(fare) {
    return PASSES.map((p) => ({
      ...p,
      perRide: money(p.price / p.rides),
      breakEvenRides: Math.ceil(p.price / fare),
      savingPerRide: money(fare - p.price / p.rides),
      validDays: PASS_VALID_DAYS
    }));
  }

  /**
   * Optimal minimal-cost cover of workday rides with official 计次票 packages.
   * Each package activates on a workday, covers [activation, activation+29
   * calendar days], holds up to `rides` trips; its rides cannot combine with
   * the 9折. Only packages that actually save money versus 9折 pay-as-you-go
   * are kept; the remaining rides use the 满90 discount normally.
   */
  function planPasses(workdays, ridesPerDay, fare, tier, discountPlan) {
    if (!tier) return null;
    const rides = [];
    workdays.forEach((day) => {
      for (let k = 0; k < ridesPerDay; k++) rides.push({ date: day.d, month: day.m });
    });
    const dayMs = 86400000;
    const t = (d) => Date.parse(d + "T00:00:00Z");
    const ends = workdays.map((w) => t(w.d) + (PASS_VALID_DAYS - 1) * dayMs);

    // dp[i] = minimum remaining cost from workday index i onward.
    // Approximation: monthly-90元 progress is taken from the all-payg simulation,
    // so removing pass-covered rides may shift the 9折 trigger slightly.
    const n = workdays.length;
    const dp = new Array(n + 1).fill(0);
    const choice = new Array(n).fill(null);
    for (let i = n - 1; i >= 0; i--) {
      // Option A: pay this workday's rides pay-as-you-go, then continue.
      const dayCost = discountPlan.charges[i * ridesPerDay] !== undefined
        ? discountPlan.charges.slice(i * ridesPerDay, (i + 1) * ridesPerDay).reduce((a, b) => a + b, 0)
        : ridesPerDay * fare;
      let best = money(dayCost + dp[i + 1]);
      let bestChoice = null;
      // option B: activate a package today; it covers the next `tier.rides`
      // rides within its 30-自然日 window.
      const end = ends[i];
      const available = [];
      for (let idx = i * ridesPerDay; idx < rides.length && t(rides[idx].date) <= end; idx++) {
        available.push(idx);
      }
      if (available.length >= tier.rides) {
        const picks = available.slice(0, tier.rides);
        const paygForPicks = picks.reduce((s, idx) => s + discountPlan.charges[idx], 0);
        if (paygForPicks > tier.price) {
          const lastIdx = picks[picks.length - 1];
          const lastDayIdx = Math.floor(lastIdx / ridesPerDay);
          const partial = (lastDayIdx + 1) * ridesPerDay - 1 - lastIdx; // rides later that workday still payg
          let partialCost = 0;
          for (let k = lastIdx + 1; k <= partial + lastIdx; k++) partialCost += discountPlan.charges[k];
          const candidate = tier.price + partialCost + dp[lastDayIdx + 1];
          if (candidate < best) {
            best = candidate;
            bestChoice = { activate: workdays[i].d, picks, endIdx: lastDayIdx + 1 };
          }
        }
      }
      dp[i] = best;
      choice[i] = bestChoice;
    }
    const chosen = [];
    const covered = new Set();
    let i = 0;
    while (i < n) {
      const c = choice[i];
      if (c) {
        c.picks.forEach((idx) => covered.add(idx));
        const start = t(c.activate);
        const win = purchaseWindow(c.activate);
        chosen.push({
          activate: c.activate,
          expires: win.expires,
          bestPurchase: win.bestPurchase,
          purchaseWindow: [win.earliestPurchase, win.latestPurchase],
          rides: tier.rides,
          price: tier.price
        });
        i = c.endIdx;
      } else i++;
    }
    const remaining = rides.filter((r, idx) => !covered.has(idx));
    const payg = simulateDiscount(remaining.map(() => fare), (idx) => remaining[idx].month);
    const passCost = chosen.length * tier.price;
    return {
      tier,
      packages: chosen,
      packageCount: chosen.length,
      coveredRides: covered.size,
      _coveredSet: covered,
      paygCost: payg.total,
      total: money(passCost + payg.total),
      paygMonthly: payg.monthly,
      netVsFullDiscount: money(discountPlan.total - (passCost + payg.total))
    };
  }

  /** Per-month cost attribution for every strategy (pass cost → activation month). */
  function monthlyStrategyCosts(workdays, ridesPerDay, fare, discount, plans) {
    const months = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, workdays: 0, rides: 0 }));
    workdays.forEach((w) => {
      months[w.m - 1].workdays++;
      months[w.m - 1].rides += ridesPerDay;
    });
    // Simulate the pay-as-you-go residual AFTER pass-covered rides are removed:
    // removing rides changes when each month crosses the 90元 threshold.
    const plansWithResidual = plans.map((p) => {
      const residualFares = [];
      const residualMonths = [];
      let idx = 0;
      workdays.forEach((w) => {
        for (let k = 0; k < ridesPerDay; k++) {
          if (!p._coveredSet || !p._coveredSet.has(idx)) {
            residualFares.push(fare);
            residualMonths.push(w.m);
          }
          idx++;
        }
      });
      return { plan: p, residual: simulateDiscount(residualFares, (i) => residualMonths[i]) };
    });
    return months.map((row) => {
      const payg = discount.monthly[row.m] || { paid: 0 };
      return {
        ...row,
        full: money(row.rides * fare),
        discount: money(payg.paid),
        plans: plansWithResidual.map(({ plan, residual }) => ({
          key: plan.tier.key,
          cost: money(
            (residual.monthly[row.m] || { paid: 0 }).paid +
            plan.packages.filter((pk) => Number(pk.activate.slice(5, 7)) === row.m)
              .reduce((s, pk) => s + pk.price, 0)
          )
        }))
      };
    });
  }

  /**
   * Explain why a pass tier ties with or loses to 满90后9折. Pure data for the UI.
   * avgDiscounted = 9折后的平均单次成本；maxRidesInWindow = 30个自然日内
   * 按当前通勤频率最多能坐多少次（决定 60/90 次票是否用得完）。
   */
  function strategyDiagnosis(workdays, ridesPerDay, fare, discount, plans) {
    const rideCount = workdays.length * ridesPerDay;
    const avgDiscounted = rideCount > 0 ? money(discount.total / rideCount) : fare;
    let maxRidesInWindow = 0;
    workdays.forEach((w) => {
      const start = isoToMs(w.d);
      const end = start + (PASS_VALID_DAYS - 1) * DAY_MS;
      let rides = 0;
      workdays.forEach((x) => {
        const t = isoToMs(x.d);
        if (t >= start && t <= end) rides += ridesPerDay;
      });
      if (rides > maxRidesInWindow) maxRidesInWindow = rides;
    });
    const tiers = PASSES.map((tier) => {
      const plan = plans.find((p) => p.tier && p.tier.key === tier.key);
      const perRide = money(tier.price / tier.rides);
      const saving = plan ? money(discount.total - plan.total) : 0;
      let status;
      if (tier.rides > maxRidesInWindow) status = "unused";       // 30天内坐不完
      else if (perRide > avgDiscounted) status = "worse";         // 单次比9折贵
      else if (saving <= 0) status = "tie";                        // 有竞争力但本线路没省到
      else if (saving < fare) status = "marginal";                 // 全年只省个位数
      else status = "worth";                                       // 明显划算
      return { key: tier.key, rides: tier.rides, price: tier.price, perRide, saving, status };
    });
    return { avgDiscounted: money(avgDiscounted), maxRidesInWindow, tiers };
  }

  const api = {
    FARE_STEPS, FARE_BASE, PASSES, PASS_VALID_DAYS, PASS_ACTIVATION_DEADLINE_DAYS,
    DISCOUNT_THRESHOLD, DISCOUNT_RATE, RIDES_PER_WORKDAY, money, fareForKm, fareZoneLimit,
    shortestPath, bestRoute, buildGraph, simulateDiscount, purchaseWindow, passEconomics,
    planPasses, monthlyStrategyCosts, strategyDiagnosis
  };
  root.MetroCalc = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);

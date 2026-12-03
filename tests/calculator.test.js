/* Test-first suite for the calculator engine. Run with Node's built-in test runner.
   node --test tests/*.test.js */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
function load(file) {
  const context = { module: { exports: {} } };
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), "utf8"), context, { filename: file });
  return context;
}

const calc = load("src/calculator.js").module.exports;
const cal = load("src/calendar.js");
const WORKDAYS = cal.MetroCalendar.WORKDAYS_2027;
const graphData = JSON.parse(fs.readFileSync(path.join(ROOT, "data/shanghai-metro.json"), "utf8"));

test("fare brackets match the official 2026-12-01 segment table", () => {
  const cases = [[4, 3], [4.01, 4], [8, 4], [8.01, 5], [12, 5], [12.01, 6], [16, 6],
    [16.01, 7], [23, 7], [23.01, 8], [30, 8], [30.01, 9], [40, 9], [40.01, 10],
    [50, 10], [50.01, 11], [65, 11], [65.01, 12], [80, 12], [80.01, 13]];
  for (const [km, expected] of cases) assert.equal(calc.fareForKm(km), expected, `km=${km}`);
  assert.throws(() => calc.fareForKm(0), /positive/);
});

test("shortest path finds the real station graph and distance", () => {
  const graph = calc.buildGraph(graphData);
  assert.equal(graphData.stations.length, 415);
  assert.equal(graphData.edges.length, 505);
  const byName = (n) => graphData.stations.find((s) => s.name === n).id;
  const r = calc.shortestPath(graph, byName("莘庄"), byName("人民广场"));
  assert.ok(r && r.km > 0);
  assert.equal(r.path.length, r.hops);
  assert.equal(r.path[0].from, byName("莘庄"));
  assert.equal(r.path[r.path.length - 1].station, byName("人民广场"));
  assert.equal(calc.shortestPath(graph, "NOPE", byName("人民广场")), null);
});

test("bestRoute prefers fewer transfers inside the same fare zone", () => {
  const graph = calc.buildGraph(graphData);
  const byName = (n) => graphData.stations.find((s) => s.name === n).id;
  const sp = calc.shortestPath(graph, byName("真如"), byName("陆家嘴"));
  const r = calc.bestRoute(graph, byName("真如"), byName("陆家嘴"));
  assert.equal(calc.fareForKm(sp.km), 5);
  assert.equal(r.fare, sp.fare ?? calc.fareForKm(sp.km)); // 同票价区间
  assert.equal(r.transfers, 0);                          // 14号线直达
  assert.deepEqual([...new Set(r.path.map((p) => p.line))], ["14"]);
  assert.ok(r.km > sp.km);                               // 多走一点路换零换乘
  assert.ok(Math.abs(r.shortestKm - sp.km) < 1e-9);
  // 非同价区间时不牺牲票价：莘庄→人民广场 1号线直达同样最优
  const r2 = calc.bestRoute(graph, byName("莘庄"), byName("人民广场"));
  assert.equal(r2.transfers, 0);
  assert.deepEqual([...new Set(r2.path.map((p) => p.line))], ["1"]);
  assert.equal(r2.fare, calc.fareForKm(r2.km));
});

test("fareZoneLimit maps each bracket to its upper edge", () => {
  assert.equal(calc.fareZoneLimit(5), 8);
  assert.equal(calc.fareZoneLimit(4), 4);
  assert.equal(calc.fareZoneLimit(17), 23);
  assert.equal(calc.fareZoneLimit(55), 65);
});

test("calendar: 248 workdays and per-month official counts", () => {
  const expected = [21, 15, 23, 21, 19, 21, 22, 22, 22, 17, 22, 23];
  assert.equal(WORKDAYS.length, 248);
  for (let m = 1; m <= 12; m++) assert.equal(WORKDAYS.filter((x) => x.m === m).length, expected[m - 1]);
  assert.ok(WORKDAYS.some((x) => x.d === "2027-01-31")); // 周日调休上班
  assert.ok(!WORKDAYS.some((x) => x.d === "2027-02-08")); // 春节假期
});

test("满90: full price until 90 reached, then subsequent rides 9折, resets monthly", () => {
  // 10 rides of 10元 in one month: after 9 rides (90元), the 10th is 9元.
  const fares = Array(10).fill(10);
  const r = calc.simulateDiscount(fares, () => 1);
  assert.equal(r.total, 99);
  assert.equal(r.monthly[1].discountedRides, 1);
  assert.equal(r.monthly[1].firstDiscountIndex, 9);
  // Reset next month: month 2 starts full price again.
  const fares2 = [...Array(10).fill(10), ...Array(10).fill(10)];
  const r2 = calc.simulateDiscount(fares2, (i) => (i < 10 ? 1 : 2));
  assert.equal(r2.total, 198);
  assert.equal(r2.monthly[2].discountedRides, 1);
});

test("pass tiers: official values, break-even ride counts", () => {
  const p = calc.passEconomics(6);
  assert.equal(p.map((x) => x.rides).join(","), "35,45,60,90");
  assert.equal(p.map((x) => x.price).join(","), "190,210,270,390");
  assert.equal(p[0].breakEvenRides, Math.ceil(190 / 6)); // 32
  assert.equal(p[3].perRide, 4.33);
});

test("30-day pass plan: packages activate on workdays and never exceed tier rides", () => {
  const tier = calc.PASSES[1]; // 45 rides / 210元
  const all = calc.simulateDiscount(WORKDAYS.flatMap(() => [6, 6]), (i) => WORKDAYS[Math.floor(i / 2)].m);
  const plan = calc.planPasses(WORKDAYS, 2, 6, tier, all);
  assert.ok(plan.packageCount > 0);
  assert.equal(plan.coveredRides, plan.packageCount * tier.rides);
  assert.ok(plan.coveredRides + plan.paygMonthly && Object.keys(plan.paygMonthly).length <= 12);
  assert.ok(plan.total > 0 && plan.total < all.total * 1.5);
  for (const p of plan.packages) {
    const d1 = new Date(p.activate + "T00:00:00Z");
    const d2 = new Date(p.expires + "T00:00:00Z");
    assert.equal((d2 - d1) / 86400000, 29); // activation + 30 自然日
  }
  // pay-as-you-go residual can only use the monthly 9折 discount.
  const residualRides = 248 * 2 - plan.coveredRides;
  assert.ok(residualRides >= 0);
});

test("purchase window: best time to buy is the activation day (validity starts there)", () => {
  const w = calc.purchaseWindow("2027-01-04");
  assert.equal(w.bestPurchase, "2027-01-04");
  assert.equal(w.activate, "2027-01-04");
  assert.equal(w.expires, "2027-02-02"); // activate + 30 自然日
  assert.equal(w.earliestPurchase, "2026-12-29"); // 激活日前 6 天，购买后 7 自然日内激活
  assert.equal(w.latestPurchase, "2027-01-04"); // 迟于激活日就无法在最优日激活
  // 提前购买不能超过 7 天；激活 Window 不受购买日影响
  const w2 = calc.purchaseWindow("2027-12-31");
  assert.equal(w2.earliestPurchase, "2027-12-25");
  assert.equal(w2.expires, "2028-01-29"); // 跨年
  assert.throws(() => calc.purchaseWindow("not-a-date"));
});

test("plan packages carry a best purchase date that equals activation and never overlaps earlier ones", () => {
  const fare = 7;
  const all = calc.simulateDiscount(WORKDAYS.flatMap(() => [fare, fare]), (i) => WORKDAYS[Math.floor(i / 2)].m);
  const plan = calc.planPasses(WORKDAYS, 2, fare, calc.PASSES[0], all);
  assert.ok(plan.packageCount > 1);
  for (const p of plan.packages) {
    assert.equal(p.bestPurchase, p.activate);
    assert.equal(p.purchaseWindow[0], calc.purchaseWindow(p.activate).earliestPurchase);
    assert.ok(p.bestPurchase <= p.activate);
  }
  // 购买/激活日严格递增：上一张用完后才买下一张（同一 ID 同时仅持一张）
  for (let i = 1; i < plan.packages.length; i++) {
    assert.ok(plan.packages[i].bestPurchase > plan.packages[i - 1].bestPurchase);
  }
  // 第一张的最佳购买日 = 全年首个方案起始日
  assert.equal(plan.packages[0].bestPurchase, WORKDAYS[0].d);
});

test("strategy diagnosis explains tied/higher pass tiers with real numbers", () => {
  // 真如→陆家嘴: 10.9km, 单程¥5. 90元9折后均价¥4.72；30天最多46次，60/90次票用不完。
  const fare = 5, rpd = 2;
  const allFares = WORKDAYS.flatMap(() => [fare, fare]);
  const discount = calc.simulateDiscount(allFares, (i) => WORKDAYS[Math.floor(i / rpd)].m);
  const plans = calc.PASSES.map((p) => calc.planPasses(WORKDAYS, rpd, fare, p, discount));
  const d = calc.strategyDiagnosis(WORKDAYS, rpd, fare, discount, plans);
  assert.equal(d.avgDiscounted, 4.72);
  assert.equal(d.maxRidesInWindow, 46);
  const p35 = d.tiers.find((t) => t.key === "p35");
  const p45 = d.tiers.find((t) => t.key === "p45");
  const p60 = d.tiers.find((t) => t.key === "p60");
  assert.equal(p35.status, "worse");       // ¥5.43/次 > ¥4.72 9折均价
  assert.equal(p45.status, "marginal");    // ¥4.67/次，仅省¥1
  assert.equal(p60.status, "unused");      // 30天最多46次，60次用不完
});

test("strategy diagnosis: cheap fare 3元 makes 35次票 worse than 9折", () => {
  const fare = 3, rpd = 2;
  const all = WORKDAYS.flatMap(() => [fare, fare]);
  const discount = calc.simulateDiscount(all, (i) => WORKDAYS[Math.floor(i / rpd)].m);
  const plans = calc.PASSES.map((p) => calc.planPasses(WORKDAYS, rpd, fare, p, discount));
  const d = calc.strategyDiagnosis(WORKDAYS, rpd, fare, discount, plans);
  assert.equal(d.avgDiscounted, 2.92); // 3元×496次，满90后9折后均价
  assert.equal(d.tiers.find((t) => t.key === "p35").status, "worse"); // ¥5.43 > ¥2.84
});

test("full-year comparison: typical fare 6元, 496 rides", () => {
  const fare = 6;
  const all = calc.simulateDiscount(WORKDAYS.flatMap(() => [fare, fare]), (i) => WORKDAYS[Math.floor(i / 2)].m);
  // 6元 × ~22 working days × 2 = ~264元/month, crossing 90元 after 15 rides.
  assert.ok(all.total > 0 && all.total < 248 * 2 * 6);
  const plans = calc.PASSES.map((p) => calc.planPasses(WORKDAYS, 2, fare, p, all));
  for (const p of plans) assert.ok(p.total > 0 && p.total <= all.total);
});

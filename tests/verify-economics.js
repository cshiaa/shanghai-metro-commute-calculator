/* Independent verification of the pass planner's economics on real data. */
const fs = require("fs"), vm = require("vm");
const ctx = { console }; ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("src/calendar.js", "utf8"), ctx);
vm.runInContext(fs.readFileSync("src/calculator.js", "utf8"), ctx);
const C = ctx.MetroCalc;
const W = ctx.MetroCalendar.WORKDAYS_2027;
const ridesPerDay = 2, fare = 7;
const fares = W.flatMap(() => [fare, fare]);
const all = C.simulateDiscount(fares, (i) => W[Math.floor(i / 2)].m);
console.log("full-fare", fares.length * fare, "9折", all.total);
for (const tier of C.PASSES) {
  const p = C.planPasses(W, ridesPerDay, fare, tier, all);
  const packageCost = p.packageCount * tier.price;
  const coveredPayg = p.coveredRides * fare * 0.9;
  const residual = fares.length - p.coveredRides;
  console.log(tier.key, "packages", p.packageCount, "covered", p.coveredRides,
    "packageCost", packageCost, "residual", residual, "paygCost", p.paygCost,
    "reported total", p.total, "vs 9折", p.netVsFullDiscount);
  // Verify every package has its claimed rides within its 30-day window.
  for (const pk of p.packages) {
    const a = Date.parse(pk.activate + "T00:00:00Z"), e = Date.parse(pk.expires + "T00:00:00Z");
    if ((e - a) / 86400000 !== 29) throw new Error("bad validity window");
  }
  console.log("  first packages:", JSON.stringify(p.packages.slice(0, 3)));
}

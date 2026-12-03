# Shanghai Metro (上海地铁) fare calculation & 2026/2027 discount policy

Research date: 2026-12-03. Purpose: inputs for a commuter-cost calculator web app.

All primary-source claims below are traced to official sites: 上海地铁 (`service.shmetro.com`), 国务院 (`gov.cn`), 国家发改委 (`ndrc.gov.cn`) and 中国政府网 (`gov.cn`). Secondary interpretation is explicitly labeled. Where a numeric rule is *derived* from an official wording (rather than stated in a table), it is labeled "derived".

---

## 1. Current fare-by-distance rules

### 1.1 Old mechanism — in force until 2026-11-30 (approx. 21 years, since 2005-09)

From the official 上海地铁 "路径与票价查询" page (snippet indexed from `https://service.shmetro.com/cphc/index.htm`):

> "轨道交通实行按里程计价的多级票价，0~6公里3元，6公里之后每10公里增加1元；票价计算采用最短路径"

| Distance | Fare |
|---|---|
| 0–6 km | 3 元 |
| >6–16 km | 4 元 |
| >16–26 km | 5 元 |
| >26–36 km | 6 元 |
| ... | +1 元 per further 10 km |

Special case: on 5号线, journeys entirely within that line remain 1 元 cheaper than the network fare table; cross-line journeys use the network calculation. [S5]

The change was described as "上海地铁票价机制时隔21年或迎来调整" — current mechanism set in 2005-09; hearing held 2026-09-07. [S10, secondary]

### 1.2 New mechanism — effective 2026-12-01 (PRIMARY)

Official 申通地铁集团 announcements, published 2026-11-23:

- [S1] `https://service.shmetro.com/yygg/5747.htm` — "最新票价及配套优惠措施12月1日全面实施 | 11月26日开售轨道交通计次票" (source: 本站编辑, 2026-11-23 16:56:43)
- [S2] `https://service.shmetro.com/yygg/5750.htm` — "申通地铁集团关于优化轨道交通票价机制的配套优惠措施" (2026-11-23 17:20:04)

Exact official wording (identical in both):

> "票价调整后，实行按里程计价的多级票价，起乘价3元，起乘间距为0-4公里；后续4、4、4、7、7、10、10公里加1元，以及50公里以上每15公里加1元。市域线票价保持不变。"

Scope: applies to all 轨道交通 **except** 磁浮线, 金山铁路, 市域机场线 and future 市域线 (the hearing scope notice [S7]).

**Fare table (derived from the official segment list — boundaries are cumulative sums of the stated increments):**

| Distance interval | Fare |
|---|---|
| 0–4 km | 3 元 |
| >4–8 km | 4 元 |
| >8–12 km | 5 元 |
| >12–16 km | 6 元 |
| >16–23 km | 7 元 |
| >23–30 km | 8 元 |
| >30–40 km | 9 元 |
| >40–50 km | 10 元 |
| >50–65 km | 11 元 |
| >65–80 km | 12 元 |
| ... | +1 元 per further 15 km beyond 50 km |

Note: the official text says "50公里以上每15公里加1元"; the table above treats the 40–50 km block as the last +1 before the 15-km steps. This is the natural reading of the cumulative segments; verify against the official 票价查询 app [S8] at the boundaries (40/50/65 km) before shipping exact boundary values.

**Effective date: 2026-12-01.** No earlier 2025/2026 fare change; the 2026 change is the first in 21 years. [S1][S10]

The adopted segments differ from the hearing "方案一" (which had 4、4、4、7、7、7、10、10、10 km and "67公里以上每15公里加1元") — final policy shortened the 10-km steps and lowered the long-distance threshold to 50 km. [S1 vs S10, secondary comparison]

Also effective 2026-12-01: 一日票 adjusted to 24 元, 三日票 to 60 元. [S1]

---

## 2. "满90打9折，次月重新计算" — real, active policy (not hypothetical)

**Primary source:** [S2] `https://service.shmetro.com/yygg/5750.htm` (申通地铁集团, 2026-11-23); also [S1]. Exact wording:

> "在一个自然月中，乘坐轨道交通（含市域线，不含磁浮线、金山铁路）累计满90元，给予后续票价9折优惠。满额优惠持续至该自然月结束为止，下一自然月重新计算当月累计消费金额。"

- **Threshold:** 90 元 accumulated spending in one 自然月 (calendar month).
- **Mechanism:** after reaching 90 元, subsequent metro fares are 9折 (10% off).
- **Applies to metro fares?** Yes — explicitly 轨道交通 including 市域线; excludes 磁浮线 and 金山铁路.
- **Monthly reset?** Yes — "下一自然月重新计算当月累计消费金额"; the discount ends at the month boundary.
- **Payment-channel rule:** the cumulative total is tracked per payment channel (entity card or QR code); info does not carry across channels. Eligible channels: 实体公共交通卡, 银行卡, 数字人民币硬钱包; QR: Metro大都会乘车码, 上海公共交通乘车码, 随申码 (other codes not supported). [S2]
- **Effective date:** 2026-12-01. [S1][S2]
- **Not combinable with 计次票 spending/points:** 计次票 purchases neither generate 满额优惠 progress nor enjoy the 9折. [S2][S3]

Verdict for the app: the user's "满90打9折，次月重新计算" is an **existing** rule effective 2026-12-01, not a hypothetical 2027 rule.

---

## 3. 地铁次卡 / 计次票 — real product, but tiers differ from the hypothesis

**Primary sources:** [S1], [S2] and detailed rules [S3] `https://service.shmetro.com/wzsywt/5744.htm` (电子版, 2026-11-23), [S4] `https://service.shmetro.com/wzsywt/5745.htm` (实体银联卡版).

- Official product name: 轨道交通计次票. Sales start **2026-11-26**, usable from **2026-12-01**.
- **Actual tiers:** 35次/190元, 45次/210元, 60次/270元, 90次/390元. There is **no 20/40/60次** product. (A separate 市域计次票 for 市域机场线 is 20次 per package at 7折 of the normal fare, min 3元/次 — distinct product.) [S2]
- **Validity rule:** "自激活日及之后30个自然日运营时段内有效" — 30 calendar days counted from the activation day, spanning month boundaries. The user's phrasing "30天不分月份" is directionally right but not the official wording; use "30个自然日" in the app UI.
- Manual activation required within **7 自然日** of purchase, else automatic refund.
- **Purchase channels:** electronic QR via Metro大都会App, 上海交通卡App, 随申行App; physical UnionPay card via Metro大都会App / 云闪付App (physical cards also sold at ICBC 上海市分行 outlets). Real-name: 1 person / 1 code / 1 device, non-transferable, one active package per ID (can repurchase after full use), max 3 refunds per calendar year, 1-year trial then review.
- Not combinable with 满额优惠 or 公交/地铁换乘优惠; combinable with P+R parking discount and 市域计次票. [S2][S3][S4]

**Developer assumptions required if modeling a hypothetical 20/40/60次 product:** none should be invented — implement the official 35/45/60/90 tiers. If a product spec insists on 20/40/60, treat it as non-official and make the tiers configurable, noting no primary source supports them.

---

## 4. 2027 calendar — working days per month (official holiday schedule published)

**Primary source:** 国务院办公厅关于2027年部分节假日安排的通知, 国办发明电〔2026〕10号, dated 2026-11-05, [S6] `https://www.gov.cn/zhengce/content/202611/content_7085101.htm`. The notice is published (contrary to a "not yet published" hypothesis). It also encourages 带薪年休假 错峰出行.

Official arrangement:

| Holiday | Off days | Makeup workdays |
|---|---|---|
| 元旦 | 1/1(周五)–1/3(周日), 3天 | — |
| 春节 | 2/5(除夕,周五)–2/13(周六), 9天 | 1/31(周日), 2/14(周日) |
| 清明 | 4/3(周六)–4/5(周一), 3天 | — |
| 劳动节 | 5/1(周六)–5/5(周三), 5天 | 5/8(周六) |
| 端午 | 6/9(周三), 1天 | — |
| 中秋 | 9/15(周三), 1天 | — |
| 国庆 | 10/1(周五)–10/7(周四), 7天 | 9/26(周日), 10/9(周六) |

**Working days per month = Mon–Fri count minus weekday off-days plus weekend makeup days** (computed and verified with Python; no overlap in the off/makeup sets):

| Month | Working days |
|---|---|
| 1月 | 21 |
| 2月 | 15 |
| 3月 | 23 |
| 4月 | 21 |
| 5月 | 19 |
| 6月 | 21 |
| 7月 | 22 |
| 8月 | 22 |
| 9月 | 22 |
| 10月 | 17 |
| 11月 | 22 |
| 12月 | 23 |
| **全年** | **248** |

Method for the app: embed the 2027 off-day and makeup-day sets from [S6] as data; for other years reuse the method (count weekdays, subtract weekday holidays, add weekend 调休 workdays) with the official 国务院办公厅 notice for that year. Note 2027 has a single-day 中秋 (9/15) with no long weekend.

---

## 5. Station distances / fares — data availability & implementation approach

- **No public official API or dataset for station coordinates or station-to-station fares was found.** Queries to 上海地铁 data resources and the fare-calculator site did not yield a documented open API.
- Official fare query: 上海地铁 launched a new web fare-query app on 2026-11-23 at `https://metroplatform.tenchii.com/web/tiket-price-query/` (also in Metro大都会App, Alipay, WeChat, 云闪付 mini-programs). [S1] The page requires a JS environment check and could not be scraped; use it as a manual cross-check, not a data source.
- The official 车站信息 page `https://service.shmetro.com/czxx/index.htm` serves facilities/entrances/timetables/station maps via JS, not a coordinate API. [S5]
- Fares are based on **shortest-path mileage** between stations. [S5]

**Recommended implementation for a small web app:**
1. Embed a static station list with line topology (station id, name, line, adjacency, inter-station distance in km). Distances can come from an open community dataset (e.g. subway data repos) but must be labeled as non-primary; spot-check distances/fares against the official query tool [S8].
2. Compute shortest path by km with Dijkstra; apply the fare-bracket table from §1.2 (distance → 元). For the 5号线 within-line discount under the old scheme — verify whether it still applies after 2026-12-01; the new announcements do not mention it.
3. Handle 换乘/出站 rules per official fare-calculator documentation [S5]; treat virtual-transfer stations carefully.
4. Apply 满额优惠 (90元 → 9折, monthly reset) per §2, per payment channel, ignoring 计次票 trips; optionally support 计次票 tiers per §3.
5. Use the 2027 working-day data from §4 to multiply per-trip cost by commuter trips per working day.

---

## 6. Unverified / flagged items

- Exact boundary wording of "50公里以上每15公里加1元" in [S1][S2] — derived table assumes >50–65 km = 11元; confirm against the official 票价查询 app [S8] for pairs at 40/50/65 km.
- Whether the 5号线 1元 intra-line discount survived the 2026-12-01 change: not stated in the new announcements; treat as unknown.
- 计次票 tiers 20/40/60次 in the task hypothesis: no primary source; real tiers are 35/45/60/90次.
- "30天不分月份": not the official wording; official is "自激活日及之后30个自然日运营时段内有效".
- "2027 holiday schedule not yet published" hypothesis: false — published 2026-11-05.

---

## 7. Source table

| ID | URL | Publisher | Date | Supports |
|---|---|---|---|---|
| S1 | https://service.shmetro.com/yygg/5747.htm | 上海申通地铁集团 (official) | 2026-11-23 | New fare segments, effective 12-01, 一日票/三日票 prices, 计次票 sales date, fare-query app |
| S2 | https://service.shmetro.com/yygg/5750.htm | 上海申通地铁集团 (official) | 2026-11-23 | 满额优惠 90元/9折 wording, channels, reset; 计次票 tiers & rules; scope exclusions |
| S3 | https://service.shmetro.com/wzsywt/5744.htm | 上海申通地铁集团 (official) | 2026-11-23 | 计次票 electronic-QR rules (activation 7 natural days, 30-day validity, real-name, channels) |
| S4 | https://service.shmetro.com/wzsywt/5745.htm | 上海申通地铁集团 (official) | 2026-11-23 | 计次票 physical UnionPay card rules |
| S5 | https://service.shmetro.com/cphc/index.htm (and /czxx/index.htm) | 上海地铁 (official) | n/a | Old fare rule, shortest-path basis, 5号线 discount; station-info scope |
| S6 | https://www.gov.cn/zhengce/content/202611/content_7085101.htm | 国务院办公厅 (official) | 2026-11-05 | 2027 holiday dates, makeup workdays |
| S7 | https://www.ndrc.gov.cn/xwdt/xwfb/202607/t20260729_1400000.html (发改委 hearing notice, first announcement 2026-07-29; verify exact URL) | 上海市发展改革委 / 中国政府网 | 2026-07-29 | Hearing convened 2026-09-07, scope, 23 participants |
| S8 | https://metroplatform.tenchii.com/web/tiket-price-query/ | 申通地铁集团 / Metro大都会 (official) | 2026-11-23 | Official fare query (JS app; manual cross-check) |
| S9 | https://www.jiemian.com/article/14846903.html | 界面新闻 (secondary) | 2026-07-29 | Hearing announcement summary (supplements S7) |
| S10 | https://finance.eastmoney.com/a/202609083868006898.html | 上观新闻 via 东方财富 (secondary) | 2026-09-08 | Hearing details: 21-year mechanism, 方案一/二 numbers, ~55% cost recovery, 45/60/90次 discussion |
Notes: S1–S6, S8 are primary sources; S7–S10 are secondary and used only for hearing context (the 发改委 hearing notice and its press coverage). The S7 URL is reconstructed from the hearing announcement and should be verified before citing; the primary facts are already covered by S1/S2.

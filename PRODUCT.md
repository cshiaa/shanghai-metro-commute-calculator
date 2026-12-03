# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: single self-contained HTML file (inline CSS/JS/data), no backend and no build step required to open it. Source modules and a build script are kept in the repo for maintenance; `index.html` is the shipping artifact.

## Users

Shanghai commuters ("牛马" — office workers doing a daily round trip) who want to know the cheapest way to pay for metro rides in 2027: ordinary fare with the 90元 monthly threshold discount, or 轨道交通计次票 packages.

## Product Purpose

Given an origin and destination station, show the post-2026-12-01 single fare, then compute the 2027 monthly and yearly commute cost under each payment strategy and recommend the cheapest one. Success = the user can pick a station pair once and immediately see which ticket strategy saves money, month by month and for the year.

## Positioning

A single-purpose calculator grounded in the official 2026-12-01 fare/discount rules and the official 2027 holiday calendar, with a real station graph and shortest-path里程, rather than a generic fare table or a rough distance slider.

## Operating Context

- Opened directly as a local HTML file in a desktop or mobile browser; no server.
- User selects 入站/出站 stations; default commute is 2 rides per working day (round trip).
- Working-day counts come from the 2027 State Council holiday notice; 计次票 is a 30-自然日 product that does not align to calendar months.

## Capabilities and Constraints

- Fare segments (official, effective 2026-12-01): 0–4km=3元; >4–8=4; >8–12=5; >12–16=6; >16–23=7; >23–30=8; >30–40=9; >40–50=10; >50–65=11; then +1元 per further 15km. Excludes 磁浮/金山铁路/市域机场线.
- 满额优惠: within one calendar month, cumulative metro spending reaching 90元 gives 9折 on subsequent rides; resets next month. Per payment channel. 计次票 rides and purchase amounts do not count.
- 轨道交通计次票: 35次/190元, 45次/210元, 60次/270元, 90次/390元; valid for 30 自然日 from activation; not combinable with 满额优惠.
- 2027 working days per month: Jan 21, Feb 15, Mar 23, Apr 21, May 19, Jun 21, Jul 22, Aug 22, Sep 22, Oct 17, Nov 22, Dec 23 (total 248).
- Station graph is embedded community/open data, NOT an official API; distances are approximate and fares are estimates to be cross-checked against the official 票价查询 tool.
- Single-file deliverable; all numbers must be traceable to the research report and linked sources in the UI.

## Evidence on Hand

- `research/shanghai-metro-fares.md` — primary-source-traced fare, discount, 计次票 and holiday research with source table.
- `data/shanghai-metro.json` — embedded station graph (from an open dataset, license/caveats in `research/station-data-notes.md`).
- Verified primary pages: `https://service.shmetro.com/yygg/5750.htm`, `https://service.shmetro.com/yygg/5747.htm`, `https://service.shmetro.com/wzsywt/5744.htm`, `https://www.gov.cn/zhengce/content/202611/content_7085101.htm`.

## Product Principles

1. Official rules first: every displayed rule links to a primary source; approximations are labeled.
2. Show the mechanism: expose the fare bracket, the 90元 trigger point, and the ticket trade-off, not just a final number.
3. Precision over decoration: an Operate tool — fast, scannable, keyboard-friendly, no fabricated content.
4. Honest about uncertainty: station distances and 30-day-vs-calendar-month attribution are disclosed.

## Accessibility & Inclusion

Chinese-language UI; native form controls with labels; results also expressed in text, not color alone.

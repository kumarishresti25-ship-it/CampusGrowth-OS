# CampusGrowth OS

**The Growth Command Center for CampusFest.**

> **RISA Labs Growth APM Assignment — Challenge A: Attendee Growth**  
> A full-stack analytics, campaign scenario, execution management, and Gemini-powered AI analyst web application built for planning and growing a proposed two-day college festival in **Bengaluru, India**.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Selected Challenge — Attendee Growth](#3-selected-challenge--attendee-growth)
4. [Festival City — Bengaluru and Justification](#4-festival-city--bengaluru-and-justification)
5. [Product Features](#5-product-features)
6. [Technology Stack](#6-technology-stack)
7. [Dataset Description and Actual Worksheet Structure](#7-dataset-description-and-actual-worksheet-structure)
8. [Data-Cleaning and Deduplication Logic](#8-data-cleaning-and-deduplication-logic)
9. [KPI Calculation Definitions and Formulas](#9-kpi-calculation-definitions-and-formulas)
10. [Historical Performance Analysis](#10-historical-performance-analysis)
11. [Base and Stretch Target Model](#11-base-and-stretch-target-model)
12. [Five Prioritised Growth Strategies](#12-five-prioritised-growth-strategies)
13. [Prioritisation Methodology](#13-prioritisation-methodology)
14. [Budget and Acquisition Assumptions](#14-budget-and-acquisition-assumptions)
15. [Dashboard Architecture & Four-Layer Data Separation](#15-dashboard-architecture--four-layer-data-separation)
16. [Campaign Management Functionality](#16-campaign-management-functionality)
17. [Task Manager Functionality](#17-task-manager-functionality)
18. [AI Growth Analyst Architecture](#18-ai-growth-analyst-architecture)
19. [How the Chatbot Receives Current Application Data](#19-how-the-chatbot-receives-current-application-data)
20. [Example Chatbot Questions](#20-example-chatbot-questions)
21. [End-to-End Demonstration Workflow](#21-end-to-end-demonstration-workflow)
22. [Testing Performed and Actual Test Outcomes](#22-testing-performed-and-actual-test-outcomes)
23. [Setup Instructions](#23-setup-instructions)
24. [Deployment and Sharing Instructions](#24-deployment-and-sharing-instructions)
25. [Known Limitations](#25-known-limitations)
26. [Future Improvements](#26-future-improvements)
27. [Sources and References](#27-sources-and-references)
28. [Tools Used and Their Plans](#28-tools-used-and-their-plans)

---

## 1. Project Overview

**CampusGrowth OS** is a working Growth Command Center designed for the **CampusFest** growth team. It converts raw, multi-sheet historical event data (`Attendee Dataset.xlsx`) into deterministic funnel KPIs, interactive campaign scenario planning, audience diagnostics, persistent task execution tracking, and a live Gemini-powered **AI Growth Analyst**.

To prevent analytical contamination, the application strictly separates four distinct data layers:

- **Layer A — Original Historical Source Data (Immutable Baseline):** Deduplicated records from the supplied synthetic `Attendee Dataset.xlsx` workbook (bundled as a lossless JSON export and replaceable at runtime via `.xlsx` upload into browser IndexedDB, with one-click restore).
- **Layer B — Editable Campaign Scenarios:** User overrides to campaign budgets, actual spend, funnel metrics, statuses, and custom campaigns persisted in browser `localStorage`.
- **Layer C — Future Bengaluru Forecast Targets:** Forward-looking targets for the proposed Bengaluru two-day festival (**2,250 Base / 2,500 Stretch**), strictly separated from CampusFest 2025 historical targets (**1,800 Launch / 2,200 Revised**).
- **Layer D — Task & Execution Records:** Operational tasks, deadlines, priorities, statuses, and AI-proposed tasks confirmed by the user, persisted in browser `localStorage`.

---

## 2. Problem Statement

Organising a large-scale college festival involves fragmented spreadsheets across ad platforms, registration forms, status logs, and gate scanners. In the supplied CampusFest 2025 historical dataset, the team fell **150 unique verified external attendees short** of its revised goal (2,050 achieved vs. 2,200 target) despite leaving **₹26,000** of its ₹300,000 approved marketing budget unspent and allocating **55.5% of total net spend (₹1,52,000 of ₹2,74,000)** to its two highest-cost, lowest-show-up channels (`Paid Social` at ₹273.53 CPA and `Creator Partners` at ₹337.14 CPA).

At the same time, naive spreadsheet sums produce misleading metrics because the raw logs contain duplicate retry records, non-external staff/internal/test admissions, same-day re-entries, two-day repeat check-ins, post-event vendor credit adjustments, and duplicate attendee names.

CampusGrowth OS solves both problems in one operational workspace:
1. Enforces deterministic deduplication and identity-safe funnel math in application code.
2. Enables live budget reallocation, scenario testing, task execution tracking, and grounded AI diagnostics without mutating historical records.

---

## 3. Selected Challenge — Attendee Growth

This project addresses **Challenge A — Attendee Growth**, focused on maximising **unique verified external attendees** within disciplined unit economics (Cost per Unique Verified Attendee) for the upcoming Bengaluru edition of CampusFest.

Key focus areas under Challenge A:
- Increasing verified external attendance from the **2,050** historical baseline to **2,250 (Base Forecast)** and **2,500 (Stretch Forecast)**.
- Rebalancing marketing expenditure away from high-CPA, low-show-up acquisition (`Paid Social`, `Creator Partners`) toward proven high-efficiency, high-show-up channels (`Student Referrals`, `Organic Search`, `College Partnerships`, `Community Groups`, and `Campus Ambassadors`).
- Closing the post-confirmation drop-off gap (**2,500 confirmed registrations → 1,925 registered verified attendees**, a **23.0% no-show rate** among confirmed registrants) and reducing gate verification friction (50 denied and 30 pending/unverified external events).

---

## 4. Festival City — Bengaluru and Justification

**Proposed Host City:** Bengaluru, Karnataka, India (two-day college festival format).

**Strategic Justification:**
- **Dense multi-campus cluster:** Bengaluru hosts a high concentration of engineering, management, design, and liberal arts colleges within commuting corridors (e.g., Koramangala, Indiranagar, Electronic City, Yelahanka, Bannerghatta Road, Whitefield), directly supporting the channels that already performed best in historical data—`College Partnerships` (91.7% show-up, ₹80.52 CPA), `Student Referrals` (85.9% show-up, ₹69.09 CPA), and `Campus Ambassadors` (81.3% show-up, ₹107.69 CPA).
- **Strong student club & tech/cultural ecosystem:** Active college technical societies, hackathons, entrepreneurship cells, and student WhatsApp/Discord communities align directly with `Community Groups` (89.2% show-up, ₹96.97 CPA).
- **High digital search & peer-sharing density:** Urban student populations exhibit strong organic search discovery (`Organic Search`: ₹71.79 CPA, 86.7% show-up) and peer-to-peer referral velocity.

> **Important Disclosure (Forecast vs. Source Data):** Bengaluru is the proposed city for the upcoming festival (**Layer C Forecast**). The supplied historical workbook (`Attendee Dataset.xlsx`) does **not** contain city-level demographics or venue capacity records. **Venue capacity in Bengaluru must be verified operationally before making any attendance capacity commitments.**

---

## 5. Product Features

CampusGrowth OS is organised into six core navigation sections:

1. **Overview Dashboard:**
   - 9 deterministic KPI cards (Identified External People, External Registrations, Confirmed Registrations, Unique Verified Attendees, Registration-to-Attendance Conversion, Marketing Expenditure, Remaining Budget, Cost per Unique Attendee, and Attendance Target Achievement).
   - Snapshot Date selector (IST end-of-day cutoff with milestone presets: Launch Plan Mar 14, Pre-Event Apr 11, Event Close Apr 13, Final Ledger Apr 20), Campaign Filter, and Target Mode switcher (`Historical`, `BLR Base 2,250`, `BLR Stretch 2,500`).
   - Executive highlights for most cost-efficient channel, highest-CPA channel, and Bengaluru forecast gap disclosure.
   - 5 interactive Recharts visualisations: Complete Growth Funnel (separating anonymous daily counts from unique `person_id` stages), Historical Performance vs. Growth Targets timeline, Campaign-wise Performance, Spending vs. Cost per Attendee, and Budget vs. Actual Spend.
   - Deterministic Data Integrity audit footer showing live deduplication and exclusion counts.
2. **Campaign Manager:**
   - Full 15-column campaign table with sticky left (`Campaign`) and sticky right (`Actions`) columns plus a separated `Unattributed / Walk-ins` baseline row.
   - Create custom campaigns, edit budgets/spend/funnel metrics with live preview CPA and budget utilisation %, pause/activate campaigns, revert individual edits, reset all scenario edits, and compare up to 3 campaigns side by side.
   - All edits recalculate the Overview Dashboard, charts, and AI Growth Analyst immediately.
3. **Audience Insights:**
   - Strictly source-grounded breakdown of External vs. Internal/Staff/Test records, ID prefix series (`E`, `L`, `W`, `N`, `S`, `X`), first-touch sources, registration status distribution, 8 engagement event types, opt-out compliance summary (229 opted-out people, 0 nurture emails sent after opt-out), and Day 1 / Day 2 / Scanner vs. Manual check-in matrix.
   - Explicit disclosure that student demographics (age, gender, college name, city, academic year) are absent from the source workbook.
4. **Task Manager:**
   - Execution tracking with Task Title, Related Campaign, Owner, Priority, Start Date, Due Date, Status (`Todo`, `In Progress`, `Blocked`, `Completed`), Description, and Origin (`User`, `AI Analyst (Confirmed)`, `Demo Starter`).
   - Dedicated summary strip and spotlight panels for **Overdue Action Items** and **Upcoming Deadlines (Next 7 Days)**.
   - Full Create, Edit, Delete, inline Status updates, search, status/priority filtering, and `localStorage` persistence.
5. **AI Growth Analyst:**
   - Multi-turn conversational analyst powered server-side by the Gemini API (`@google/genai`).
   - Live Grounding Summary sidebar and collapsible **Inspect Live JSON Payload** viewer showing the exact deterministic numbers sent on each query.
   - Structured responses with safe Markdown rendering, traceable **Source Figures & Traceability** citation cards, explicit **Data Warnings**, and interactive **Proposed Execution Task** confirmation cards (`Confirm & Save Task` / `Dismiss`).
6. **Settings & Data Import:**
   - Runtime `.xlsx`/`.xls` upload powered by SheetJS (`xlsx`), validating all 9 required worksheets and saving the normalised dataset into browser **IndexedDB**.
   - **Restore Original Data** button to clear uploaded IndexedDB data and return to the bundled baseline workbook.
   - Live editors for Bengaluru Forecast Settings (Layer C), layer reset buttons for Scenarios (Layer B) and Starter Tasks (Layer D), and portable JSON Backup Export/Import.

---

## 6. Technology Stack

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Frontend UI | React + TypeScript | `react` 19.0.1, `typescript` 7.0.2 |
| Build Tool | Vite | `vite` 8.3.0, `@vitejs/plugin-react` 6.1.1 |
| Styling | Tailwind CSS v4 | `tailwindcss` 4.3.3, `@tailwindcss/vite` 4.3.3 |
| Icons | Lucide React | `lucide-react` 0.546.0 |
| Data Visualisation | Recharts | `recharts` 3.11.3 |
| Excel Import / Parsing | SheetJS | `xlsx` 0.18.5 |
| Server Runtime | Node.js + Express + tsx | `express` 4.21.2, `tsx` 4.21.0 |
| Embedded AI Analyst | Google GenAI SDK (`@google/genai`) | `^3.6.1`, server-side `/api/analyst` calling `gemini-4-hydrogen` |
| Client Persistence | Browser `IndexedDB` + `localStorage` | IndexedDB for uploaded Excel workbooks; `localStorage` for scenarios, forecasts, and tasks |
| Automated Testing | Node built-in test runner (`node:test`) + Playwright CLI | Deterministic engine unit tests + live headless Chromium E2E QA |

---

## 7. Dataset Description and Actual Worksheet Structure

> **Synthetic Data Notice:** The supplied historical workbook (`Attendee Dataset.xlsx`) is a **synthetic dataset** (`Event.fictional = true`) representing a two-day college festival (`CampusFest 2025`, held `2025-04-12 10:00:00` to `2025-04-13 20:00:00` IST, tracking window `2025-01-15` to `2025-04-20`, currency `INR`).

The workbook contains **10 worksheets** (`Read Me` documentation plus **9 data worksheets**). All 9 data worksheets are bundled losslessly in `/public/data/historicalDataset.json` and validated strictly when uploading new `.xlsx` files:

| # | Worksheet Name | Raw Rows | Unique Rows (After Dedup) | Primary Key | Key Foreign Keys & Important Columns |
| --- | --- | ---: | ---: | --- | --- |
| 0 | `Read Me` | — | — | — | Data dictionary, grain rules, deduplication & attribution guidance |
| 1 | `Event` | 1 | 1 | `event_name` | `history_start`, `history_end`, `event_starts_at`, `event_ends_at`, `timezone`, `currency`, `fictional` |
| 2 | `Targets` | 2 | 2 | `effective_at` | `identified_external_people_goal`, `registration_goal`, `unique_external_visitors_goal`, `marketing_budget_inr`, `target_version` |
| 3 | `Campaigns` | 7 | 7 | `campaign_id` | `campaign_name`, `channel`, `target_audience`, `objective`, `owner_name`, `owner_id`, `created_at`, `planned_start_at`, `planned_end_at` |
| 4 | `Daily Marketing` | 483 | **481** | `activity_id` | `campaign_id`, `owner_id`, `activity_date`, `impressions`, `clicks`, `reported_reach`, `landing_page_sessions`, `registration_starts`, `marketing_spend_inr`, `platform` |
| 5 | `People` | 3,685 | 3,685 | `person_id` | `person_name`, `person_type` (`external`/`internal`/`staff`/`test`), `first_seen_at`, `first_touch_source`, `first_campaign_id` (nullable for walk-ins), `owner_id` |
| 6 | `Interest and Engagement` | 11,650 | 11,650 | `interaction_id` | `person_id`, `campaign_id`, `owner_id`, `occurred_at`, `event_type` (8 types incl. `opted_out`), `detail` |
| 7 | `Registrations` | 2,840 | 2,840 | `registration_id` | `person_id`, `campaign_id`, `owner_id`, `registered_at` (2,800 external + 40 internal) |
| 8 | `Registration History` | 5,911 | **5,907** | `history_id` | `registration_id`, `person_id`, `campaign_id`, `effective_at`, `status` (`interested`/`confirmed`/`cancelled`/`waitlisted`) |
| 9 | `Check-ins` | 3,390 | **3,370** | `event_id` | `person_id`, `registration_id` (nullable), `campaign_id` (nullable), `occurred_at`, `result` (`admitted`/`denied`/`pending`), `verification` (`verified`/`unverified`), `source` (`scanner`/`manual`) |

**Fields Explicitly Absent from the Source Workbook:**
- Venue capacity / maximum occupancy limits
- Ticket pricing, pass tiers, or ticket revenue
- Student demographics (age, gender, college name, city, academic year/major)
- Per-campaign historical budget caps (`Targets` provides total `marketing_budget_inr` only)
- Marginal / diminishing return curves or channel saturation ceilings
- Event-day `Daily Marketing` logs for April 12–13 (logs stop on April 11 despite `planned_end_at` April 13)
- Post-event attendee satisfaction / NPS surveys

---

## 8. Data-Cleaning and Deduplication Logic

All data cleaning runs deterministically in `/src/utils/analyticsEngine.ts` before any KPI, chart, or AI payload is generated:

1. **Stable-ID Deduplication (Before Filtering):**
   - `Daily Marketing` deduplicated on `activity_id`: **483 → 481** (2 duplicate rows removed).
   - `Registration History` deduplicated on `history_id`: **5,911 → 5,907** (4 duplicate rows removed).
   - `Check-ins` deduplicated on `event_id`: **3,390 → 3,370** (20 duplicate retry scans removed).
2. **Identity Protection by `person_id` (Never by `person_name`):**
   - The `People` table contains **3 duplicate `person_name` collisions** (`Harsh Kapoor`, `Karan Batra`, `Pranav Menon`) representing distinct individuals with separate `person_id` values. All joins and distinct counts strictly key off `person_id`.
3. **External-Only Filtering for Attendee KPIs:**
   - Only people with `person_type === "external"` (**3,625**) enter the external attendee funnel.
   - **60 non-external people** (40 `internal`, 10 `staff`, 10 `test`) and **40 non-external admissions** are excluded from attendee metrics and tracked transparently in Audience Insights and the audit footer.
4. **Snapshot Cutoff Filtering (IST End-of-Day):**
   - Selecting any `snapshotDate` (default `2025-04-20`) filters timestamps `<= YYYY-MM-DD 23:59:59` and `activity_date <= YYYY-MM-DD`.
   - Selects the latest effective `Targets` version (`Attendee launch plan` ₹2,40,000 / 1,800 visitors on or before Mar 14; `Attendee revised plan` ₹3,00,000 / 2,200 visitors from Mar 15 onward).
   - Respects post-event credit adjustments (`-₹2,000` on Apr 16 and `-₹500` on Apr 18): net spend is **₹2,76,500** at event close (`2025-04-13`) and **₹2,74,000** at final ledger (`2025-04-20`).
5. **Latest Valid Registration Status:**
   - For each `registration_id`, status is determined by the row in deduplicated `Registration History` with the maximum `effective_at` (tie-broken by `history_id`) on or before the snapshot date.
6. **Zero Double-Counting of Repeat Attendance:**
   - Across the 3,370 unique check-in events, **50 denied** events, **30 pending/unverified** events, and **40 non-external admissions** are excluded, leaving **3,250 verified admitted external check-in events** (which include **725 both-day attendees** and **475 same-day multi-check-in/re-entry records**).
   - Grouping by distinct `person_id` collapses those 3,250 events into exactly **2,050 unique verified external attendees** (**1,925** campaign-attributed + **125** unattributed walk-ins `W0001–W0125`).
7. **Attribution Discipline:**
   - Unattributed walk-ins (`campaign_id = null`) are displayed in a separate row and are never merged into campaign CPA denominators or described as "zero acquisition cost".
   - Daily `reported_reach` is never summed as unique people.

---

## 9. KPI Calculation Definitions and Formulas

| KPI | Layer / Scope | Exact Deterministic Formula | Baseline Value (`2025-04-20`) |
| --- | --- | --- | ---: |
| **Identified External People** | Layer A / B | Count of distinct `person_id` where `person_type = "external"` and `first_seen_at <= cutoff` (attributed + unattributed walk-ins) | **3,625** (3,500 + 125 walk-ins) |
| **External Registrations** | Layer A / B | Count of distinct external `person_id` in `Registrations` with `registered_at <= cutoff` | **2,800** |
| **Confirmed Registrations** | Layer A / B | Count of external registrations whose latest valid `Registration History` status `= "confirmed"` at cutoff | **2,500** (89.3% of regs) |
| **Unique Verified Attendees** | Layer A / B | Count of distinct external `person_id` in deduplicated `Check-ins` with `result = "admitted"` AND `verification = "verified"` | **2,050** (1,925 registered + 125 walk-ins) |
| **Reg-to-Attendance Conversion** | Calculated | `(Registered Attributed Verified Attendees / External Registrations) × 100` | **68.75%** (`1,925 / 2,800`) |
| **Confirmed Show-Up Rate** | Calculated | `(Registered Attributed Verified Attendees / Confirmed Registrations) × 100` | **77.00%** (`1,925 / 2,500`) |
| **Marketing Expenditure (Net)** | Layer A / B | `SUM(marketing_spend_inr)` from deduplicated `Daily Marketing` (debits + negative vendor credits) or Layer B edited spend | **₹2,74,000** |
| **Approved Budget Pool** | Layer A / B | Active `Targets.marketing_budget_inr` (when unedited) or `SUM(allocatedBudgetInr)` across campaigns when edited | **₹3,00,000** |
| **Remaining Budget** | Calculated | `Approved Budget Pool − Marketing Expenditure` | **₹26,000** (91.3% used) |
| **Cost per Unique Attendee (Blended CPA)** | Calculated | `Marketing Expenditure / Unique Verified Attendees` | **₹133.66** (`₹2,74,000 / 2,050`) |
| **Attributed-Only CPA** | Calculated | `Marketing Expenditure / Registered Attributed Attendees` | **₹142.34** (`₹2,74,000 / 1,925`) |
| **Campaign CPA** | Calculated | `Campaign Actual Spend / Campaign Unique Verified Attendees` | Ranges **₹69.09** (`C05`) to **₹337.14** (`C03`) |
| **Attendance Target Achievement** | Calculated vs. Layer A / C | `(Unique Verified Attendees / Selected Target) × 100` | **93.18%** vs. Hist (2,200) · **91.11%** vs. BLR Base (2,250) · **82.00%** vs. BLR Stretch (2,500) |

---

## 10. Historical Performance Analysis

*(All figures below are **Layer A Historical Source Data** & **Calculated KPIs** from the synthetic CampusFest 2025 dataset at snapshot `2025-04-20`.)*

### Campaign-Level Unit Economics & Funnel Conversion

| ID | Campaign | Channel | Owner | Net Spend (₹) | Identified Ext. | Ext. Regs | Confirmed | Verified Attendees | Reg Conv. | Confirm Rate | Show-Up Rate | CPA (₹) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **C05** | **Student Referrals** | `referrals` | Dev Malhotra | ₹19,000 | 410 | 350 | 320 | **275** | 85.4% | 91.4% | 85.9% | **₹69.09** |
| **C06** | **Organic Search** | `organic` | Arjun Verma | ₹14,000 | 290 | 250 | 225 | **195** | 86.2% | 90.0% | 86.7% | **₹71.79** |
| **C04** | **College Partnerships** | `college_partners` | Meera Iyer | ₹31,000 | 500 | 450 | 420 | **385** | 90.0% | 93.3% | **91.7%** | **₹80.52** |
| **C07** | **Community Groups** | `community` | Nisha Rao | ₹16,000 | 250 | 200 | 185 | **165** | 80.0% | 92.5% | 89.2% | **₹96.97** |
| **C01** | **Campus Ambassadors** | `ambassadors` | Meera Iyer | ₹42,000 | 600 | 520 | 480 | **390** | 86.7% | 92.3% | 81.3% | **₹107.69** |
| **C02** | **Paid Social** | `paid_social` | Arjun Verma | ₹93,000 | 960 | 680 | 580 | **340** | 70.8% | 85.3% | **58.6%** | **₹273.53** |
| **C03** | **Creator Partners** | `creators` | Nisha Rao | ₹59,000 | 490 | 350 | 290 | **175** | 71.4% | 82.9% | **60.3%** | **₹337.14** |
| — | *Unattributed / Walk-ins* | `walk_in` | Dev Malhotra | *Unattributed* | 125 | 0 | 0 | **125** | — | — | — | *N/A* |
| **Total** | **All External** | — | — | **₹2,74,000** | **3,625** | **2,800** | **2,500** | **2,050** | **77.2%** | **89.3%** | **77.0%** | **₹133.66** |

### Key Diagnostic Findings

1. **Severe Spend Misallocation (Pareto Efficiency Gap):**
   - `Paid Social` (`C02`) and `Creator Partners` (`C03`) absorbed **55.5% of total net spend (₹1,52,000)** but delivered only **25.1% of total unique attendees (515 of 2,050)**.
   - Meanwhile, the top 5 organic/peer/campus channels (`C05`, `C06`, `C04`, `C07`, `C01`) spent **44.5% of net spend (₹1,22,000)** and delivered **68.8% of total attendees (1,410)** at a combined CPA of **₹86.52**—more than **3.4× cheaper** than the `C02 + C03` average of **₹295.15**.
2. **Confirmed-to-Attendee Show-Up Bottleneck:**
   - Across all attributed campaigns, **575 confirmed external registrants did not show up** (`2,500` confirmed vs. `1,925` attributed verified attendees).
   - Over **61.7% of those no-shows (355 of 575)** came from just two channels: `Paid Social` (240 no-shows, 58.6% show-up) and `Creator Partners` (115 no-shows, 60.3% show-up). By contrast, `College Partnerships` achieved **91.7%** show-up and `Community Groups` achieved **89.2%**.
3. **Registration Attrition & Engagement Compliance:**
   - Of 2,800 external registrations, final snapshot statuses were **2,500 confirmed (89.3%)**, **183 cancelled (6.5%)**, **88 waitlisted (3.1%)**, and **29 interested (1.0%)**.
   - **229 people opted out** of nurture emails; **0 nurture emails were sent after opt-out**, demonstrating clean suppression compliance that must be maintained during reminder campaigns.
4. **Two-Day Retention & Gate Operations:**
   - Day 1 drew **1,430** unique external attendees, Day 2 drew **1,345**, and **725** attended both days.
   - **1,885** unique external attendees used QR scanners, **240** used manual check-in (**165 manual-only**), **50** experienced denied entries (**20** later admitted), and **30** remained pending/unverified—pointing to clear gate-throughput recovery upside.

---

## 11. Base and Stretch Target Model

*(Layer C — Forward-Looking Bengaluru Forecasts. These are **forecast planning targets**, not historical results.)*

| Metric | Historical 2025 Actual (Layer A) | Historical 2025 Revised Goal (Layer A) | Bengaluru Base Forecast (Layer C) | Bengaluru Stretch Forecast (Layer C) |
| --- | ---: | ---: | ---: | ---: |
| **Unique Verified External Attendees** | 2,050 | 2,200 | **2,250** (+9.8% vs. 2025) | **2,500** (+22.0% vs. 2025) |
| **Incremental Attendees Needed vs. 2025** | — | +150 | **+200** | **+450** |
| **Planned Marketing Budget Pool (₹)** | ₹2,74,000 net spent (₹3,00,000 pool) | ₹3,00,000 | **₹3,00,000** (reallocated) | **₹3,00,000** (reallocated + show-up lift) |
| **Implied Blended CPA Target (₹)** | ₹133.66 | ₹136.36 | **≤ ₹133.33** | **≤ ₹120.00** |
| **Venue Capacity Status** | *Unavailable in source* | *Unavailable in source* | **Unverified — must verify before commitment** | **Unverified — must verify before commitment** |

### How the Targets Are Achieved Without Inflating Total Budget

- **Path to Base Forecast (2,250 attendees, +200 over 2025):**
  - Reallocate **₹40,000–₹50,000** out of `Paid Social` (`C02`) and `Creator Partners` (`C03`) plus deploy the **₹26,000** historical unspent budget into `Student Referrals` (`C05`), `College Partnerships` (`C04`), `Community Groups` (`C07`), and `Campus Ambassadors` (`C01`).
  - Even accounting for modest CPA degradation as peer channels scale (e.g., ₹90–₹115 marginal CPA instead of baseline ₹69–₹81), reallocating ₹66,000–₹76,000 into higher-intent channels alongside a +4–5 percentage point lift in confirmed show-up rate closes the +200 attendee gap cleanly inside ₹3,00,000.
- **Path to Stretch Forecast (2,500 attendees, +450 over 2025):**
  - Requires **both** aggressive spend rebalancing (capping Paid Social/Creator spend strictly to retargeting and performance-tracked creator codes) **and** funnel conversion execution: lifting overall confirmed show-up from **77.0% → ~83–85%**, converting the **88 waitlisted / 29 interested** cohort, and resolving manual/pending gate bottlenecks.
  - **Capacity Gate:** No stretch-target marketing push should exceed verified Bengaluru venue fire-safety and gate scanner limits (`TSK-105`).

---

## 12. Five Prioritised Growth Strategies

| Rank | Strategy | Target Channels | Historical Evidence (Layer A) | Target Mechanism & Expected Impact (Layer C Forecast) |
| :---: | --- | --- | --- | --- |
| **1** | **Tiered Peer Referral Engine** | `Student Referrals (C05)` | Lowest CPA (**₹69.09**), **85.9%** show-up, **85.4%** reg conversion, only ₹19,000 spent | Launch group-squad incentives (bring 3–5 friends from the same Bengaluru college for express entry / perk tiers) and reallocate ₹20k–₹25k to double referral volume. |
| **2** | **Bengaluru College Club & Society Partnerships** | `College Partnerships (C04)` + `Campus Ambassadors (C01)` | Highest show-up (**91.7%** on `C04`, **81.3%** on `C01`), **₹80.52 / ₹107.69** CPA, 775 combined attendees | Sign formal co-promotion and group-roster MOUs with Bengaluru engineering/management clubs (RVCE, BMSCE, PES, Christ, MSRIT, IIIT-B clusters) with tracked club pass blocks. |
| **3** | **Paid Social & Creator Budget Reallocation + Retargeting Cap** | `Paid Social (C02)` + `Creator Partners (C03)` | Highest CPAs (**₹273.53** & **₹337.14**), lowest show-ups (**58.6%** & **60.3%**), 55.5% of total spend | Cut broad cold acquisition on `C02`/`C03` by 35–45%, retain budget only for high-intent retargeting & verified-checkin creator promo codes, and redeploy savings into Strategies 1, 2, and 4. |
| **4** | **Confirmed-to-Attendee Show-Up & Waitlist Recovery Cadence** | Cross-channel (esp. `C02`, `C03`, `C01`) | **575 confirmed no-shows** (23.0% drop-off), **88 waitlisted**, **29 interested**, **229 opt-outs** (0 violations) | Deploy T-7d, T-48h, and T-3h calendar invites, QR pass pre-validation, and waitlist auto-promotion while strictly suppressing all opted-out contacts. |
| **5** | **High-Intent Organic Search & Student Community Seeding** | `Organic Search (C06)` + `Community Groups (C07)` | #2 & #4 lowest CPAs (**₹71.79** & **₹96.97**), **86.7% / 89.2%** show-up, low spend (₹30k combined) | Publish Bengaluru event-schedule SEO pages (hackathons, competitions, artists, transport) and seed structured drops across Bengaluru student Discord/WhatsApp/Telegram communities. |

---

## 13. Prioritisation Methodology

Strategies were ranked using a weighted **ICE + Unit-Economics Matrix** (1–10 scale per dimension) tailored to Challenge A:

- **Impact (35%):** Incremental verified external attendees unlocked within the ₹3,00,000 budget envelope.
- **Unit-Economics Efficiency (25%):** Historical CPA and Confirmed-to-Attendee show-up rate from Layer A.
- **Confidence (20%):** Strength of evidence directly observable in `Attendee Dataset.xlsx` (deduplicated funnel proof vs. unverified external assumptions).
- **Execution Feasibility / Ease (20%):** Speed to deploy across Bengaluru campuses within a pre-festival sprint without paid external tooling.

| Rank | Strategy | Impact (35%) | Efficiency (25%) | Confidence (20%) | Ease (20%) | Weighted Score |
| :---: | --- | :---: | :---: | :---: | :---: | :---: |
| **1** | Tiered Peer Referral Engine (`C05`) | 9 | 10 | 9 | 8 | **9.05** |
| **2** | Bengaluru College Club Partnerships (`C04`/`C01`) | 9 | 9 | 9 | 7 | **8.60** |
| **3** | Paid Social & Creator Reallocation (`C02`/`C03`) | 8 | 9 | 9 | 8 | **8.45** |
| **4** | Show-Up & Waitlist Recovery Cadence | 8 | 8 | 8 | 9 | **8.20** |
| **5** | Organic Search & Community Seeding (`C06`/`C07`) | 7 | 9 | 8 | 8 | **7.90** |

---

## 14. Budget and Acquisition Assumptions

CampusGrowth OS enforces strict transparency between **historical source records**, **operational scenario allocations**, and **forecast assumptions**:

1. **Historical Approved Budget (Layer A):** `Targets.marketing_budget_inr` supplies total approved budget only (**₹2,40,000** under the Jan 15 launch plan; **₹3,00,000** under the Mar 15 revised plan). The source workbook does **not** contain per-campaign historical budget caps.
2. **Default Per-Campaign Operational Allocations (Layer B Editable Defaults):** To enable Budget vs. Actual tracking and reallocation modelling, CampusGrowth OS initialises editable campaign budgets summing exactly to the revised ₹3,00,000 pool:
   - `C01` Campus Ambassadors: **₹45,000** (hist net spend ₹42,000)
   - `C02` Paid Social: **₹95,000** (hist net spend ₹93,000)
   - `C03` Creator Partners: **₹60,000** (hist net spend ₹59,000)
   - `C04` College Partnerships: **₹35,000** (hist net spend ₹31,000)
   - `C05` Student Referrals: **₹25,000** (hist net spend ₹19,000)
   - `C06` Organic Search: **₹20,000** (hist net spend ₹14,000)
   - `C07` Community Groups: **₹20,000** (hist net spend ₹16,000)
   - *(Scaled proportionally if the user switches Snapshot Date to the earlier ₹2,40,000 launch plan period.)*
3. **Linear CPA Assumption Caveat:** When the AI Growth Analyst or a user models hypothetical budget shifts (e.g., *"What if I reduce Paid Social by ₹10,000 and move it to Student Referrals?"*), calculations use current live CPA under an **explicit linear CPA assumption**, accompanied by a warning that marginal diminishing returns and channel saturation ceilings are not measured in the source workbook.
4. **Unattributed Walk-ins:** The 125 walk-in attendees (`W0001–W0125`) have `campaign_id = null` and `registration_id = null`. They are included in Blended CPA (`₹2,74,000 / 2,050 = ₹133.66`) and excluded from Attributed-Only CPA (`₹2,74,000 / 1,925 = ₹142.34`), with explicit disclosure that missing attribution does not prove zero acquisition cost.
5. **No Pricing / Revenue Assumptions:** Ticket pricing and revenue are absent from the workbook and are never fabricated.

---

## 15. Dashboard Architecture & Four-Layer Data Separation

```
┌────────────────────────────────────────────────────────────────────────────┐
│                             CampusGrowth OS UI                             │
│  Overview Dashboard | Campaign Manager | Audience Insights | Task Manager  │
│              AI Growth Analyst | Settings & Data Import                    │
└───────────────────┬────────────────────────────────────┬───────────────────┘
                    │ React State + useMemo()            │ POST /api/analyst
                    ▼                                    │ (fresh JSON snapshot)
┌────────────────────────────────────────┐               ▼
│   Deterministic Analytics Engine       │   ┌───────────────────────────────┐
│   src/utils/analyticsEngine.ts         │   │  Express Server (server.ts)   │
│   • Stable-ID deduplication            │   │  • @google/genai SDK          │
│   • IST EOD snapshot filtering         │   │  • gemini-4-hydrogen          │
│   • External person_id verification    │   │  • Structured JSON schema     │
│   • Live Layer B override merging      │   │  • Exponential backoff (503)  │
│   • buildAnalystContext() serializer   │   │  • Response sanitization      │
└───────┬────────────────────────┬───────┘   └───────────────────────────────┘
        │                        │
        ▼                        ▼
┌────────────────────┐  ┌────────────────────────────────────────────┐
│ Layer A (Baseline) │  │ Browser Client Persistence (localStorage)  │
│ • Bundled JSON OR  │  │ • Layer B: campusgrowth_os_scenarios_v1    │
│ • IndexedDB upload │  │ • Layer C: campusgrowth_os_forecast_v1     │
│   (SheetJS .xlsx)  │  │ • Layer D: campusgrowth_os_tasks_v1        │
└────────────────────┘  └────────────────────────────────────────────┘
```

### Data-Layer Integrity Guarantees
- **Layer A** is never mutated by campaign edits, forecast changes, or task updates.
- **Layer B** overrides merge cleanly on top of Layer A inside `computeGrowthAnalytics()`, updating all KPIs, charts, tables, and the AI grounding payload instantaneously.
- **Layer C** forecast targets (Base 2,250 / Stretch 2,500) are clearly labelled as forecasts everywhere and toggled independently from historical targets.
- **Layer D** execution tasks persist independently in `localStorage` and are injected into the AI context snapshot so the analyst always knows which tasks are overdue, upcoming, or completed.

---

## 16. Campaign Management Functionality

Located in `/src/components/CampaignManager.tsx`:
- **15-Column Interactive Grid:** Campaign Name & ID (sticky left), Channel, Target Audience, Owner, Allocated Budget, Actual Spend, Impressions, Clicks, Landing Sessions, Registration Starts, External Registrations, Confirmed Registrations, Unique Verified Attendees, Cost per Attendee, Status, and Actions (sticky right).
- **Live Scenario Editing:** Edit any campaign's budget, actual spend, funnel volumes, owner, channel, or status with a real-time modal header displaying **Live preview CPA**, **Budget used %**, and **Remaining campaign budget**.
- **Custom Campaign Creation:** Create new campaigns with automatic collision-safe ID generation (`max existing ID + 1`), immediately updating Overview KPIs, campaign charts, dropdown filters, and AI Growth Analyst context (including newly planned 0-attendee campaigns).
- **Status & Revert Controls:** One-click Pause/Activate toggle, individual **Revert to historical baseline** (or Delete for custom campaigns), global **Reset Scenario Edits**, status/search filters, and a **Side-by-Side Comparison** panel for up to 3 campaigns.
- **Separated Walk-In Row:** Keeps `Unattributed / Walk-ins` (`125` attendees, `null campaign_id`) visually distinct below the attributed campaign rows.

---

## 17. Task Manager Functionality

Located in `/src/components/TaskManager.tsx`:
- **Full CRUD:** Add new tasks, edit any field (title, related campaign, owner, priority, start date, due date, status, description), change status inline via dropdown, or delete tasks.
- **Deadline Intelligence:** Automatically classifies every non-completed task against the current date (`Overdue`, `Upcoming — Next 7 Days`, `Later`, `Completed`), drives the sidebar overdue counter badge, and surfaces **Overdue Action Items** and **Upcoming Deadlines** spotlight cards.
- **Starter & AI-Confirmed Provenance:** Every task shows its origin (`User`, `AI Analyst (Confirmed)`, or `Demo Starter`). Starter tasks (`TSK-101` to `TSK-106`) are clearly labelled and include two intentionally overdue tasks (`TSK-101`, `TSK-103`) plus the venue capacity verification task (`TSK-105`) to support immediate demonstrations.
- **Browser Persistence:** All changes persist automatically to `localStorage` (`campusgrowth_os_tasks_v1`) across refreshes and can be reset or exported/imported via JSON backup in Settings.

---

## 18. AI Growth Analyst Architecture

Implemented across `/server.ts` (`POST /api/analyst`) and `/src/components/AiGrowthAnalyst.tsx`:

- **Server-Side Gemini Integration:** All Gemini API calls execute strictly on the Node.js/Express server using `@google/genai` (`GEMINI_API_KEY` is never exposed to the browser).
- **Model & Structured Output:** Uses `gemini-4-hydrogen` (`ThinkingLevel.LOW` for fast interactive responses) with `responseMimeType: "application/json"` and a strict `responseSchema` returning:
  - `answerMarkdown`: Structured answer citing exact live figures and formulas.
  - `citations[]`: Traceable `{ label, value, source }` cards rendered beneath every answer.
  - `dataWarnings[]`: Explicit caveats (linear CPA assumptions, active Layer B edits, missing venue capacity).
  - `proposedTask`: Optional structured task draft (`shouldPropose`, `title`, `campaignId`, `campaignName`, `owner`, `priority`, `startDate`, `dueDate`, `description`, `rationale`).
- **Reliability & Safety Hardening:**
  - Exponential-backoff retries (up to 3 attempts) on transient `503 UNAVAILABLE` traffic spikes.
  - Clean HTTP error mapping (`429` quota, `503` transient busy, `403` permission denied) without leaking raw JSON error dumps or faking responses.
  - Server-side sanitization (`sanitizeShortText`) on citations, warnings, and proposed task titles.
  - Safe React Markdown rendering without `dangerouslySetInnerHTML`.
  - Clean chat history filtering that omits failed user/error pairs before subsequent turns.
- **Human-in-the-Loop Task Creation:** When the analyst proposes an execution task, it renders an interactive confirmation card (`Confirm & Save Task` / `Dismiss`). Nothing is written to Task Manager or `localStorage` until the user explicitly clicks **Confirm & Save Task**.

---

## 19. How the Chatbot Receives Current Application Data

Every time the user submits a question, `AiGrowthAnalyst.tsx` calls `buildAnalystContext(analytics, forecast, tasks, datasetMeta)` **fresh at request time** and sends the resulting deterministic JSON object as `contextSnapshot` in `POST /api/analyst`:

1. **No LLM Arithmetic Guesswork:** All sums, deduplications, CPA rankings, conversion rates, target gaps, and overdue task classifications are computed deterministically in `analyticsEngine.ts` before the LLM is called.
2. **Freshness After Live Edits:** On the server, `server.ts` injects the latest `contextSnapshot` into the newest user turn with an explicit instruction to treat live figures as the source of truth even if earlier chat turns mentioned prior values. When a user edits campaign spend or adds a campaign and asks again, the chatbot immediately reflects the updated spend, CPA, ranking, and budget utilisation.
3. **Full Transparency:** Users can inspect the exact live grounding metrics in the **Live Grounding Summary** sidebar and expand **Inspect Live JSON Payload** to verify every single number passed to Gemini.
4. **Explicit Missing-Data Inventory:** `contextSnapshot.explicitlyUnavailableData` lists all fields absent from the workbook (venue capacity, pricing/revenue, student demographics, per-campaign historical budget caps, diminishing return curves, Apr 12–13 daily marketing logs, post-event surveys) so the model reliably acknowledges missing information rather than fabricating values.

---

## 20. Example Chatbot Questions

- *"Which campaign has the lowest cost per unique verified attendee?"*
- *"Why is Paid Social more expensive than Student Referrals?"*
- *"What is our actual attendance, and how was duplicate check-in counting handled?"*
- *"Are we on track to achieve the 2,500 Bengaluru stretch target?"*
- *"What will happen if I reduce Paid Social spend by ₹10,000?"*
- *"What should we scale next week?"*
- *"Which tasks are overdue?"*
- *"What is our venue capacity for Bengaluru?"*
- *"Which figures are not available in the dataset?"*
- *"Create a Student Referral optimisation task for next week."*

---

## 21. End-to-End Demonstration Workflow

The application supports the full 10-step operational demonstration loop:

1. **Identify top & lagging channels:** Open **Overview Dashboard** → confirm `Student Referrals (C05)` at **₹69.09 CPA** is the most cost-efficient channel and `Creator Partners (C03)` (**₹337.14**) / `Paid Social (C02)` (**₹273.53**) are the highest-cost channels.
2. **Ask AI Analyst for investment recommendation:** Click **Ask AI Analyst** and ask which campaign deserves more investment right now.
3. **Verify traceable figures:** Inspect the cited figures (`₹19,000 / 275 = ₹69.09`, `85.94%` show-up rate) and the **Source Figures & Traceability** cards.
4. **Request an execution task:** Ask the analyst to *"Create a Student Referral optimisation task for next week."*
5. **Confirm task creation:** Review the **Proposed Execution Task (Confirmation Required)** card and click **Confirm & Save Task** (nothing is saved prior to clicking confirm).
6. **Verify in Task Manager:** Navigate to **Task Manager** and see the newly saved task tagged `Source: AI Analyst (Confirmed)`.
7. **Update task status:** Change its status inline from `Todo` to `In Progress`.
8. **Refresh browser & confirm persistence:** Reload the page and verify the task and its `In Progress` status persist from `localStorage`.
9. **Edit campaign spend:** Go to **Campaign Manager**, edit `Student Referrals (C05)` actual spend from `₹19,000` to `₹40,000` (live CPA updates immediately to `₹145.45`), and observe Overview Dashboard spend (`₹2,95,000`) and Blended CPA (`₹143.90`) update instantaneously.
10. **Re-query AI Analyst:** Ask *"Which campaign has the lowest cost per unique verified attendee now, and what is Student Referrals' updated spend and CPA?"* → confirm the analyst immediately cites `Organic Search (C06)` at **₹71.79** as #1 and reports `Student Referrals (C05)` at **₹40,000 / ₹145.45 CPA**.

---

## 22. Testing Performed and Actual Test Outcomes

All tests below were actually executed against the built codebase and running application (`http://localhost:3000`):

### Automated Build, Typecheck & Unit Tests
- **`npm run build` (`vite build`):** **Passed** cleanly with zero errors.
- **`npm run lint` (`tsc --noEmit`):** **Passed** with zero TypeScript errors.
- **Deterministic Analytics Unit Tests (`npx tsx --test src/utils/analyticsEngine.test.ts`):** **5/5 Passed**:
  1. Stable-ID deduplication & exact baseline KPIs at `2025-04-20` (3,625 external people, 2,800 external regs, 2,500 confirmed, 2,050 unique verified attendees, ₹2,74,000 net spend, ₹133.66 blended CPA).
  2. Versioned `Targets` selection (`2025-03-14` launch plan vs. `2025-03-15` revised plan) and event-close spend before post-event credits (`₹2,76,500` on `2025-04-13`).
  3. Campaign CPA ranking and immediate recalculation on scenario spend edits (`Paid Social` ₹93k → ₹83k yields ₹244.12 CPA).
  4. Analyst context overdue task detection, Bengaluru forecast separation, and unavailable-data disclosures (venue capacity, demographics).
  5. Custom zero-attendee campaign visibility in `buildAnalystContext` and remaining budget recalculation on budget edits.

### Live Headless Chromium QA Suite (Playwright CLI)

| Test Suite | Scope Executed | Actual Outcome | Real Defects Found & Fixed During QA |
| --- | --- | --- | --- |
| **TEST A — Data & Excel Import** | Uploaded actual `Attendee Dataset.xlsx` via `#excel-upload-input` into IndexedDB; audited all 9 worksheets, external counts, campaign spend, and cross-campaign/same-day duplicate attendance invariants. | **PASS** — Exact parity between uploaded `.xlsx` and bundled baseline (`3,625` / `2,800` / `2,500` / `2,050` / `₹2,74,000`; `3,250` verified events incl. `725` both-day & `475` same-day repeats collapsed cleanly to `2,050` unique `person_id`s with `0` double-counting). | Replaced hardcoded `"3 name collisions protected"` string in Settings with dynamic `analytics.audit.duplicateNameCollisions`. |
| **TEST B — Dashboard & Campaigns** | Verified all 9 KPIs, edited `Paid Social` budget (`₹95k → ₹115k`), created custom campaigns (`BLR Tech Roadshow`, `BLR Campus Roadshow`), tested deletion + new campaign ID creation, and tested Overview single-campaign filtering. | **PASS** — Remaining budget (`₹26k → ₹46k`), approved pool (`₹300k → ₹320k`), custom campaign totals (`2,250` attendees, `₹2,92,000` spend, `₹129.78` CPA), tables, and charts updated immediately. | Fixed 3 real bugs: (1) custom campaign ID collision after deleting an earlier custom campaign (`C08`/`C09` → now uses `maxId + 1`), (2) Overview campaign charts and External Registrations subtitle now scope to active `campaignFilter`, (3) added live budget utilisation % & remaining budget to edit modal preview. |
| **TEST C — Task Manager & Persistence** | Created task `TSK-107`, edited title/priority/description, updated status inline to `In Progress`, performed full browser reload, verified persistence. | **PASS** — Both the edited `In Progress` task (`localStorage`) and uploaded Excel dataset (`IndexedDB`) survived full reload. | None. |
| **TEST D — AI Chatbot Grounding & Post-Edit Re-Query** | Asked baseline questions (lowest CPA, why better, actual attendance, stretch target progress, venue capacity, unavailable figures), edited `C05` spend (`₹19k → ₹40k`), and re-queried in-app. | **PASS (with free-tier quota note)** — Baseline answers matched exact deterministic data and disclosed missing fields; post-edit query immediately switched lowest CPA to `Organic Search (C06)` at **₹71.79** and reported `C05` at **₹40,000 / ₹145.45 CPA (160% budget)**. | Fixed 4 real bugs: (1) added exponential backoff retry on transient Gemini `503 UNAVAILABLE` spikes, (2) parsed upstream API errors cleanly (`429`/`503`/`403`) instead of exposing raw JSON as HTTP `500`, (3) stripped orphaned user+error turn pairs from chat history, (4) included 0-attendee custom campaigns in `buildAnalystContext`. *Observed note:* Repeated back-to-back QA calls triggered the free-tier `gemini-4-hydrogen` daily cap (`429 RESOURCE_EXHAUSTED`, 20 req/day), which the UI now displays clearly with guidance to configure a billing-enabled key in Settings > Secrets. |
| **TEST E — AI Execution Task Proposal** | Prompted *"Create a Student Referral optimisation task for next week."* Checked task count before confirmation (`6`), clicked **Confirm & Save Task**, verified count (`7`) and appearance in Task Manager. | **PASS** — Task waited for explicit user confirmation and appeared in Task Manager as `AI Analyst (Confirmed)` only after clicking confirm. | Fixed runaway bracketed metadata tags observed in an earlier low-latency `proposedTask.title` response by tightening schema field descriptions and adding server-side `sanitizeShortText()`. |

---

## 23. Setup Instructions

### Prerequisites
- Node.js 20+ (tested on Node.js 22)
- npm
- A Gemini API key (`GEMINI_API_KEY`) for the embedded AI Growth Analyst

### Local Development Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="your_gemini_api_key_here"
   APP_URL="http://localhost:3000"
   ```
3. **Run the development server (Express + Vite middleware on port 3000):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. The bundled original CampusFest dataset loads automatically on startup.
4. **Run verification commands:**
   ```bash
   npm run lint
   npm run build
   npx tsx --test src/utils/analyticsEngine.test.ts
   ```

---

## 24. Deployment and Sharing Instructions

### Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```
The Express server (`server.ts`) serves the compiled Vite bundle from `/dist` and handles `GET /api/health` and `POST /api/analyst` on `PORT` (default `3000`, bound to `0.0.0.0`).

### Deployment in Google AI Studio / Cloud Run
- Set `GEMINI_API_KEY` in the **Settings > Secrets** panel (never commit keys to the repository).
- Because `/public/data/historicalDataset.json` is bundled directly in the repository and copied into `/dist`, any reviewer opening the shared deployment link immediately gets the full, verified CampusFest historical dataset with zero manual file setup.
- Reviewers can also upload their own `.xlsx` copy of `Attendee Dataset.xlsx` in **Settings & Data Import**, export a portable JSON backup of their scenario/tasks, or click **Restore Original Data** at any time.

---

## 25. Known Limitations

To stay completely transparent about what this application does and does not do:

1. **Browser-Local Persistence Only (No Multi-User Backend Database):**
   - Uploaded Excel workbooks are stored in the user's browser **IndexedDB**, and scenario edits (Layer B), forecast settings (Layer C), and tasks (Layer D) are stored in the user's browser **`localStorage`**.
   - There is **no** server-side database (no Firestore, PostgreSQL, or Cloud SQL), no user authentication, and no cross-device/real-time multi-user sync. Clearing browser site data resets local edits back to the bundled baseline.
2. **No Live Ad-Platform or Ticketing Integrations:**
   - The app does not connect to Meta Ads, Google Ads, Instagram, ticketing gateways, email ESPs, or QR scanner hardware. All external data enters via the bundled workbook or manual `.xlsx` import.
3. **Synthetic Dataset & Missing Source Fields:**
   - The supplied workbook is synthetic (`fictional = true`) and omits venue capacity, ticket pricing/revenue, student demographics, per-campaign historical budget caps, diminishing return curves, event-day Apr 12–13 marketing logs, and post-event surveys.
4. **Linear CPA Modelling:**
   - Scenario and AI what-if projections assume linear CPA unless the user manually edits both spend and expected attendees; true channel saturation curves are unavailable in source data.
5. **AI Analyst API Quota:**
   - Free-tier Gemini API keys enforce strict daily/minute rate limits (during QA, `gemini-4-hydrogen` hit a 20 requests/day free-tier limit). A billing-enabled `GEMINI_API_KEY` is recommended for heavy multi-turn usage.
6. **AI Chat Thread Persistence:**
   - Chat messages persist while switching between tabs during a session, but are intentionally cleared on full browser reload (unlike tasks, scenarios, forecasts, and uploaded workbooks, which persist across reloads).

---

## 26. Future Improvements

- **Cloud Persistence & Team Collaboration:** Add authentication and a hosted database (e.g., PostgreSQL or Firestore) so growth team members (`Meera Iyer`, `Arjun Verma`, `Nisha Rao`, `Dev Malhotra`) share live scenarios, comments, and task updates across devices.
- **Venue Capacity & Gate-Throughput Module:** Once Bengaluru venue fire-safety caps and scanner lane throughput are confirmed, integrate hard capacity alerts and wave-based admission pacing into Overview and Forecast views.
- **Diminishing-Returns Curve Simulator:** Replace linear CPA what-if assumptions with configurable channel elasticity/saturation sliders and confidence intervals (p10 / p50 / p90 attendance projections).
- **Automated Channel Connectors & Scheduled Ingestion:** Sync live registration webhooks, QR gate check-in streams, and ad spend exports directly into the deterministic engine.
- **Cohort & Reminder Automation:** Export opt-out-compliant reminder audiences (strictly suppressing `opted_out` contacts) for pre-event show-up recovery campaigns.

---

## 27. Sources and References

- **RISA Labs Growth APM Assignment Brief:** `IIT Madras - RISA Labs Growth APM Assignment.pdf` (Challenge A — Attendee Growth, submission structure, Growth Center requirements, and evaluation criteria).
- **Supplied Historical Workbook:** `Attendee Dataset.xlsx` (synthetic CampusFest 2025 workbook including `Read Me` data dictionary and 9 operational data worksheets, bundled losslessly in `/public/data/historicalDataset.json`).
- **Google GenAI TypeScript SDK Documentation:** `@google/genai` (`generateContent`, structured JSON `responseSchema`, `ThinkingLevel`).
- **SheetJS (`xlsx`) & Recharts Documentation:** Client-side Excel workbook parsing and responsive SVG charting.

---

## 28. Tools Used and Their Plans

| Tool / Service | Role in Project | Plan / Tier Used |
| --- | --- | --- |
| **Google AI Studio Build** | Full-stack application development, preview hosting, and Gemini API runtime environment | Standard AI Studio workspace |
| **Gemini API (`@google/genai`, `gemini-4-hydrogen`)** | Server-side AI Growth Analyst powering `/api/analyst` with structured JSON outputs | Free tier API key (subject to daily request quota; upgradeable via Settings > Secrets) |
| **React, TypeScript, Vite, Tailwind CSS, Express** | Frontend UI, deterministic analytics engine, and Node.js API server | Open-source (MIT) |
| **Recharts & Lucide React** | Interactive funnel, timeline, budget, and CPA charts + UI icons | Open-source (MIT / ISC) |
| **SheetJS (`xlsx`)** | Client-side `.xlsx` / `.xls` Excel parsing for runtime workbook imports | Community Edition (Apache-2.0) |
| **Playwright CLI & Node `node:test`** | Automated unit testing and live headless Chromium E2E QA verification | Open-source (Apache-2.0 / MIT) |

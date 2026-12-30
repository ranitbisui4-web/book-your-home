# CampusNest — Full-Stack Installable Web App (PWA)

Built directly from **CampusNest: Full-Stack Web Project Plan** (`CampusNest Full-Stack Web Project Plan.pdf`).

> **Money rule:** This version takes no payments in the app. Rent, vegetables, and books are paid directly by UPI or cash.

## What's Included

- **Responsive Installable PWA** (`Next.js 15`, `TypeScript strict`, `Tailwind CSS`, accessible design system tokens from Section 4.6, `Noto Sans` & `Noto Sans Bengali`, bilingual **English / বাংলা** switcher, `manifest.webmanifest`, `sw.js`)
- **All 6 Domain Modules (`src/modules/`)**:
  - `stays` — L0–L3 trust levels, true monthly cost including commute, 48-hour bed hold (one hold per bed & per student), vacancy staleness (5d unconfirmed / 10d hidden), odd-price & duplicate-photo detection, broker fee disclosure, parent share link, NO religion/caste filters
  - `mystay` — Private move-in/move-out photos & deposit terms, UPI/cash rent receipts with owner confirmation, maintenance complaints
  - `mess` — Daily meal marks (10 pm IST lock), market spending ledger, auto-linked delivered veg orders, exact formula (`meal rate = spending ÷ meals`, `dues = meals × rate + fixed share − already spent`), one-tap month close & manager rotation
  - `veg` — Daily market price board, ₹150 minimum, ₹10 delivery fee to partner, 9 pm IST cutoff, repeat last order, weekly standing order, out-of-stock replace/skip, >15% market price check, 4-digit delivery code check, pilot ₹200 round guarantee
  - `books` — ZXing ISBN barcode scan + Open Library lookup, course/semester/subject search, 60%/45%/30% price guide, MRP cap, original-printed-only check, max 30 active listings/student, 48h single-buyer reservation, free books, semester bundles, wanted list alerts
  - `reports` — Community moderation queue, 3-strike ladder (warning → 7d block → ban), audit log, verified-only reviews, clearly labelled `Sponsored` local offers
- **Role-Based Portals**:
  - Student: `/`, `/stays`, `/stays/[id]`, `/stays/compare`, `/shortlist/[token]`, `/mystay`, `/mess`, `/veg`, `/books`, `/books/[id]`
  - Owner: `/owner`
  - Delivery Partner: `/partner`
  - Field Verifier: `/verifier`
  - Admin: `/admin`
  - Account (18+, DPDP consent, export/delete, notification prefs, quick demo switcher): `/account`
  - Legal & Community Rules (Grievance Officer, DPDP, FSSAI, Aadhaar, Copyright, Sponsors): `/legal`
- **Full Production Supabase Blueprint (`supabase/`)**:
  - `supabase/migrations/0001_campusnest_schema.sql` (PostGIS + all tables + partial unique indexes `one_hold_per_bed`, `one_hold_per_student`, `one_buyer_per_book`, `one_meal_mark_per_day`)
  - `supabase/migrations/0002_rls_policies.sql` (Row-Level Security on every table)
  - `supabase/seed.sql` (Jadavpur University area starter data)
  - `supabase/functions/` (`lock-veg-orders-9pm`, `vacancy-staleness-check`, `close-mess-month`)
- **Zero-Config Local Persistence**: Runs immediately out of the box using `.data/campusnest.json` with signed HMAC HTTP-only session cookies so every API rule & role check executes for real before connecting live Supabase credentials.

## Quick Start

```bash
npm install
npm run dev
```

Visit `http://localhost:3000`. Use **Account → Quick switch demo profile** to test Student, Owner, Delivery Partner, Field Verifier, and Admin roles.

## Demo Accounts

| Name | Email | Roles |
| --- | --- | --- |
| Arjun Chatterjee | `arjun.student@campusnest.in` | `student` |
| Priya Sen | `priya.student@campusnest.in` | `student` |
| Subrata Ghosh | `subrata.owner@campusnest.in` | `owner` |
| Bikash Mondal | `bikash.partner@campusnest.in` | `delivery_partner` |
| Ananya Roy | `ananya.verifier@campusnest.in` | `verifier` |
| Sourav Mukherjee | `admin@campusnest.in` | `admin`, `verifier`, `student` |

## Testing

```bash
npm run typecheck    # TypeScript strict check
npm test             # Vitest unit tests covering TC-03, TC-05, TC-06, TC-07, TC-08, TC-09 & strikes
npm run build        # Production Next.js build
npm run test:e2e     # Playwright end-to-end tests
```

# Campaign Email Distribution Agent

A production-grade political campaign lifecycle email engine that ingests voter contact data, scores supporters using political science models, selects the right message strategy for each person, generates compliance-checked email copy using Claude AI, and queues it for human review before sending.

Built as a portfolio demonstration of rules + LLM hybrid AI systems. Not a black-box prompt, but a full decision engine.

---

## What It Does

- **Ingests** VAN supporter data (mock for demo, real API toggle via env var)
- **Scores** each contact using recency, turnout likelihood, donation history, volunteer history, and election proximity
- **Segments** supporters into 7 political science-based groups (Strong Supporter, Persuadable, Lapsed, High-Value Donor, etc.)
- **Selects strategy** automatically using a 35-cell Phase x Segment matrix (mobilization, persuasion, reinforcement, conversion, reactivation)
- **Generates** personalized email copy via Claude AI using structured JSON output, not open-ended prompts
- **Validates** every email against 11 hard legal compliance rules before it can be approved
- **Queues** emails for human review with approve / reject workflow
- **Sends** via Resend with full spam-filter compliance headers (DKIM, List-Unsubscribe, one-click opt-out)
- **Suppresses** opted-out contacts automatically and never re-emails them

---

## Campaign Lifecycle Phases

| Phase | Goal | Email Strategy |
|---|---|---|
| Pre-Launch | Build identity, list growth | Narrative, values, introduction |
| Persuasion | Move undecideds | Issue contrast, credibility, local relevance |
| Mobilization | Convert supporters to volunteers/donors | Urgency, social proof, action steps |
| GOTV | Increase turnout | Logistics, deadline reminders, "your vote matters" |
| Post-Event | Retain and re-activate | Thanks, accountability, next steps |

---

## Compliance Engine

Every generated email is blocked from sending unless it passes all of the following:

| Rule | Legal Source |
|---|---|
| "Paid for by [full committee name]" present | FEC 11 CFR 110.11 |
| "Not authorized by any candidate" for PAC/IE emails | 52 U.S.C. § 30120 |
| Unsubscribe mechanism present | CAN-SPAM 15 U.S.C. § 7704(a)(3) |
| Physical mailing address present | CAN-SPAM 15 U.S.C. § 7704(a)(5) |
| No deceptive subject line patterns (Re:, Fwd:, etc.) | CAN-SPAM 15 U.S.C. § 7704(a)(2) |
| No voter suppression content | 18 U.S.C. § 594 |
| No fabricated statistics or unresolved placeholders | FEC policy |
| No false impersonation of candidate or committee | 52 U.S.C. § 30124 / 11 CFR 110.16 |
| Candidate/campaign name identified | FEC 11 CFR 110.11 |
| AI-generated content disclosure | CA AB 2355 (Jan 2025) / FEC Interpretive Rule |
| Minnesota "Prepared and paid for by" format | Minn. Stat. § 211B.04 |

State-specific warnings also fire for California (FPPC), Washington (PDC), and Colorado (SOS) campaigns.

---

## Three-Layer Architecture

```
┌─────────────────────────────────────────────────────────┐
│  DATA LAYER                                              │
│  VAN API (real) or Supabase mock data                   │
│  Supporter: name, district, support score, turnout,     │
│  donation history, volunteer hours, issue tags, recency │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│  STRATEGY LAYER                                          │
│  scorer.ts    -> recency score, pressure score, segment │
│  strategy.ts  -> Phase x Segment -> objective + framing │
│                 (35-cell matrix, no AI involved here)   │
└────────────────────────┬────────────────────────────────┘
                         │
┌────────────────────────▼────────────────────────────────┐
│  GENERATION LAYER                                        │
│  claude-prompts.ts -> structured JSON prompt to Claude  │
│  compliance.ts     -> 11 hard legal blocks + warnings   │
│  email-sender.ts   -> Resend + suppression + headers    │
└─────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router) + Tailwind CSS |
| Database | Supabase (PostgreSQL) |
| AI / Email Generation | Claude API (`claude-sonnet-4-6`) via Anthropic SDK |
| Email Delivery | Resend (free tier: 3,000 emails/month) |
| Data Source | NGP VAN API (mock toggle for demo) |
| Deployment | Vercel (free Hobby tier) |
| Language | TypeScript |

---

## Features

- Dark political navy theme dashboard
- Campaign phase selector (5 phases, one click to switch)
- Supporter table with segment badges, recency score bars, issue tags, and batch selection
- Email generator panel: select supporters + phase, then score, strategize, draft, and validate in one flow
- Email preview with subject, preview text, body, and CTA rendered exactly as sent
- Compliance panel shows every error and warning with the exact statute cited
- Approve / Reject workflow before any email can be dispatched
- Email queue with status filters (pending / approved / sent / rejected)
- One-click send to real inboxes via Resend
- Unsubscribe page auto-generated per email and instantly suppresses the contact

---

## Pages

| Page | Route | Purpose |
|---|---|---|
| Dashboard | `/` | Phase selector, segment breakdown, recent queue preview |
| Supporters | `/supporters` | Filter, search, select, batch generate |
| Generate | `/generate` | Live email generation with compliance review |
| Queue | `/queue` | Approve, reject, and send emails |

---

## Setup

### Prerequisites
- Node.js 18+
- Supabase account (free) at [supabase.com](https://supabase.com)
- Anthropic API key at [console.anthropic.com](https://console.anthropic.com)
- Resend account (free, optional for sending) at [resend.com](https://resend.com)

### 1. Clone and install

```bash
git clone https://github.com/Enterprise-Pursuits/campaign-email-agent.git
cd campaign-email-agent
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in your keys. See `.env.example` for all required and optional values.

### 3. Set up Supabase database

1. Create a new project at [supabase.com](https://supabase.com)
2. Go to **Database > SQL Editor > New query**
3. Paste the contents of `supabase/schema.sql` and run it

### 4. Run locally

```bash
npm run dev
# Open http://localhost:3000
```

### 5. Seed mock data

Open the dashboard and click **Seed Mock Data**. This generates 100 realistic mock supporters and runs the scoring engine automatically.

### 6. Deploy to Vercel

```bash
npm install -g vercel
vercel --prod
```

Or connect your GitHub repo in the [Vercel dashboard](https://vercel.com) and it deploys on every push.

> **Important:** Deploy this as a **new Vercel project**. Do not connect it to any existing project.

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Claude API key for email generation |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase service role key (server-side writes) |
| `USE_MOCK_DATA` | Yes | `true` for demo, `false` for real VAN API |
| `CAMPAIGN_NAME` | Yes | Full campaign name |
| `CANDIDATE_NAME` | Yes | Candidate's full name |
| `PAID_FOR_BY` | Yes | Exact FEC-registered committee name |
| `CAMPAIGN_PHYSICAL_ADDRESS` | Yes | Street address or USPS-registered PO Box (CAN-SPAM required) |
| `COMMITTEE_TYPE` | Yes | `authorized` or `unauthorized` (FEC Category A vs C) |
| `IS_FEDERAL_RACE` | Yes | `true` for FEC rules, `false` for state agency rules |
| `CAMPAIGN_STATE` | Yes | Two-letter state code (triggers state compliance checks) |
| `ELECTION_DATE` | Yes | `YYYY-MM-DD` format |
| `INCLUDE_AI_DISCLOSURE` | Yes | `true` to insert AI disclosure (required in CA) |
| `RESEND_API_KEY` | Optional | Resend API key, required to actually send emails |
| `FROM_EMAIL` | Optional | Sender address on your verified Resend domain |
| `NEXT_PUBLIC_BASE_URL` | Optional | Your Vercel URL, used in unsubscribe links |
| `VAN_API_KEY` | Optional | NGP VAN API key, only needed when `USE_MOCK_DATA=false` |

---

## VAN API Integration

The data layer is pluggable. When `USE_MOCK_DATA=true`, the app pulls from Supabase-seeded mock data. When set to `false`, it calls the NGP VAN REST API.

To enable real VAN data:
1. Request an API key from your VAN account under **API Integrations**
2. Set `USE_MOCK_DATA=false` and `VAN_API_KEY=your_key` in `.env.local`
3. The rest of the system (scoring, strategy, generation, compliance, sending) works identically

---

## Spam Filter Compliance

All outgoing emails include:

- `List-Unsubscribe` header (RFC 2369), required by Gmail and Yahoo for bulk senders since Feb 2024
- `List-Unsubscribe-Post` header (RFC 8058), enables one-click unsubscribe directly in Gmail
- `Precedence: bulk` header, signals bulk mail to receiving servers
- Multipart sending (HTML + plain text), HTML-only emails score higher in spam filters
- Suppression list checked before every send, opted-out contacts are never emailed again
- DKIM auto-signed by Resend after you verify your domain

---

## Author

**AI Solutions Engineer:** Chad Smith, Ed.S.
Built under [Enterprise Pursuits](https://github.com/Enterprise-Pursuits) as part of an AI Solutions Engineer portfolio.

*Demonstrates hybrid rules + LLM architecture for regulated-domain AI automation. Not affiliated with any political campaign or party.*

---

## Copyright

Copyright (c) 2026 Enterprise Pursuits. All rights reserved.

This software and its source code are the exclusive intellectual property of Enterprise Pursuits. Viewing this repository for personal education or evaluation purposes is permitted. Any reproduction, distribution, modification, sublicensing, commercial use, or deployment of this software, in whole or in part, without express written authorization from Enterprise Pursuits is strictly prohibited.

To license this technology for your organization or campaign, or to engage Chad Smith, Ed.S. as an AI Solutions Engineer, contact: [github.com/Enterprise-Pursuits](https://github.com/Enterprise-Pursuits)

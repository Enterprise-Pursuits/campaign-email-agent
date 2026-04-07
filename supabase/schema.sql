-- Campaign Email Distribution Agent — Supabase Schema
-- Run this in your Supabase SQL Editor (Database > SQL Editor > New query)

-- ============================================================
-- SUPPORTERS TABLE
-- Mirrors VAN contact data. Seeded with mock data in dev.
-- ============================================================
CREATE TABLE IF NOT EXISTS supporters (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  van_id              TEXT UNIQUE NOT NULL,
  first_name          TEXT NOT NULL,
  last_name           TEXT NOT NULL,
  email               TEXT NOT NULL,
  district            TEXT,
  city                TEXT,
  state               TEXT DEFAULT 'IL',

  -- VAN Scores (1=strong supporter, 5=strong opponent)
  support_score       INTEGER CHECK (support_score BETWEEN 1 AND 5),
  turnout_score       NUMERIC(5,2) DEFAULT 0,
  donation_likelihood NUMERIC(5,2) DEFAULT 0,
  volunteer_propensity NUMERIC(5,2) DEFAULT 0,

  -- Engagement History
  issue_tags          TEXT[] DEFAULT '{}',
  total_donated       NUMERIC(10,2) DEFAULT 0,
  volunteer_hours     NUMERIC(8,2) DEFAULT 0,
  last_contact_date   TIMESTAMPTZ,
  last_action_type    TEXT,
  events_attended     INTEGER DEFAULT 0,
  opted_in            BOOLEAN DEFAULT true,

  -- Computed by scoring engine (updated on PUT /api/ingest)
  segment             TEXT,
  recency_score       NUMERIC(5,2) DEFAULT 0,

  created_at          TIMESTAMPTZ DEFAULT now(),
  updated_at          TIMESTAMPTZ DEFAULT now()
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_supporters_segment ON supporters(segment);
CREATE INDEX IF NOT EXISTS idx_supporters_support_score ON supporters(support_score);
CREATE INDEX IF NOT EXISTS idx_supporters_opted_in ON supporters(opted_in);
CREATE INDEX IF NOT EXISTS idx_supporters_district ON supporters(district);

-- ============================================================
-- EMAIL QUEUE TABLE
-- Stores Claude-generated emails pending human review
-- ============================================================
CREATE TABLE IF NOT EXISTS email_queue (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supporter_id        UUID REFERENCES supporters(id) ON DELETE CASCADE,

  campaign_phase      TEXT NOT NULL,
  objective           TEXT NOT NULL,
  segment             TEXT NOT NULL,

  -- Email Content
  subject             TEXT NOT NULL,
  preview_text        TEXT,
  body                TEXT NOT NULL,
  cta_text            TEXT,
  cta_url             TEXT,

  -- Strategy Metadata
  rationale           TEXT,
  compliance_passed   BOOLEAN DEFAULT false,
  compliance_notes    TEXT[] DEFAULT '{}',

  -- Workflow Status
  status              TEXT DEFAULT 'pending'
                        CHECK (status IN ('pending', 'approved', 'sent', 'rejected')),

  -- Unique token for one-click unsubscribe URL (CAN-SPAM + Gmail 2024 requirement)
  -- Format: /api/unsubscribe?token={unsubscribe_token}
  unsubscribe_token   TEXT UNIQUE DEFAULT gen_random_uuid()::text,

  -- Timestamps
  generated_at        TIMESTAMPTZ DEFAULT now(),
  sent_at             TIMESTAMPTZ,
  opened_at           TIMESTAMPTZ,
  clicked_at          TIMESTAMPTZ
);

-- ============================================================
-- SUPPRESSION LIST
-- Stores opted-out emails. Checked before every send.
-- CAN-SPAM 15 U.S.C. § 7704(a)(4): honor opt-outs within 10 business days.
-- ============================================================
CREATE TABLE IF NOT EXISTS suppression_list (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           TEXT UNIQUE NOT NULL,
  opted_out_at    TIMESTAMPTZ DEFAULT now(),
  source          TEXT DEFAULT 'unsubscribe_link' -- 'unsubscribe_link' | 'manual' | 'bounce' | 'complaint'
);

CREATE INDEX IF NOT EXISTS idx_suppression_email ON suppression_list(email);

CREATE INDEX IF NOT EXISTS idx_queue_status ON email_queue(status);
CREATE INDEX IF NOT EXISTS idx_queue_supporter ON email_queue(supporter_id);
CREATE INDEX IF NOT EXISTS idx_queue_generated_at ON email_queue(generated_at DESC);

-- ============================================================
-- CAMPAIGN CONFIG TABLE
-- Single-row config for the active campaign
-- ============================================================
CREATE TABLE IF NOT EXISTS campaign_config (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_name         TEXT NOT NULL DEFAULT 'Smith for Congress',
  candidate_name        TEXT NOT NULL DEFAULT 'Jane Smith',
  current_phase         TEXT NOT NULL DEFAULT 'pre_launch'
                          CHECK (current_phase IN ('pre_launch', 'persuasion', 'mobilization', 'gotv', 'post_event')),
  election_date         DATE DEFAULT '2026-11-03',

  -- FEC / CAN-SPAM required fields
  paid_for_by           TEXT NOT NULL DEFAULT 'Smith for Congress',
  -- CAN-SPAM 15 U.S.C. § 7704(a)(5): valid physical postal address required in every email
  physical_address      TEXT NOT NULL DEFAULT 'P.O. Box 1234, Springfield, IL 62701',
  website_url           TEXT DEFAULT 'https://smithforcongress.com',
  unsubscribe_url       TEXT DEFAULT '{{UNSUBSCRIBE_LINK}}',

  -- FEC 52 U.S.C. § 30120: authorized = candidate's own committee (Category A);
  -- unauthorized = PAC / independent expenditure (Category C — requires "not authorized by any candidate" language)
  committee_type        TEXT NOT NULL DEFAULT 'authorized'
                          CHECK (committee_type IN ('authorized', 'unauthorized')),

  -- true = FEC federal rules apply; false = state agency rules govern
  is_federal_race       BOOLEAN NOT NULL DEFAULT true,

  -- Two-letter state code — triggers state-specific compliance checks (CA, MN, WA, CO)
  state                 TEXT NOT NULL DEFAULT 'IL',

  -- Optional: FEC-registered committee ID (e.g. C00123456) for audit trail
  fec_committee_id      TEXT,

  -- AI disclosure: CA AB 2355 (effective Jan 1 2025) requires disclosure on AI-generated political ads
  include_ai_disclosure BOOLEAN NOT NULL DEFAULT true,

  created_at            TIMESTAMPTZ DEFAULT now(),
  updated_at            TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- Allow anon reads (dashboard) and service role writes (API)
-- ============================================================
ALTER TABLE supporters ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_config ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS automatically.
-- Anon key can read supporters and config (for dashboard):
CREATE POLICY "anon_read_supporters" ON supporters
  FOR SELECT USING (true);

CREATE POLICY "anon_read_queue" ON email_queue
  FOR SELECT USING (true);

CREATE POLICY "anon_read_config" ON campaign_config
  FOR SELECT USING (true);

-- All writes go through service role (API routes use SUPABASE_SERVICE_ROLE_KEY)

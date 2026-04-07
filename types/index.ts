// VAN support score: 1=strong supporter → 5=strong opponent
export type SupportScore = 1 | 2 | 3 | 4 | 5;

export type IssueTag =
  | "climate"
  | "economy"
  | "healthcare"
  | "education"
  | "housing"
  | "immigration"
  | "gun_safety"
  | "infrastructure"
  | "veterans"
  | "childcare";

export type LastActionType =
  | "donated"
  | "volunteered"
  | "attended_event"
  | "signed_petition"
  | "phone_banked"
  | "canvassed"
  | null;

export type SupporterSegment =
  | "strong_supporter"      // Score 1, high turnout — reinforce and mobilize
  | "lean_supporter"        // Score 2, moderate engagement — solidify commitment
  | "persuadable"           // Score 3 — issue-based conversion
  | "high_value_donor"      // Significant donation history — steward and re-engage
  | "volunteer_champion"    // High volunteer hours — mobilize leadership
  | "lapsed_supporter"      // Was engaged, gone cold — reactivate
  | "low_propensity_voter"; // Supports us, unlikely to turn out — GOTV focus

export type CampaignPhase =
  | "pre_launch"    // Build identity, list growth, narrative
  | "persuasion"    // Move undecideds, issue contrast
  | "mobilization"  // Convert supporters → volunteers/donors
  | "gotv"          // Turnout logistics, deadline urgency
  | "post_event";   // Thank, retain, reactivate

export type EmailObjective =
  | "welcome"
  | "persuade"
  | "mobilize_volunteer"
  | "mobilize_donate"
  | "gotv"
  | "reactivate"
  | "reinforce"
  | "thank_you";

export type PoliticalFraming =
  | "mobilization"
  | "persuasion"
  | "reinforcement"
  | "conversion"
  | "reactivation";

export interface RawSupporter {
  id: string;
  van_id: string;
  first_name: string;
  last_name: string;
  email: string;
  district: string;
  city: string;
  state: string;
  support_score: SupportScore;
  turnout_score: number;        // 0–100
  donation_likelihood: number;  // 0–100
  volunteer_propensity: number; // 0–100
  issue_tags: IssueTag[];
  total_donated: number;        // lifetime dollars
  volunteer_hours: number;
  last_contact_date: string | null;
  last_action_type: LastActionType;
  events_attended: number;
  opted_in: boolean;
  created_at: string;
  updated_at: string;
}

export interface ScoredSupporter extends RawSupporter {
  recency_score: number;   // 0–100
  pressure_score: number;  // 0–100 — increases as election nears
  segment: SupporterSegment;
}

export interface EmailStrategy {
  objective: EmailObjective;
  framing: PoliticalFraming;
  urgency: "low" | "medium" | "high" | "critical";
  personalization_focus: string[];
  phase_context: string;
}

export interface GeneratedEmail {
  subject: string;
  preview_text: string;
  body: string;
  cta_text: string;
  cta_url_placeholder: string;
  rationale: string;
  compliance_notes: string[];
}

export interface ComplianceResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
}

export interface QueuedEmail {
  id: string;
  supporter_id: string;
  supporter_name: string;
  supporter_email: string;
  campaign_phase: CampaignPhase;
  objective: EmailObjective;
  segment: SupporterSegment;
  subject: string;
  preview_text: string;
  body: string;
  cta_text: string;
  cta_url: string;
  rationale: string;
  compliance_passed: boolean;
  compliance_notes: string[];
  status: "pending" | "approved" | "sent" | "rejected";
  generated_at: string;
  sent_at: string | null;
}

export interface CampaignConfig {
  campaign_name: string;
  candidate_name: string;
  current_phase: CampaignPhase;
  election_date: string;
  paid_for_by: string;           // Full legally-registered committee name (FEC/state)
  physical_address: string;      // Required by CAN-SPAM — street address or registered PO Box
  website_url: string;
  unsubscribe_url: string;
  // FEC / state compliance
  committee_type: "authorized" | "unauthorized"; // authorized = candidate's own cmte; unauthorized = PAC/IE
  is_federal_race: boolean;      // true = FEC rules; false = state agency rules govern
  state: string;                 // Two-letter state code — triggers state-specific rule checks
  fec_committee_id?: string;     // Optional — FEC-registered ID (e.g. C00123456)
  include_ai_disclosure: boolean; // true = insert AI-generated content disclosure (required in CA, best practice everywhere)
}

import type {
  CampaignPhase,
  SupporterSegment,
  EmailStrategy,
  EmailObjective,
  PoliticalFraming,
  ScoredSupporter,
} from "@/types";

const PHASE_CONTEXT: Record<CampaignPhase, string> = {
  pre_launch:
    "The campaign is in its early narrative-building stage. Focus on introducing the candidate's values, story, and vision. Build emotional connection and list growth.",
  persuasion:
    "The campaign is in the persuasion window. Focus on issue contrast, local relevance, and credibility. Move undecideds with evidence-based arguments.",
  mobilization:
    "The campaign needs to convert supporters into active participants. Create urgency around volunteering, donating, and spreading the message.",
  gotv:
    "Get Out The Vote phase. Turnout is everything. Provide logistics, remind about deadlines, and use social proof. Every vote matters.",
  post_event:
    "Post-primary or post-event phase. Thank supporters, share accountability updates, and outline the next chapter of the campaign.",
};

type StrategyMatrix = Record<
  CampaignPhase,
  Record<SupporterSegment, Omit<EmailStrategy, "phase_context">>
>;

const STRATEGY_MATRIX: StrategyMatrix = {
  pre_launch: {
    strong_supporter: {
      objective: "reinforce",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["values alignment", "early supporter identity"],
    },
    lean_supporter: {
      objective: "reinforce",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["issue affinity", "candidate story"],
    },
    persuadable: {
      objective: "welcome",
      framing: "persuasion",
      urgency: "low",
      personalization_focus: ["shared values", "local issues"],
    },
    high_value_donor: {
      objective: "mobilize_donate",
      framing: "mobilization",
      urgency: "low",
      personalization_focus: ["founding donor status", "impact narrative"],
    },
    volunteer_champion: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "low",
      personalization_focus: ["leadership role", "early organizing"],
    },
    lapsed_supporter: {
      objective: "reactivate",
      framing: "reactivation",
      urgency: "low",
      personalization_focus: ["past engagement", "what's new"],
    },
    low_propensity_voter: {
      objective: "reinforce",
      framing: "mobilization",
      urgency: "low",
      personalization_focus: ["easy first action", "local stakes"],
    },
  },
  persuasion: {
    strong_supporter: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "medium",
      personalization_focus: ["peer-to-peer outreach", "skill match"],
    },
    lean_supporter: {
      objective: "reinforce",
      framing: "persuasion",
      urgency: "medium",
      personalization_focus: ["issue contrast", "candidate credibility"],
    },
    persuadable: {
      objective: "persuade",
      framing: "persuasion",
      urgency: "medium",
      personalization_focus: ["issue affinity", "local impact", "contrast"],
    },
    high_value_donor: {
      objective: "mobilize_donate",
      framing: "mobilization",
      urgency: "medium",
      personalization_focus: ["funding milestone", "match opportunity"],
    },
    volunteer_champion: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "medium",
      personalization_focus: ["canvassing", "phone banking"],
    },
    lapsed_supporter: {
      objective: "reactivate",
      framing: "reactivation",
      urgency: "medium",
      personalization_focus: ["stakes reminder", "simple re-entry action"],
    },
    low_propensity_voter: {
      objective: "persuade",
      framing: "persuasion",
      urgency: "medium",
      personalization_focus: ["why this race matters locally", "ease of voting"],
    },
  },
  mobilization: {
    strong_supporter: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "high",
      personalization_focus: ["social proof", "urgency", "specific ask"],
    },
    lean_supporter: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "high",
      personalization_focus: ["first volunteer step", "community"],
    },
    persuadable: {
      objective: "mobilize_donate",
      framing: "conversion",
      urgency: "high",
      personalization_focus: ["stakes", "easy action"],
    },
    high_value_donor: {
      objective: "mobilize_donate",
      framing: "mobilization",
      urgency: "high",
      personalization_focus: ["deadline", "matching", "leadership gift"],
    },
    volunteer_champion: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "high",
      personalization_focus: ["team captain", "recruit others"],
    },
    lapsed_supporter: {
      objective: "reactivate",
      framing: "reactivation",
      urgency: "high",
      personalization_focus: ["now or never", "past commitment"],
    },
    low_propensity_voter: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "high",
      personalization_focus: ["voting logistics", "commitment device"],
    },
  },
  gotv: {
    strong_supporter: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["polling location", "bring a friend"],
    },
    lean_supporter: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["voting deadline", "your vote matters"],
    },
    persuadable: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["stakes", "polling info"],
    },
    high_value_donor: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["your investment", "bring network"],
    },
    volunteer_champion: {
      objective: "mobilize_volunteer",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["poll watching", "rides to polls", "final push"],
    },
    lapsed_supporter: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["deadline urgency", "one simple action"],
    },
    low_propensity_voter: {
      objective: "gotv",
      framing: "mobilization",
      urgency: "critical",
      personalization_focus: ["polling logistics", "social norm voting"],
    },
  },
  post_event: {
    strong_supporter: {
      objective: "thank_you",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["gratitude", "impact", "what's next"],
    },
    lean_supporter: {
      objective: "thank_you",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["results", "continued engagement"],
    },
    persuadable: {
      objective: "welcome",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["ongoing work", "community"],
    },
    high_value_donor: {
      objective: "thank_you",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["donor impact report", "stewardship"],
    },
    volunteer_champion: {
      objective: "thank_you",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["hero recognition", "hours impact"],
    },
    lapsed_supporter: {
      objective: "reactivate",
      framing: "reactivation",
      urgency: "low",
      personalization_focus: ["reconnect", "new chapter"],
    },
    low_propensity_voter: {
      objective: "thank_you",
      framing: "reinforcement",
      urgency: "low",
      personalization_focus: ["thank you for voting", "community impact"],
    },
  },
};

export function selectStrategy(
  phase: CampaignPhase,
  supporter: ScoredSupporter
): EmailStrategy {
  const base = STRATEGY_MATRIX[phase][supporter.segment];
  return {
    ...base,
    phase_context: PHASE_CONTEXT[phase],
  };
}

export function getPhaseLabel(phase: CampaignPhase): string {
  const labels: Record<CampaignPhase, string> = {
    pre_launch: "Pre-Launch",
    persuasion: "Persuasion",
    mobilization: "Mobilization",
    gotv: "GOTV",
    post_event: "Post-Event",
  };
  return labels[phase];
}

export function getSegmentLabel(segment: SupporterSegment): string {
  const labels: Record<SupporterSegment, string> = {
    strong_supporter: "Strong Supporter",
    lean_supporter: "Lean Supporter",
    persuadable: "Persuadable Voter",
    high_value_donor: "High-Value Donor",
    volunteer_champion: "Volunteer Champion",
    lapsed_supporter: "Lapsed Supporter",
    low_propensity_voter: "Low-Propensity Voter",
  };
  return labels[segment];
}

export function getObjectiveLabel(objective: EmailObjective): string {
  const labels: Record<EmailObjective, string> = {
    welcome: "Welcome",
    persuade: "Persuade",
    mobilize_volunteer: "Mobilize — Volunteer",
    mobilize_donate: "Mobilize — Donate",
    gotv: "Get Out The Vote",
    reactivate: "Reactivate",
    reinforce: "Reinforce",
    thank_you: "Thank You",
  };
  return labels[objective];
}

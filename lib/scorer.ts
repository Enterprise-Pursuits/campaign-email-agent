import type { RawSupporter, ScoredSupporter, SupporterSegment } from "@/types";

function calcRecencyScore(lastContact: string | null): number {
  if (!lastContact) return 0;
  const daysSince = Math.floor(
    (Date.now() - new Date(lastContact).getTime()) / 86_400_000
  );
  if (daysSince <= 7)   return 100;
  if (daysSince <= 30)  return 80;
  if (daysSince <= 90)  return 60;
  if (daysSince <= 180) return 30;
  if (daysSince <= 365) return 15;
  return 5;
}

function calcPressureScore(electionDateStr: string): number {
  const electionDate = new Date(electionDateStr);
  const daysUntil = Math.floor(
    (electionDate.getTime() - Date.now()) / 86_400_000
  );
  if (daysUntil <= 0)   return 100; // election day or past
  if (daysUntil <= 7)   return 95;
  if (daysUntil <= 30)  return 80;
  if (daysUntil <= 60)  return 65;
  if (daysUntil <= 90)  return 45;
  if (daysUntil <= 180) return 25;
  return 10;
}

function determineSegment(
  s: RawSupporter,
  recencyScore: number
): SupporterSegment {
  // High-value donor: significant donations
  if (s.total_donated >= 500 || (s.total_donated > 0 && s.donation_likelihood >= 70)) {
    return "high_value_donor";
  }

  // Volunteer champion: substantial volunteer history
  if (s.volunteer_hours >= 20 || (s.volunteer_hours > 0 && s.volunteer_propensity >= 70)) {
    return "volunteer_champion";
  }

  // Lapsed: was active, now gone cold
  if (recencyScore <= 15 && (s.total_donated > 0 || s.volunteer_hours > 0 || s.events_attended > 0)) {
    return "lapsed_supporter";
  }

  // Persuadable: score 3, not deeply engaged
  if (s.support_score === 3) {
    return "persuadable";
  }

  // Low-propensity voter: supports us but unlikely to turn out
  if ((s.support_score === 1 || s.support_score === 2) && s.turnout_score < 35) {
    return "low_propensity_voter";
  }

  // Strong supporter
  if (s.support_score === 1 && s.turnout_score >= 55) {
    return "strong_supporter";
  }

  // Default: lean supporter
  return "lean_supporter";
}

export function scoreSupporter(
  supporter: RawSupporter,
  electionDate = process.env.ELECTION_DATE ?? "2026-11-03"
): ScoredSupporter {
  const recency_score = calcRecencyScore(supporter.last_contact_date);
  const pressure_score = calcPressureScore(electionDate);
  const segment = determineSegment(supporter, recency_score);

  return { ...supporter, recency_score, pressure_score, segment };
}

export function scoreAll(
  supporters: RawSupporter[],
  electionDate?: string
): ScoredSupporter[] {
  return supporters.map((s) => scoreSupporter(s, electionDate));
}

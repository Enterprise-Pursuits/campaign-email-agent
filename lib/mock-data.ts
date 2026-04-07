import type { RawSupporter, SupportScore, IssueTag, LastActionType } from "@/types";

const firstNames = [
  "Maria", "James", "Aisha", "Carlos", "Jennifer", "Michael", "Fatima", "David",
  "Linda", "Robert", "Patricia", "William", "Barbara", "Richard", "Susan", "Joseph",
  "Jessica", "Thomas", "Sarah", "Charles", "Karen", "Christopher", "Lisa", "Daniel",
  "Nancy", "Matthew", "Betty", "Anthony", "Margaret", "Mark", "Sandra", "Donald",
  "Ashley", "Steven", "Dorothy", "Paul", "Kimberly", "Andrew", "Emily", "Joshua",
  "Donna", "Kenneth", "Michelle", "Kevin", "Carol", "Brian", "Amanda", "George",
  "Melissa", "Timothy", "Deborah", "Ronald", "Stephanie", "Edward", "Rebecca", "Jason",
  "Sharon", "Jeffrey", "Laura", "Ryan", "Cynthia", "Jacob", "Kathleen", "Gary",
  "Amy", "Nicholas", "Angela", "Eric", "Shirley", "Jonathan", "Anna", "Stephen",
  "Brenda", "Larry", "Pamela", "Justin", "Emma", "Scott", "Nicole", "Brandon",
  "Helen", "Benjamin", "Samantha", "Samuel", "Katherine", "Raymond", "Christine", "Gregory",
  "Debra", "Frank", "Rachel", "Alexander", "Carolyn", "Patrick", "Janet", "Jack",
  "Maria", "Dennis", "Heather", "Jerry", "Catherine", "Tyler", "Diane"
];

const lastNames = [
  "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller", "Davis", "Rodriguez",
  "Martinez", "Hernandez", "Lopez", "Gonzalez", "Wilson", "Anderson", "Thomas", "Taylor",
  "Moore", "Jackson", "Martin", "Lee", "Perez", "Thompson", "White", "Harris", "Sanchez",
  "Clark", "Ramirez", "Lewis", "Robinson", "Walker", "Young", "Allen", "King", "Wright",
  "Scott", "Torres", "Nguyen", "Hill", "Flores", "Green", "Adams", "Nelson", "Baker",
  "Hall", "Rivera", "Campbell", "Mitchell", "Carter", "Roberts", "Gomez", "Phillips",
  "Evans", "Turner", "Diaz", "Parker", "Cruz", "Edwards", "Collins", "Reyes", "Stewart",
  "Morris", "Morales", "Murphy", "Cook", "Rogers", "Gutierrez", "Ortiz", "Morgan",
  "Cooper", "Peterson", "Bailey", "Reed", "Kelly", "Howard", "Ramos", "Kim", "Cox",
  "Ward", "Richardson", "Watson", "Brooks", "Chavez", "Wood", "James", "Bennett",
  "Gray", "Mendoza", "Ruiz", "Hughes", "Price", "Alvarez", "Castillo", "Sanders",
  "Patel", "Myers", "Long", "Ross", "Foster", "Jimenez"
];

const districts = [
  "District 1 - Downtown", "District 2 - Eastside", "District 3 - Northgate",
  "District 4 - Riverside", "District 5 - Westpark", "District 6 - Midtown",
  "District 7 - Southside", "District 8 - Harbor", "District 9 - Hilltop",
  "District 10 - Valley", "District 11 - Lakefront", "District 12 - Metro North"
];

const cities = [
  "Springfield", "Riverside", "Madison", "Georgetown", "Fairview",
  "Burlington", "Lakewood", "Greenville", "Arlington", "Clinton"
];

const issuePool: IssueTag[] = [
  "climate", "economy", "healthcare", "education", "housing",
  "immigration", "gun_safety", "infrastructure", "veterans", "childcare"
];

const actionTypes: LastActionType[] = [
  "donated", "volunteered", "attended_event", "signed_petition",
  "phone_banked", "canvassed", null
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number, decimals = 1): number {
  return parseFloat((Math.random() * (max - min) + min).toFixed(decimals));
}

function pickIssues(): IssueTag[] {
  const count = randInt(1, 4);
  const shuffled = [...issuePool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function generateMockSupporters(count = 100): Omit<RawSupporter, "id" | "created_at" | "updated_at">[] {
  const supporters = [];

  for (let i = 0; i < count; i++) {
    const firstName = pick(firstNames);
    const lastName = pick(lastNames);
    const supportScore = pick([1, 1, 1, 2, 2, 3, 3, 4] as SupportScore[]);

    // Score correlations — stronger supporters more likely to have donated/volunteered
    const supportBoost = supportScore === 1 ? 30 : supportScore === 2 ? 15 : 0;

    const donationLikelihood = Math.min(100, randFloat(10, 60) + supportBoost);
    const volunteerPropensity = Math.min(100, randFloat(5, 55) + supportBoost);
    const turnoutScore = Math.min(100, randFloat(20, 70) + supportBoost);

    const hasDonated = donationLikelihood > 50 && Math.random() > 0.4;
    const hasVolunteered = volunteerPropensity > 45 && Math.random() > 0.5;

    const lastContactDays = randInt(1, 365);
    const lastActionType: LastActionType = lastContactDays < 90
      ? pick(actionTypes.filter(a => a !== null) as LastActionType[])
      : pick(actionTypes);

    supporters.push({
      van_id: `VAN-${String(i + 1000).padStart(6, "0")}`,
      first_name: firstName,
      last_name: lastName,
      email: `${firstName.toLowerCase()}.${lastName.toLowerCase()}${randInt(1, 99)}@example.com`,
      district: pick(districts),
      city: pick(cities),
      state: "IL",
      support_score: supportScore,
      turnout_score: parseFloat(turnoutScore.toFixed(1)),
      donation_likelihood: parseFloat(donationLikelihood.toFixed(1)),
      volunteer_propensity: parseFloat(volunteerPropensity.toFixed(1)),
      issue_tags: pickIssues(),
      total_donated: hasDonated ? randInt(25, 2500) : 0,
      volunteer_hours: hasVolunteered ? randInt(2, 80) : 0,
      last_contact_date: daysAgo(lastContactDays),
      last_action_type: lastActionType,
      events_attended: randInt(0, 8),
      opted_in: Math.random() > 0.05, // 95% opted in
    });
  }

  return supporters;
}

export type Role = 'FAN' | 'ADMIN';
export type MatchStatus = 'UPCOMING' | 'LIVE' | 'INNINGS_BREAK' | 'COMPLETED';
export type VoiceLang = 'auto' | 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'hinglish';

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: Role;
  preferredLanguage: string;
  silentMode: boolean;
  grandparentMode: boolean;
  createdAt?: string;
}

export interface InningsSummaryItem {
  inningsNumber: number;
  battingTeam: string;
  runs: number;
  wickets: number;
  overs: string;
  runRate: number;
}

export type MatchCategory = 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC';

export interface MatchListItem {
  id: string;
  title: string;
  series: string;
  format: string;
  category: MatchCategory;
  leagueBadge: string;
  venue: string;
  status: MatchStatus;
  teamAName: string;
  teamAShort: string;
  teamAColor: string;
  teamALogo: string;
  teamBName: string;
  teamBShort: string;
  teamBColor: string;
  teamBLogo: string;
  currentInnings: number;
  lastSeq: number;
  target: number | null;
  winner: string | null;
  resultSummary: string | null;
  scheduledAt: string;
  simulatorPaused: boolean;
  cycleNumber: number;
  inningsSummary: InningsSummaryItem[];
  liveScoreText: string;
}

export interface BallRecord {
  id?: string;
  matchId: string;
  seq: number;
  cycleNumber: number;
  innings: number;
  over: number;
  ball: number;
  isLegal: boolean;
  batsman: string;
  nonStriker: string;
  bowler: string;
  runs: number;
  extras: number;
  totalRuns: number;
  extraType: string | null;
  wicket: boolean;
  dismissalType: string | null;
  dismissedPlayer: string | null;
  commentary: string;
  shotRegion: string | null;
  timestamp: string;
  badge?: string;
  aiCommentary?: {
    textEn: string;
    textTe?: string | null;
    textHi?: string | null;
    provider: string;
  } | null;
}

export interface BatterStats {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalType: string | null;
  dismissedBy: string | null;
  dotBalls: number;
}

export interface BowlerStats {
  name: string;
  legalBalls: number;
  overs: string;
  runsConceded: number;
  wickets: number;
  economy: number;
  wides: number;
  noBalls: number;
  dotBalls: number;
  dotBallPct: number;
}

export interface OverSummary {
  over: number;
  overNumber: number;
  runs: number;
  wickets: number;
  legalBalls: number;
  bowler: string;
  cumulativeRuns: number;
  runRate: number;
  balls: Array<{
    seq: number;
    runs: number;
    extras: number;
    totalRuns: number;
    extraType: string | null;
    wicket: boolean;
    isLegal: boolean;
    label: string;
  }>;
}

export interface PartnershipStat {
  wicketNumber: number;
  batsman1: string;
  batsman2: string;
  runs: number;
  balls: number;
  batsman1Runs: number;
  batsman2Runs: number;
  isActive: boolean;
}

export interface InningsScorecard {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  overs: string;
  oversFloat: number;
  runRate: number;
  extras: {
    total: number;
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
  };
  fours: number;
  sixes: number;
  boundaryRuns: number;
  batters: BatterStats[];
  bowlers: BowlerStats[];
  overSummaries: OverSummary[];
  partnerships: PartnershipStat[];
  currentPartnership: PartnershipStat | null;
  recentBalls: BallRecord[];
}

export interface MatchCentrePayload {
  match: MatchListItem;
  activeInningsState: {
    inningsNumber: number;
    battingTeam: string;
    bowlingTeam: string;
    runs: number;
    wickets: number;
    legalBalls: number;
    maxOvers: number;
    strikerName: string;
    nonStrikerName: string;
    currentBowler: string;
    isCompleted: boolean;
  } | null;
  scorecards: InningsScorecard[];
  whatChanged: {
    hasData: boolean;
    headline: string;
    previousOver: OverSummary | null;
    currentOver: OverSummary | null;
    runRateDelta: number;
    requiredRunRate: number | null;
    runsNeeded?: number | null;
    ballsRemaining?: number;
    wicketImpactSummary: {
      batsman: string;
      runsScored: number;
      ballsFaced: number;
      dismissalType: string;
      wicketsRemaining: number;
      scoreAtFall: string;
    } | null;
  } | null;
  capsule: {
    lastFiveOvers: { oversCount: number; runs: number; wickets: number; summary: string };
    topScorer: BatterStats | null;
    keyWickets: Array<{ batsman: string; bowler: string; dismissalType: string | null; over: string }>;
    turningPoint: string;
    highlights: string[];
  } | null;
  recentDeliveries: BallRecord[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  avatarUrl: string | null;
  totalPoints: number;
  totalPredictions: number;
  exactMatches: number;
  adjacentMatches: number;
  accuracyPct: number;
  currentStreak: number;
  bestStreak: number;
}

export interface PredictionRecord {
  id: string;
  innings: number;
  over: number;
  bucket: '0-5' | '6-10' | '11+';
  status: 'PENDING' | 'LOCKED' | 'SCORED';
  actualRuns: number | null;
  pointsAwarded: number;
  createdAt: string;
}

export interface ChatMessageItem {
  id: string;
  matchId: string;
  userId: string;
  room: string;
  text: string;
  moderationStatus: string;
  reactions: Record<string, number>;
  createdAt: string;
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
    role: Role;
  };
}

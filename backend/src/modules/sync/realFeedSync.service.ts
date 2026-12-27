import https from 'node:https';
import type { Prisma } from '@prisma/client';
import { getPrisma } from '../../database/prisma.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getPubSub } from '../../services/pubsub.js';
import type {
  BatterStats,
  BowlerStats,
  ExternalInningsScorecard,
  PartnershipStat,
} from '../matches/cricketEngine.js';
import {
  inferLeagueBadge,
  isExcludedNonCricketMatch,
  type MatchCategoryExt,
} from './series.service.js';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function httpsGetTextIpv4(
  urlStr: string,
  headers: Record<string, string> = {},
  timeoutMs = 12000
): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      urlStr,
      {
        family: 4,
        headers: {
          'User-Agent': 'KrikbuzzLive/1.0',
          ...headers,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const statusCode = res.statusCode ?? 500;
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve({ statusCode, body }));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error(`Timeout after ${timeoutMs}ms fetching ${urlStr}`));
    });
    req.on('error', reject);
  });
}

let lastRapidApiRequestAt = 0;
let rapidApiCooldownUntil = 0;

async function cricbuzzGetJson<T>(apiPath: string): Promise<T> {
  if (Date.now() < rapidApiCooldownUntil) {
    throw new Error('Cricbuzz RapidAPI is in quota/network cooldown');
  }

  const gap = Date.now() - lastRapidApiRequestAt;
  if (gap < 650) {
    await sleep(650 - gap);
  }

  const doFetch = async () => {
    lastRapidApiRequestAt = Date.now();
    return httpsGetTextIpv4(
      `https://${env.cricbuzzRapidApiHost}${apiPath}`,
      {
        'x-rapidapi-key': env.cricbuzzRapidApiKey,
        'x-rapidapi-host': env.cricbuzzRapidApiHost,
      },
      10000
    );
  };

  let res = await doFetch();
  if (res.statusCode === 429) {
    if (res.body.toLowerCase().includes('monthly quota')) {
      rapidApiCooldownUntil = Date.now() + 10 * 60 * 1000;
      throw new Error('Cricbuzz RapidAPI monthly quota exceeded (HTTP 429)');
    }
    await sleep(1350);
    res = await doFetch();
  }
  if (res.statusCode === 429) {
    rapidApiCooldownUntil = Date.now() + 10 * 60 * 1000;
    throw new Error('Cricbuzz RapidAPI rate/monthly limit hit (HTTP 429)');
  }
  if (res.statusCode >= 400) {
    throw new Error(`External HTTP ${res.statusCode} from https://${env.cricbuzzRapidApiHost}${apiPath}`);
  }
  return JSON.parse(res.body) as T;
}

export type SyncProviderKind = 'cricbuzz_rapidapi' | 'cricketdata' | 'public_rss' | 'none';

export interface SyncStatusSnapshot {
  enabled: boolean;
  activeProvider: SyncProviderKind;
  configuredKeys: {
    cricbuzzRapidApi: boolean;
    cricketData: boolean;
    publicRssFallback: boolean;
  };
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'ok' | 'error';
  lastError: string | null;
  syncedLiveCount: number;
  syncedCompletedCount: number;
  syncedUpcomingCount: number;
  syncedMatchIds: string[];
  feedPubDate: string | null;
}

const syncState: SyncStatusSnapshot = {
  enabled: env.liveFeedSyncEnabled,
  activeProvider: env.cricbuzzRapidApiKey
    ? 'cricbuzz_rapidapi'
    : env.cricketDataApiKey
      ? 'cricketdata'
      : 'public_rss',
  configuredKeys: {
    cricbuzzRapidApi: Boolean(env.cricbuzzRapidApiKey),
    cricketData: Boolean(env.cricketDataApiKey),
    publicRssFallback: true,
  },
  lastSyncAt: null,
  lastSyncStatus: 'idle',
  lastError: null,
  syncedLiveCount: 0,
  syncedCompletedCount: 0,
  syncedUpcomingCount: 0,
  syncedMatchIds: [],
  feedPubDate: null,
};

const KNOWN_TEAMS: Record<
  string,
  { short: string; color: string; category?: 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC' }
> = {
  india: { short: 'IND', color: '#B8F55B', category: 'INTERNATIONAL' },
  'sri lanka': { short: 'SL', color: '#FFB547', category: 'INTERNATIONAL' },
  australia: { short: 'AUS', color: '#FACC15', category: 'INTERNATIONAL' },
  'new zealand': { short: 'NZ', color: '#94A3B8', category: 'INTERNATIONAL' },
  england: { short: 'ENG', color: '#60A5FA', category: 'INTERNATIONAL' },
  'south africa': { short: 'SA', color: '#34D399', category: 'INTERNATIONAL' },
  pakistan: { short: 'PAK', color: '#22C55E', category: 'INTERNATIONAL' },
  bangladesh: { short: 'BAN', color: '#10B981', category: 'INTERNATIONAL' },
  'west indies': { short: 'WI', color: '#F43F5E', category: 'INTERNATIONAL' },
  afghanistan: { short: 'AFG', color: '#38BDF8', category: 'INTERNATIONAL' },
  ireland: { short: 'IRE', color: '#4ADE80', category: 'INTERNATIONAL' },
  zimbabwe: { short: 'ZIM', color: '#EF4444', category: 'INTERNATIONAL' },
  thailand: { short: 'THA', color: '#60A5FA', category: 'INTERNATIONAL' },
  uzbekistan: { short: 'UZB', color: '#38BDF8', category: 'INTERNATIONAL' },
  bahrain: { short: 'BHR', color: '#EF4444', category: 'INTERNATIONAL' },
  bhutan: { short: 'BHU', color: '#F59E0B', category: 'INTERNATIONAL' },
  'mumbai indians': { short: 'MI', color: '#38BDF8', category: 'LEAGUE' },
  'chennai super kings': { short: 'CSK', color: '#FBBF24', category: 'LEAGUE' },
  'royal challengers bengaluru': { short: 'RCB', color: '#EF4444', category: 'LEAGUE' },
  'kolkata knight riders': { short: 'KKR', color: '#A855F7', category: 'LEAGUE' },
  'melbourne renegades': { short: 'MLR', color: '#EF4444', category: 'LEAGUE' },
  'hobart hurricanes': { short: 'HBH', color: '#A855F7', category: 'LEAGUE' },
  'sydney sixers': { short: 'SYS', color: '#EC4899', category: 'LEAGUE' },
  'brisbane heat': { short: 'BRH', color: '#38BDF8', category: 'LEAGUE' },
  'perth scorchers': { short: 'PRS', color: '#F97316', category: 'LEAGUE' },
  'melbourne stars': { short: 'MLS', color: '#22C55E', category: 'LEAGUE' },
  'adelaide strikers': { short: 'ADS', color: '#38BDF8', category: 'LEAGUE' },
  'sydney thunder': { short: 'SYT', color: '#84CC16', category: 'LEAGUE' },
};

const KNOWN_CREST_FILES = new Set([
  'ind',
  'sl',
  'aus',
  'eng',
  'sa',
  'mi',
  'csk',
  'rcb',
  'kkr',
  'mum',
  'kar',
]);

function inferTeamMeta(rawName: string) {
  const clean = rawName.trim();
  const known = KNOWN_TEAMS[clean.toLowerCase()];
  if (known) {
    const logo = KNOWN_CREST_FILES.has(known.short.toLowerCase())
      ? `/crests/${known.short.toLowerCase()}.svg`
      : `/crests/krikbuzz-icon.svg`;
    return { name: clean, short: known.short, color: known.color, logo, category: known.category };
  }
  const words = clean.split(/\s+/).filter(Boolean);
  const short =
    words.length >= 2
      ? words
          .slice(0, 3)
          .map((w) => w[0]?.toUpperCase() ?? '')
          .join('')
      : clean.slice(0, 3).toUpperCase();
  return {
    name: clean,
    short: short || 'TBD',
    color: '#7de2ff',
    logo: '/crests/krikbuzz-icon.svg',
    category: 'LEAGUE' as const,
  };
}

function toLegalBallsFromOvers(ov?: number | string): number {
  if (ov === undefined || ov === null) return 0;
  const num = typeof ov === 'string' ? Number.parseFloat(ov) : ov;
  if (!Number.isFinite(num) || num <= 0) return 0;
  const whole = Math.floor(num);
  const part = Math.round((num - whole) * 10);
  return whole * 6 + Math.min(6, Math.max(0, part));
}

function extractXmlTag(block: string, tag: string): string {
  const rx = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(rx);
  return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim() : '';
}

interface ParsedSide {
  teamName: string;
  runs: number;
  wickets: number;
  isBatting: boolean;
  hasScore: boolean;
}

function parseRssSide(fragment: string): ParsedSide {
  const trimmed = fragment.trim();
  const isBatting = trimmed.includes('*');
  const cleanNoStar = trimmed.replace(/\*/g, '').trim();
  const scoreMatch = cleanNoStar.match(/^(.*?)\s+(\d+)(?:\/(\d+))?(?:\s*&\s*(\d+)(?:\/(\d+))?)?\s*$/);
  if (scoreMatch) {
    const teamName = scoreMatch[1].trim();
    const runs = Number.parseInt(scoreMatch[4] ?? scoreMatch[2], 10) || 0;
    const wicketsRaw = scoreMatch[5] ?? scoreMatch[3];
    const wickets = wicketsRaw !== undefined ? Number.parseInt(wicketsRaw, 10) || 0 : 0;
    return { teamName, runs, wickets, isBatting, hasScore: true };
  }
  return { teamName: cleanNoStar, runs: 0, wickets: 0, isBatting, hasScore: false };
}

interface NormalizedExternalMatch {
  id: string;
  cricbuzzId?: number;
  seriesId?: number | null;
  title: string;
  series: string;
  format: string;
  category: MatchCategoryExt;
  leagueBadge: string;
  venue: string;
  status: 'LIVE' | 'INNINGS_BREAK' | 'UPCOMING' | 'COMPLETED';
  teamAName: string;
  teamAShort: string;
  teamAColor: string;
  teamALogo: string;
  teamBName: string;
  teamBShort: string;
  teamBColor: string;
  teamBLogo: string;
  currentInnings: number;
  target: number | null;
  winner: string | null;
  resultSummary: string | null;
  scheduledAt: Date;
  innings: Array<{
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
  }>;
}

function classifyCricbuzzStatus(
  stateRaw: string | undefined,
  feedKind: 'live' | 'recent' | 'upcoming'
): 'LIVE' | 'INNINGS_BREAK' | 'UPCOMING' | 'COMPLETED' {
  const s = (stateRaw ?? '').toLowerCase().trim();
  if (
    s.includes('complete') ||
    s.includes('abandon') ||
    s.includes('no result') ||
    s.includes('drawn') ||
    s.includes('tied')
  ) {
    return 'COMPLETED';
  }
  if (s.includes('innings break')) {
    return 'INNINGS_BREAK';
  }
  if (s.includes('preview') || s.includes('upcoming') || s.includes('scheduled') || s.includes('delay before start')) {
    return 'UPCOMING';
  }
  if (
    s.includes('in progress') ||
    s.includes('stumps') ||
    s.includes('lunch') ||
    s.includes('tea') ||
    s.includes('drinks') ||
    s.includes('rain') ||
    s.includes('toss') ||
    s.includes('live')
  ) {
    return 'LIVE';
  }
  if (feedKind === 'upcoming') return 'UPCOMING';
  if (feedKind === 'recent') return 'COMPLETED';
  return 'UPCOMING';
}

function inferWinnerFromStatus(statusText: string | undefined, teamAName: string, teamBName: string): string | null {
  if (!statusText) return null;
  const lower = statusText.toLowerCase();
  if (!lower.includes('won') && !lower.includes('win')) return null;
  if (lower.startsWith(teamAName.toLowerCase()) || lower.includes(`${teamAName.toLowerCase()} won`)) {
    return teamAName;
  }
  if (lower.startsWith(teamBName.toLowerCase()) || lower.includes(`${teamBName.toLowerCase()} won`)) {
    return teamBName;
  }
  return null;
}

interface CricbuzzFeedMatchItem {
  matchInfo?: {
    matchId: number;
    seriesId?: number;
    seriesName?: string;
    matchDesc?: string;
    matchFormat?: string;
    startDate?: string;
    status?: string;
    state?: string;
    team1?: { teamId?: number; teamName?: string; teamSName?: string };
    team2?: { teamId?: number; teamName?: string; teamSName?: string };
    venueInfo?: { ground?: string; city?: string };
  };
  matchScore?: {
    team1Score?: {
      inngs1?: { inningsId?: number; runs?: number; wickets?: number; overs?: number };
      inngs2?: { inningsId?: number; runs?: number; wickets?: number; overs?: number };
    };
    team2Score?: {
      inngs1?: { inningsId?: number; runs?: number; wickets?: number; overs?: number };
      inngs2?: { inningsId?: number; runs?: number; wickets?: number; overs?: number };
    };
  };
}

interface CricbuzzMatchListResponse {
  typeMatches?: Array<{
    matchType?: string;
    seriesMatches?: Array<{
      seriesAdWrapper?: {
        seriesId?: number;
        seriesName?: string;
        matches?: CricbuzzFeedMatchItem[];
      };
    }>;
  }>;
}

interface CricbuzzScheduleResponse {
  matchScheduleMap?: Array<{
    scheduleAdWrapper?: {
      date?: string;
      matchScheduleList?: Array<{
        seriesName?: string;
        matchInfo?: Array<{
          matchId: number;
          seriesId?: number;
          matchDesc?: string;
          matchFormat?: string;
          startDate?: string;
          team1?: { teamName?: string; teamSName?: string };
          team2?: { teamName?: string; teamSName?: string };
          venueInfo?: { ground?: string; city?: string };
        }>;
      }>;
    };
  }>;
}

function normalizeCricbuzzSchedule(
  json: CricbuzzScheduleResponse,
  defaultCat: MatchCategoryExt
): NormalizedExternalMatch[] {
  const out: NormalizedExternalMatch[] = [];
  for (const day of json.matchScheduleMap ?? []) {
    for (const sList of day.scheduleAdWrapper?.matchScheduleList ?? []) {
      const seriesTitle = sList.seriesName ?? 'Scheduled Cricket Series';
      for (const info of sList.matchInfo ?? []) {
        if (!info?.matchId) continue;
        const teamA = info.team1?.teamName ?? info.team1?.teamSName ?? 'Team A';
        const teamB = info.team2?.teamName ?? info.team2?.teamSName ?? 'Team B';
        if (isExcludedNonCricketMatch(seriesTitle, info.matchDesc, teamA, teamB)) continue;
        const metaA = inferTeamMeta(teamA);
        const metaB = inferTeamMeta(teamB);
        const cat: MatchCategoryExt =
          defaultCat === 'WOMEN' || /women|\bwpl\b|\bwbbl\b/i.test(seriesTitle) ? 'WOMEN' : defaultCat;
        const fmt = (info.matchFormat ?? 'T20').toUpperCase();
        out.push({
          id: `live-cricbuzz-${info.matchId}`,
          cricbuzzId: info.matchId,
          seriesId: info.seriesId ?? null,
          title: info.matchDesc ? `${metaA.name} vs ${metaB.name} (${info.matchDesc})` : `${metaA.name} vs ${metaB.name}`,
          series: seriesTitle,
          format: fmt,
          category: cat,
          leagueBadge: inferLeagueBadge(seriesTitle, cat),
          venue: [info.venueInfo?.ground, info.venueInfo?.city].filter(Boolean).join(', ') || 'TBD Venue',
          status: 'UPCOMING',
          teamAName: metaA.name,
          teamAShort: info.team1?.teamSName || metaA.short,
          teamAColor: metaA.color,
          teamALogo: metaA.logo,
          teamBName: metaB.name,
          teamBShort: info.team2?.teamSName || metaB.short,
          teamBColor: metaB.color,
          teamBLogo: metaB.logo,
          currentInnings: 1,
          target: null,
          winner: null,
          resultSummary: day.scheduleAdWrapper?.date ? `Scheduled ${day.scheduleAdWrapper.date}` : null,
          scheduledAt: info.startDate ? new Date(Number(info.startDate)) : new Date(),
          innings: [],
        });
      }
    }
  }
  return out;
}

function normalizeCricbuzzFeed(
  json: CricbuzzMatchListResponse,
  feedKind: 'live' | 'recent' | 'upcoming'
): NormalizedExternalMatch[] {
  const out: NormalizedExternalMatch[] = [];
  for (const tm of json.typeMatches ?? []) {
    const typeLower = (tm.matchType ?? '').toLowerCase();
    const baseCat: MatchCategoryExt = typeLower.includes('women')
      ? 'WOMEN'
      : typeLower.includes('league')
        ? 'LEAGUE'
        : typeLower.includes('domestic')
          ? 'DOMESTIC'
          : 'INTERNATIONAL';

    for (const sm of tm.seriesMatches ?? []) {
      const series = sm.seriesAdWrapper;
      if (!series?.matches) continue;
      for (const m of series.matches) {
        const info = m.matchInfo;
        if (!info?.matchId) continue;

        const seriesTitle = info.seriesName ?? series.seriesName ?? 'Cricket Series';
        const teamA = info.team1?.teamName ?? info.team1?.teamSName ?? 'Team A';
        const teamB = info.team2?.teamName ?? info.team2?.teamSName ?? 'Team B';
        if (isExcludedNonCricketMatch(seriesTitle, info.matchDesc, teamA, teamB)) {
          continue;
        }

        const cat: MatchCategoryExt =
          /women|\bwpl\b|\bwbbl\b/i.test(seriesTitle) ? 'WOMEN' : baseCat;
        const metaA = inferTeamMeta(teamA);
        const metaB = inferTeamMeta(teamB);
        const status = classifyCricbuzzStatus(info.state, feedKind);
        const fmt = (info.matchFormat ?? 'T20').toUpperCase();
        const maxOvers = fmt === 'ODI' ? 50 : fmt === 'TEST' ? 90 : 20;

        const inningsCandidates: Array<{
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
        }> = [];

        const pushInn = (
          raw: { inningsId?: number; runs?: number; wickets?: number; overs?: number } | undefined,
          batMeta: ReturnType<typeof inferTeamMeta>,
          bowlMeta: ReturnType<typeof inferTeamMeta>,
          fallbackNum: number
        ) => {
          if (!raw || raw.runs === undefined) return;
          const inningsNumber = raw.inningsId && raw.inningsId > 0 ? raw.inningsId : fallbackNum;
          inningsCandidates.push({
            inningsNumber,
            battingTeam: batMeta.name,
            bowlingTeam: bowlMeta.name,
            runs: raw.runs ?? 0,
            wickets: raw.wickets ?? 0,
            legalBalls: toLegalBallsFromOvers(raw.overs),
            maxOvers,
            strikerName: `${batMeta.short} Batter 1`,
            nonStrikerName: `${batMeta.short} Batter 2`,
            currentBowler: `${bowlMeta.short} Bowler`,
          });
        };

        pushInn(m.matchScore?.team1Score?.inngs1, metaA, metaB, 1);
        pushInn(m.matchScore?.team2Score?.inngs1, metaB, metaA, 2);
        pushInn(m.matchScore?.team1Score?.inngs2, metaA, metaB, 3);
        pushInn(m.matchScore?.team2Score?.inngs2, metaB, metaA, 4);

        inningsCandidates.sort((a, b) => a.inningsNumber - b.inningsNumber);

        const target =
          fmt !== 'TEST' && inningsCandidates.length >= 2 ? inningsCandidates[0].runs + 1 : null;

        out.push({
          id: `live-cricbuzz-${info.matchId}`,
          cricbuzzId: info.matchId,
          seriesId: info.seriesId ?? series.seriesId ?? null,
          title: info.matchDesc ? `${metaA.name} vs ${metaB.name} (${info.matchDesc})` : `${metaA.name} vs ${metaB.name}`,
          series: seriesTitle,
          format: fmt,
          category: cat,
          leagueBadge: inferLeagueBadge(seriesTitle, cat),
          venue: [info.venueInfo?.ground, info.venueInfo?.city].filter(Boolean).join(', ') || 'Cricket Ground',
          status,
          teamAName: metaA.name,
          teamAShort: info.team1?.teamSName || metaA.short,
          teamAColor: metaA.color,
          teamALogo: metaA.logo,
          teamBName: metaB.name,
          teamBShort: info.team2?.teamSName || metaB.short,
          teamBColor: metaB.color,
          teamBLogo: metaB.logo,
          currentInnings:
            inningsCandidates.length > 0
              ? inningsCandidates[inningsCandidates.length - 1].inningsNumber
              : 1,
          target,
          winner: status === 'COMPLETED' ? inferWinnerFromStatus(info.status, metaA.name, metaB.name) : null,
          resultSummary: info.status ?? null,
          scheduledAt: info.startDate ? new Date(Number(info.startDate)) : new Date(),
          innings: inningsCandidates,
        });
      }
    }
  }
  return out;
}

interface CricbuzzScardResponse {
  scorecard?: Array<{
    inningsid?: number;
    batteamname?: string;
    batteamsname?: string;
    score?: number;
    wickets?: number;
    overs?: number;
    runrate?: number;
    ballnbr?: number;
    extras?: {
      legbyes?: number;
      byes?: number;
      wides?: number;
      noballs?: number;
      penalty?: number;
      total?: number;
    };
    batsman?: Array<{
      id?: number;
      name?: string;
      balls?: number;
      runs?: number;
      fours?: number;
      sixes?: number;
      strkrate?: string;
      outdec?: string;
    }>;
    bowler?: Array<{
      id?: number;
      name?: string;
      overs?: string;
      maidens?: number;
      wickets?: number;
      runs?: number;
      economy?: string;
      dots?: number;
      balls?: number;
    }>;
    partnership?: {
      partnership?: Array<{
        bat1name?: string;
        bat2name?: string;
        bat1runs?: number;
        bat2runs?: number;
        bat1balls?: number;
        bat2balls?: number;
        totalruns?: number;
        totalballs?: number;
      }>;
    };
    fow?: {
      fow?: Array<{
        batsmanname?: string;
        overnbr?: number;
        runs?: number;
        ballnbr?: number;
      }>;
    };
  }>;
  ismatchcomplete?: boolean;
  status?: string;
}

interface CricbuzzCommItem {
  commentary?: {
    commtxt?: string;
    timestamp?: number;
    overnum?: number;
    inningsid?: number;
    eventtype?: string;
    ballnbr?: number;
    commentaryformats?: Array<{
      type?: string;
      value?: Array<{ id?: string; value?: string }>;
    }>;
  };
}

interface CricbuzzCommResponse {
  inningsid?: number;
  comwrapper?: CricbuzzCommItem[];
}

function expandCommentaryFormats(
  text: string,
  formats?: Array<{ type?: string; value?: Array<{ id?: string; value?: string }> }>
): string {
  let result = text;
  for (const f of formats ?? []) {
    for (const item of f.value ?? []) {
      if (item.id && item.value !== undefined) {
        result = result.split(item.id).join(item.value);
      }
    }
  }
  return result.replace(/\s+/g, ' ').trim();
}

function extractDismissalInfo(outDescRaw: string | undefined): {
  isOut: boolean;
  dismissalType: string | null;
  dismissedBy: string | null;
} {
  const clean = (outDescRaw ?? '').trim();
  if (!clean || clean.toLowerCase() === 'not out' || clean.toLowerCase() === 'batting') {
    return { isOut: false, dismissalType: null, dismissedBy: null };
  }
  const lower = clean.toLowerCase();
  let dismissalType = 'out';
  if (lower.startsWith('c ') || lower.includes('c & b')) dismissalType = 'caught';
  else if (lower.startsWith('b ')) dismissalType = 'bowled';
  else if (lower.includes('lbw')) dismissalType = 'lbw';
  else if (lower.includes('run out')) dismissalType = 'run_out';
  else if (lower.startsWith('st ')) dismissalType = 'stumped';

  const bowledMatch = clean.match(/\bb\s+([^()]+)$/i);
  const dismissedBy = bowledMatch ? bowledMatch[1].trim() : clean;
  return { isOut: true, dismissalType, dismissedBy };
}

function extractRealBallSpeedKmh(text: string): number | null {
  const match = text.match(/(?:^|[\s,(])(\d{2,3}(?:\.\d)?)\s*(?:ks|kph|kmph|km\/h)\b/i);
  if (match) {
    const val = Number.parseFloat(match[1]);
    if (Number.isFinite(val) && val >= 55 && val <= 175) {
      return val;
    }
  }
  return null;
}

const SHOT_OR_ZONE_PHRASES = [
  'cover drive',
  'straight drive',
  'on drive',
  'off drive',
  'square drive',
  'square cut',
  'upper cut',
  'reverse sweep',
  'slog sweep',
  'paddle sweep',
  'sweep',
  'pull',
  'hook',
  'flick',
  'glance',
  'lofted',
  'slower ball',
  'yorker',
  'bouncer',
  'deep midwicket',
  'midwicket',
  'long-on',
  'long-off',
  'third man',
  'fine leg',
  'deep square leg',
  'point',
  'cover',
];

function extractShotPhrase(text: string): string | null {
  const lower = text.toLowerCase();
  for (const phrase of SHOT_OR_ZONE_PHRASES) {
    if (lower.includes(phrase)) {
      return phrase.replace(/\s+/g, '_');
    }
  }
  return null;
}

interface ParsedCommDelivery {
  innings: number;
  over: number;
  ball: number;
  ballNbr: number;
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
  speedKmh: number | null;
  timestamp: Date;
}

function parseCommentaryDelivery(
  item: NonNullable<CricbuzzCommItem['commentary']>,
  battingNonStrikerFallback: string
): ParsedCommDelivery | null {
  if (!item.ballnbr || item.ballnbr <= 0 || !item.overnum || item.overnum <= 0) {
    return null;
  }

  const expanded = expandCommentaryFormats(item.commtxt ?? '', item.commentaryformats);
  const headMatch = expanded.match(/^([^,]+?)\s+to\s+([^,]+?),\s*([^,]+)(?:,(.*))?$/i);
  if (!headMatch) {
    return null;
  }

  const bowler = headMatch[1].trim();
  const batsman = headMatch[2].trim();
  const outcomeToken = headMatch[3].trim().toLowerCase();
  const restText = (headMatch[4] ?? '').trim();

  let runs = 0;
  let extras = 0;
  let extraType: string | null = null;
  let isLegal = true;
  let wicket = item.eventtype === 'WICKET';
  let dismissalType: string | null = null;

  if (outcomeToken.includes('out') || outcomeToken.includes('bowled') || outcomeToken.includes('lbw') || outcomeToken.includes('stumped')) {
    wicket = true;
    if (restText.toLowerCase().includes('caught') || restText.toLowerCase().includes('c ')) dismissalType = 'caught';
    else if (outcomeToken.includes('lbw') || restText.toLowerCase().includes('lbw')) dismissalType = 'lbw';
    else if (outcomeToken.includes('bowled') || restText.toLowerCase().includes('bowled')) dismissalType = 'bowled';
    else if (outcomeToken.includes('run out') || restText.toLowerCase().includes('run out')) dismissalType = 'run_out';
    else if (outcomeToken.includes('stumped') || restText.toLowerCase().includes('stumped')) dismissalType = 'stumped';
    else dismissalType = 'caught';
  } else if (outcomeToken.includes('wide')) {
    extraType = 'wide';
    isLegal = false;
    const n = outcomeToken.match(/(\d+)/);
    extras = n ? Number.parseInt(n[1], 10) : outcomeToken.includes('four') ? 4 : outcomeToken.includes('six') ? 6 : 1;
  } else if (outcomeToken.includes('no ball')) {
    extraType = 'no_ball';
    isLegal = false;
    extras = 1;
    const nextRunsToken = restText.toLowerCase();
    if (nextRunsToken.startsWith('four') || nextRunsToken.startsWith('4')) runs = 4;
    else if (nextRunsToken.startsWith('six') || nextRunsToken.startsWith('6')) runs = 6;
    else {
      const m = nextRunsToken.match(/^(\d+)\s+run/);
      if (m) runs = Number.parseInt(m[1], 10);
    }
  } else if (outcomeToken.includes('leg bye')) {
    extraType = 'leg_bye';
    const n = outcomeToken.match(/(\d+)/);
    extras = n ? Number.parseInt(n[1], 10) : outcomeToken.includes('four') ? 4 : 1;
  } else if (outcomeToken.includes('bye')) {
    extraType = 'bye';
    const n = outcomeToken.match(/(\d+)/);
    extras = n ? Number.parseInt(n[1], 10) : outcomeToken.includes('four') ? 4 : 1;
  } else if (outcomeToken === 'six' || outcomeToken.includes('6 runs')) {
    runs = 6;
  } else if (outcomeToken === 'four' || outcomeToken.includes('4 runs')) {
    runs = 4;
  } else if (outcomeToken.includes('no run')) {
    runs = 0;
  } else {
    const m = outcomeToken.match(/^(\d+)\s+run/);
    if (m) runs = Number.parseInt(m[1], 10);
  }

  const wholeOver = Math.floor(item.overnum);
  const ballInOver = Math.max(1, Math.min(6, Math.round((item.overnum - wholeOver) * 10)));

  return {
    innings: item.inningsid && item.inningsid > 0 ? item.inningsid : 1,
    over: wholeOver,
    ball: ballInOver,
    ballNbr: item.ballnbr,
    isLegal,
    batsman,
    nonStriker: battingNonStrikerFallback,
    bowler,
    runs,
    extras,
    totalRuns: runs + extras,
    extraType,
    wicket,
    dismissalType,
    dismissedPlayer: wicket ? batsman : null,
    commentary: expanded,
    shotRegion: extractShotPhrase(restText || expanded),
    speedKmh: extractRealBallSpeedKmh(restText || expanded),
    timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
  };
}

const inFlightHydrations = new Map<string, Promise<void>>();
const lastHydratedAt = new Map<string, number>();

export async function hydrateCricbuzzMatchDetails(matchId: string, force = false): Promise<void> {
  if (!env.cricbuzzRapidApiKey || !matchId.startsWith('live-cricbuzz-')) return;
  const cricbuzzId = Number.parseInt(matchId.replace('live-cricbuzz-', ''), 10);
  if (!Number.isFinite(cricbuzzId)) return;

  const existingPromise = inFlightHydrations.get(matchId);
  if (existingPromise) return existingPromise;

  const run = async () => {
    const prisma = getPrisma();
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) return;

    const now = Date.now();
    const prevAt = lastHydratedAt.get(matchId) ?? 0;
    const isLive = match.status === 'LIVE' || match.status === 'INNINGS_BREAK';
    if (!force && match.externalScorecard && !isLive && now - prevAt < 15 * 60 * 1000) {
      return;
    }
    if (!force && isLive && now - prevAt < 18 * 1000) {
      return;
    }

    lastHydratedAt.set(matchId, now);

    // 1. Fetch full Scorecard (/mcenter/v1/{id}/scard)
    const scard = await cricbuzzGetJson<CricbuzzScardResponse>(`/mcenter/v1/${cricbuzzId}/scard`);
    const scorecardRows: ExternalInningsScorecard[] = [];

    for (let i = 0; i < (scard.scorecard ?? []).length; i++) {
      const sc = scard.scorecard![i];
      const inningsNumber = sc.inningsid ?? i + 1;
      const batters: BatterStats[] = (sc.batsman ?? []).map((b) => {
        const d = extractDismissalInfo(b.outdec);
        const sr = Number.parseFloat(b.strkrate ?? '0');
        return {
          name: b.name ?? 'Batter',
          runs: b.runs ?? 0,
          balls: b.balls ?? 0,
          fours: b.fours ?? 0,
          sixes: b.sixes ?? 0,
          strikeRate: Number.isFinite(sr) ? sr : 0,
          isOut: d.isOut,
          dismissalType: d.dismissalType,
          dismissedBy: d.dismissedBy,
          dotBalls: 0,
          outDesc: b.outdec || (d.isOut ? 'out' : 'not out'),
        };
      });

      const bowlers: BowlerStats[] = (sc.bowler ?? []).map((bw) => {
        const legalBalls = toLegalBallsFromOvers(bw.overs);
        const econ = Number.parseFloat(bw.economy ?? '0');
        const dots = bw.dots ?? 0;
        return {
          name: bw.name ?? 'Bowler',
          legalBalls,
          overs: bw.overs ?? '0',
          runsConceded: bw.runs ?? 0,
          wickets: bw.wickets ?? 0,
          economy: Number.isFinite(econ) ? econ : 0,
          maidens: bw.maidens ?? 0,
          wides: 0,
          noBalls: 0,
          dotBalls: dots,
          dotBallPct: legalBalls > 0 ? Number(((dots / legalBalls) * 100).toFixed(1)) : 0,
        };
      });

      const partnershipsRaw = sc.partnership?.partnership ?? [];
      const partnerships: PartnershipStat[] = partnershipsRaw.map((p, idx) => ({
        wicketNumber: idx + 1,
        batsman1: p.bat1name ?? 'Batter 1',
        batsman2: p.bat2name ?? 'Batter 2',
        runs: p.totalruns ?? 0,
        balls: p.totalballs ?? 0,
        batsman1Runs: p.bat1runs ?? 0,
        batsman2Runs: p.bat2runs ?? 0,
        isActive: !scard.ismatchcomplete && idx === partnershipsRaw.length - 1,
      }));

      const fours = batters.reduce((s, b) => s + b.fours, 0);
      const sixes = batters.reduce((s, b) => s + b.sixes, 0);
      const legalBalls = sc.ballnbr && sc.ballnbr > 0 ? sc.ballnbr : toLegalBallsFromOvers(sc.overs);
      const batTeamName = sc.batteamname || match.teamAName;
      const bowlTeamName = batTeamName.toLowerCase() === match.teamAName.toLowerCase() ? match.teamBName : match.teamAName;

      scorecardRows.push({
        inningsNumber,
        battingTeam: batTeamName,
        battingShort: sc.batteamsname,
        runs: sc.score ?? 0,
        wickets: sc.wickets ?? 0,
        overs: sc.overs ?? 0,
        legalBalls,
        runRate: sc.runrate ?? 0,
        extras: {
          total: sc.extras?.total ?? 0,
          wides: sc.extras?.wides ?? 0,
          noBalls: sc.extras?.noballs ?? 0,
          byes: sc.extras?.byes ?? 0,
          legByes: sc.extras?.legbyes ?? 0,
          penalty: sc.extras?.penalty ?? 0,
        },
        fours,
        sixes,
        batters,
        bowlers,
        partnerships,
        fow: (sc.fow?.fow ?? []).map((f) => ({
          batsmanName: f.batsmanname ?? '',
          over: f.overnbr ?? 0,
          runs: f.runs ?? 0,
          ballNbr: f.ballnbr ?? 0,
        })),
      });

      const notOut = batters.filter((b) => !b.isOut);
      const strikerName = notOut[0]?.name ?? batters[batters.length - 1]?.name ?? `${batTeamName} Batter 1`;
      const nonStrikerName = notOut[1]?.name ?? batters[batters.length - 2]?.name ?? `${batTeamName} Batter 2`;
      const currentBowler = bowlers[bowlers.length - 1]?.name ?? `${bowlTeamName} Bowler`;

      await prisma.innings.upsert({
        where: {
          matchId_cycleNumber_inningsNumber: {
            matchId: match.id,
            cycleNumber: 1,
            inningsNumber,
          },
        },
        update: {
          battingTeam: batTeamName,
          bowlingTeam: bowlTeamName,
          runs: sc.score ?? 0,
          wickets: sc.wickets ?? 0,
          legalBalls,
          extras: sc.extras?.total ?? 0,
          wides: sc.extras?.wides ?? 0,
          noBalls: sc.extras?.noballs ?? 0,
          byes: sc.extras?.byes ?? 0,
          legByes: sc.extras?.legbyes ?? 0,
          fours,
          sixes,
          strikerName,
          nonStrikerName,
          currentBowler,
          isCompleted: Boolean(scard.ismatchcomplete) || i < (scard.scorecard ?? []).length - 1,
        },
        create: {
          matchId: match.id,
          cycleNumber: 1,
          inningsNumber,
          battingTeam: batTeamName,
          bowlingTeam: bowlTeamName,
          runs: sc.score ?? 0,
          wickets: sc.wickets ?? 0,
          legalBalls,
          maxOvers: match.format === 'ODI' ? 50 : match.format === 'TEST' ? 90 : 20,
          extras: sc.extras?.total ?? 0,
          wides: sc.extras?.wides ?? 0,
          noBalls: sc.extras?.noballs ?? 0,
          byes: sc.extras?.byes ?? 0,
          legByes: sc.extras?.legbyes ?? 0,
          fours,
          sixes,
          strikerName,
          nonStrikerName,
          currentBowler,
          isCompleted: Boolean(scard.ismatchcomplete) || i < (scard.scorecard ?? []).length - 1,
        },
      });
    }

    if (scorecardRows.length > 0) {
      await prisma.match.update({
        where: { id: match.id },
        data: {
          externalScorecard: scorecardRows as unknown as Prisma.InputJsonValue,
          currentInnings: scorecardRows[scorecardRows.length - 1].inningsNumber,
          resultSummary: scard.status || match.resultSummary,
          status: scard.ismatchcomplete ? 'COMPLETED' : match.status,
          winner: scard.ismatchcomplete
            ? inferWinnerFromStatus(scard.status, match.teamAName, match.teamBName) ?? match.winner
            : match.winner,
        },
      });
    }

    // 2. Fetch Ball-by-Ball Commentary (/mcenter/v1/{id}/comm)
    const commPage1 = await cricbuzzGetJson<CricbuzzCommResponse>(`/mcenter/v1/${cricbuzzId}/comm`);
    let allItems = [...(commPage1.comwrapper ?? [])];

    const firstBallsCount = allItems.filter((x) => (x.commentary?.ballnbr ?? 0) > 0).length;
    if (firstBallsCount < 6) {
      const timestamps = allItems.map((x) => x.commentary?.timestamp).filter((t): t is number => Boolean(t && t > 1500000000000));
      const oldestTs = timestamps.length > 0 ? Math.min(...timestamps) : null;
      const latestInningsId = scorecardRows[scorecardRows.length - 1]?.inningsNumber ?? commPage1.inningsid ?? 1;
      if (oldestTs) {
        try {
          const commPage2 = await cricbuzzGetJson<CricbuzzCommResponse>(
            `/mcenter/v1/${cricbuzzId}/comm?tms=${oldestTs}&innings=${latestInningsId}`
          );
          allItems = [...allItems, ...(commPage2.comwrapper ?? [])];
        } catch {
          // Non-fatal pagination fallback
        }
      }
    }

    const inningsMap = new Map(
      (
        await prisma.innings.findMany({
          where: { matchId: match.id, cycleNumber: 1 },
        })
      ).map((inn) => [inn.inningsNumber, inn])
    );

    const parsedDeliveries: ParsedCommDelivery[] = [];
    const seenInPayload = new Set<string>();
    for (const wrapper of allItems) {
      const c = wrapper.commentary;
      if (!c) continue;
      const innMeta = inningsMap.get(c.inningsid ?? 1);
      const parsed = parseCommentaryDelivery(c, innMeta?.nonStrikerName ?? 'Partner');
      if (!parsed) continue;
      const dedupeKey = `${parsed.innings}:${parsed.over}.${parsed.ball}:${parsed.extraType ?? 'legal'}:${parsed.bowler}:${parsed.batsman}`;
      if (seenInPayload.has(dedupeKey)) continue;
      seenInPayload.add(dedupeKey);
      parsedDeliveries.push(parsed);
    }

    // Oldest -> newest chronological order
    parsedDeliveries.sort(
      (a, b) => a.innings - b.innings || a.over - b.over || a.ball - b.ball || a.timestamp.getTime() - b.timestamp.getTime()
    );

    if (parsedDeliveries.length > 0) {
      const existingBalls = await prisma.ball.findMany({
        where: { matchId: match.id, cycleNumber: 1 },
        select: { innings: true, over: true, ball: true, extraType: true, bowler: true, batsman: true },
      });
      const existingKeys = new Set(
        existingBalls.map((eb) => `${eb.innings}:${eb.over}.${eb.ball}:${eb.extraType ?? 'legal'}:${eb.bowler}:${eb.batsman}`)
      );

      const newlyAdded = parsedDeliveries.filter(
        (d) => !existingKeys.has(`${d.innings}:${d.over}.${d.ball}:${d.extraType ?? 'legal'}:${d.bowler}:${d.batsman}`)
      );

      if (newlyAdded.length > 0) {
        const createdBalls = await prisma.$transaction(async (tx) => {
          const curMatch = await tx.match.findUnique({ where: { id: match.id }, select: { lastSeq: true } });
          let seq = curMatch?.lastSeq ?? 0;
          const inserted = [];
          for (const d of newlyAdded) {
            const innRow = inningsMap.get(d.innings) ?? Array.from(inningsMap.values())[0];
            if (!innRow) continue;
            seq += 1;
            const created = await tx.ball.create({
              data: {
                matchId: match.id,
                inningsId: innRow.id,
                cycleNumber: 1,
                seq,
                innings: d.innings,
                over: d.over,
                ball: d.ball,
                isLegal: d.isLegal,
                batsman: d.batsman,
                nonStriker: d.nonStriker,
                bowler: d.bowler,
                runs: d.runs,
                extras: d.extras,
                totalRuns: d.totalRuns,
                extraType: d.extraType,
                wicket: d.wicket,
                dismissalType: d.dismissalType,
                dismissedPlayer: d.dismissedPlayer,
                commentary: d.commentary,
                shotRegion: d.shotRegion,
                speedKmh: d.speedKmh,
                timestamp: d.timestamp,
              },
            });
            inserted.push(created);
          }
          await tx.match.update({ where: { id: match.id }, data: { lastSeq: seq } });
          return inserted;
        });

        if (isLive) {
          for (const cb of createdBalls) {
            await getPubSub().publish(`match:${match.id}`, {
              type: 'ball',
              matchId: cb.matchId,
              seq: cb.seq,
              cycleNumber: cb.cycleNumber,
              innings: cb.innings,
              over: cb.over,
              ball: cb.ball,
              isLegal: cb.isLegal,
              batsman: cb.batsman,
              nonStriker: cb.nonStriker,
              bowler: cb.bowler,
              runs: cb.runs,
              extras: cb.extras,
              totalRuns: cb.totalRuns,
              extraType: cb.extraType,
              wicket: cb.wicket,
              dismissalType: cb.dismissalType,
              dismissedPlayer: cb.dismissedPlayer,
              commentary: cb.commentary,
              shotRegion: cb.shotRegion,
              speedKmh: cb.speedKmh,
              timestamp: cb.timestamp.toISOString(),
            });
          }
        }
      }
    }
  };

  const p = run().finally(() => {
    inFlightHydrations.delete(matchId);
  });
  inFlightHydrations.set(matchId, p);
  return p;
}

export async function hydrateCricbuzzMatchIfNeeded(matchId: string): Promise<void> {
  if (Date.now() < rapidApiCooldownUntil) return;
  try {
    await hydrateCricbuzzMatchDetails(matchId, false);
  } catch (err) {
    logger.warn('On-demand Cricbuzz detail hydration failed', {
      matchId,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

async function upsertSyncedMatches(
  items: NormalizedExternalMatch[],
  externalPrefix: string
): Promise<{
  liveIds: string[];
  completedIds: string[];
  upcomingIds: string[];
}> {
  const prisma = getPrisma();
  const liveIds: string[] = [];
  const completedIds: string[] = [];
  const upcomingIds: string[] = [];

  for (const item of items) {
    if (item.status === 'LIVE' || item.status === 'INNINGS_BREAK') liveIds.push(item.id);
    else if (item.status === 'COMPLETED') completedIds.push(item.id);
    else upcomingIds.push(item.id);

    const existing = await prisma.match.findUnique({ where: { id: item.id } });
    if (!existing) {
      await prisma.match.create({
        data: {
          id: item.id,
          title: item.title,
          series: item.series,
          seriesId: item.seriesId ?? null,
          format: item.format,
          category: item.category,
          leagueBadge: item.leagueBadge,
          venue: item.venue,
          status: item.status,
          source: 'cricbuzz',
          teamAName: item.teamAName,
          teamAShort: item.teamAShort,
          teamAColor: item.teamAColor,
          teamALogo: item.teamALogo,
          teamBName: item.teamBName,
          teamBShort: item.teamBShort,
          teamBColor: item.teamBColor,
          teamBLogo: item.teamBLogo,
          currentInnings: item.currentInnings,
          target: item.target,
          winner: item.winner,
          resultSummary: item.resultSummary,
          scheduledAt: item.scheduledAt,
          startedAt: item.status !== 'UPCOMING' ? item.scheduledAt : null,
          completedAt: item.status === 'COMPLETED' ? new Date() : null,
          simulatorPaused: true,
          cycleNumber: 1,
        },
      });
    } else {
      await prisma.match.update({
        where: { id: item.id },
        data: {
          title: item.title,
          series: item.series,
          seriesId: item.seriesId ?? existing.seriesId ?? null,
          format: item.format,
          category: item.category,
          leagueBadge: item.leagueBadge,
          venue: item.venue,
          status: item.status,
          source: 'cricbuzz',
          currentInnings: item.currentInnings,
          target: item.target,
          winner: item.winner ?? existing.winner,
          resultSummary: item.resultSummary ?? existing.resultSummary,
          scheduledAt: item.scheduledAt,
          completedAt: item.status === 'COMPLETED' ? existing.completedAt ?? new Date() : null,
        },
      });
    }

    for (const inn of item.innings) {
      const existingInn = await prisma.innings.findUnique({
        where: {
          matchId_cycleNumber_inningsNumber: {
            matchId: item.id,
            cycleNumber: 1,
            inningsNumber: inn.inningsNumber,
          },
        },
      });

      await prisma.innings.upsert({
        where: {
          matchId_cycleNumber_inningsNumber: {
            matchId: item.id,
            cycleNumber: 1,
            inningsNumber: inn.inningsNumber,
          },
        },
        update: {
          battingTeam: inn.battingTeam,
          bowlingTeam: inn.bowlingTeam,
          runs: inn.runs,
          wickets: inn.wickets,
          legalBalls: inn.legalBalls,
          isCompleted: item.status === 'COMPLETED' || inn.inningsNumber < item.currentInnings,
        },
        create: {
          matchId: item.id,
          cycleNumber: 1,
          inningsNumber: inn.inningsNumber,
          battingTeam: inn.battingTeam,
          bowlingTeam: inn.bowlingTeam,
          runs: inn.runs,
          wickets: inn.wickets,
          legalBalls: inn.legalBalls,
          maxOvers: inn.maxOvers,
          strikerName: existingInn?.strikerName ?? inn.strikerName,
          nonStrikerName: existingInn?.nonStrikerName ?? inn.nonStrikerName,
          currentBowler: existingInn?.currentBowler ?? inn.currentBowler,
          isCompleted: item.status === 'COMPLETED' || inn.inningsNumber < item.currentInnings,
        },
      });
    }

    if (item.status === 'LIVE' || item.status === 'INNINGS_BREAK') {
      await getPubSub().publish(`match:${item.id}`, {
        type: 'external_sync',
        matchId: item.id,
        title: item.title,
        ts: new Date().toISOString(),
      });
    }
  }

  // Any previously live match from this feed that is no longer active is transitioned to COMPLETED
  const staleLive = await prisma.match.findMany({
    where: {
      id: { startsWith: externalPrefix, notIn: liveIds.length > 0 ? liveIds : ['__none__'] },
      status: { in: ['LIVE', 'INNINGS_BREAK'] },
    },
    select: { id: true },
  });
  if (staleLive.length > 0) {
    await prisma.match.updateMany({
      where: { id: { in: staleLive.map((s) => s.id) } },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
      },
    });
  }

  return { liveIds, completedIds, upcomingIds };
}

async function syncFromCricbuzzRapidApi(): Promise<{
  liveIds: string[];
  completedIds: string[];
  upcomingIds: string[];
  pubDate: string | null;
}> {
  const prisma = getPrisma();

  // Purge any previously stored non-cricket / softball / tennis-ball fixtures
  await prisma.match.deleteMany({
    where: {
      OR: [
        { series: { contains: 'softball', mode: 'insensitive' } },
        { series: { contains: 'tennis ball', mode: 'insensitive' } },
        { series: { contains: 'box cricket', mode: 'insensitive' } },
        { title: { contains: 'softball', mode: 'insensitive' } },
      ],
    },
  });

  // Fetch sequentially so BASIC RapidAPI rate limits (1–2 req/s) never return HTTP 429
  const liveJson = await cricbuzzGetJson<CricbuzzMatchListResponse>('/matches/v1/live');
  const upcomingJson = await cricbuzzGetJson<CricbuzzMatchListResponse>('/matches/v1/upcoming');
  const recentJson = await cricbuzzGetJson<CricbuzzMatchListResponse>('/matches/v1/recent');

  const byId = new Map<string, NormalizedExternalMatch>();

  for (const m of normalizeCricbuzzFeed(recentJson, 'recent')) {
    byId.set(m.id, m);
  }
  for (const m of normalizeCricbuzzFeed(upcomingJson, 'upcoming')) {
    byId.set(m.id, m);
  }
  for (const m of normalizeCricbuzzFeed(liveJson, 'live')) {
    byId.set(m.id, m);
  }

  // Also pull rich upcoming schedules for International, Leagues (BBL, SA20, Super Smash), and Women's cricket (incl. WPL!)
  const scheduleFeeds: Array<[string, MatchCategoryExt]> = [
    ['/schedule/v1/international', 'INTERNATIONAL'],
    ['/schedule/v1/league', 'LEAGUE'],
    ['/schedule/v1/women', 'WOMEN'],
  ];
  for (const [schedPath, schedCat] of scheduleFeeds) {
    try {
      const schedJson = await cricbuzzGetJson<CricbuzzScheduleResponse>(schedPath);
      for (const m of normalizeCricbuzzSchedule(schedJson, schedCat)) {
        if (!byId.has(m.id)) {
          byId.set(m.id, m);
        }
      }
    } catch (err) {
      logger.warn('Optional Cricbuzz schedule fetch failed', { schedPath, error: String(err) });
    }
  }

  // Keep ALL LIVE, up to 10 UPCOMING per category (40 max), and up to 10 recent COMPLETED per category
  const all = Array.from(byId.values());
  const liveList = all.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  const upcomingByCat: Record<MatchCategoryExt, number> = { INTERNATIONAL: 0, LEAGUE: 0, DOMESTIC: 0, WOMEN: 0 };
  const curatedUpcoming: NormalizedExternalMatch[] = [];
  for (const m of all.filter((x) => x.status === 'UPCOMING').sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())) {
    if (upcomingByCat[m.category] < 10) {
      upcomingByCat[m.category] += 1;
      curatedUpcoming.push(m);
    }
  }
  const completedByCat: Record<MatchCategoryExt, number> = { INTERNATIONAL: 0, LEAGUE: 0, DOMESTIC: 0, WOMEN: 0 };
  const curatedCompleted: NormalizedExternalMatch[] = [];
  for (const m of all.filter((x) => x.status === 'COMPLETED')) {
    if (completedByCat[m.category] < 10) {
      completedByCat[m.category] += 1;
      curatedCompleted.push(m);
    }
  }

  const curatedList = [...liveList, ...curatedUpcoming, ...curatedCompleted];
  const counts = await upsertSyncedMatches(curatedList, 'live-cricbuzz-');

  // Hydrate full /scard + /comm for ALL active LIVE matches + up to 5 unhydrated COMPLETED matches per sync cycle
  const hydrateTargets: string[] = [...counts.liveIds];
  if (counts.completedIds.length > 0) {
    const needHydration = await prisma.match.findMany({
      where: {
        id: { in: counts.completedIds },
      },
      select: { id: true, category: true, scheduledAt: true, externalScorecard: true },
      orderBy: { scheduledAt: 'desc' },
    });
    const unhydrated = needHydration
      .filter((m) => !m.externalScorecard)
      .sort((a, b) => (a.category === 'INTERNATIONAL' ? -1 : 1) - (b.category === 'INTERNATIONAL' ? -1 : 1))
      .slice(0, 5)
      .map((m) => m.id);
    hydrateTargets.push(...unhydrated);
  }

  for (const targetId of hydrateTargets) {
    try {
      await hydrateCricbuzzMatchDetails(targetId, true);
    } catch (err) {
      logger.warn('Failed hydrating Cricbuzz match details', {
        matchId: targetId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { ...counts, pubDate: new Date().toISOString() };
}

async function syncFromCricketDataApi(): Promise<{
  liveIds: string[];
  completedIds: string[];
  upcomingIds: string[];
  pubDate: string | null;
}> {
  const res = await httpsGetTextIpv4(
    `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(env.cricketDataApiKey)}&offset=0`,
    {},
    10000
  );
  if (res.statusCode >= 400) {
    throw new Error(`CricketData HTTP ${res.statusCode}`);
  }
  const json = JSON.parse(res.body) as {
    data?: Array<{
      id: string;
      name: string;
      matchType?: string;
      status?: string;
      venue?: string;
      dateTimeGMT?: string;
      teams?: string[];
      score?: Array<{ r: number; w: number; o: number; inning: string }>;
      matchStarted?: boolean;
      matchEnded?: boolean;
    }>;
  };

  const prisma = getPrisma();
  const existingMatches = await prisma.match.findMany({
    where: { id: { startsWith: 'live-cricbuzz-' } },
    select: {
      id: true,
      title: true,
      series: true,
      seriesId: true,
      format: true,
      category: true,
      leagueBadge: true,
      venue: true,
      teamAName: true,
      teamBName: true,
      scheduledAt: true,
      status: true,
    },
  });

  const dupCricApiIds: string[] = [];
  const normalized: NormalizedExternalMatch[] = [];
  for (const m of (json.data ?? []).slice(0, 25)) {
    const teamA = m.teams?.[0] ?? 'Team A';
    const teamB = m.teams?.[1] ?? 'Team B';
    if (isExcludedNonCricketMatch(m.name, '', teamA, teamB)) continue;

    const metaA = inferTeamMeta(teamA);
    const metaB = inferTeamMeta(teamB);
    const isWomen = /women|\bwpl\b|\bwbbl\b/i.test(m.name);
    const baseCat: MatchCategoryExt = isWomen
      ? 'WOMEN'
      : metaA.category === 'INTERNATIONAL' && metaB.category === 'INTERNATIONAL'
        ? 'INTERNATIONAL'
        : 'LEAGUE';
    const status: 'LIVE' | 'UPCOMING' | 'COMPLETED' = m.matchEnded ? 'COMPLETED' : m.matchStarted ? 'LIVE' : 'UPCOMING';
    const fmt = (m.matchType ?? 'T20').toUpperCase();

    // Merge into existing Cricbuzz match if team pair & format/desc match (avoids duplicates!)
    const matchDescPart = m.name.split(',')[1]?.trim().toLowerCase() ?? '';
    const existingCb = existingMatches.find((c) => {
      const ca = c.teamAName.toLowerCase();
      const cb = c.teamBName.toLowerCase();
      const ra = metaA.name.toLowerCase();
      const rb = metaB.name.toLowerCase();
      const teamHit = (ca === ra && cb === rb) || (ca === rb && cb === ra);
      if (!teamHit) return false;
      if (matchDescPart && c.title.toLowerCase().includes(matchDescPart)) return true;
      return c.format.toUpperCase() === fmt && (c.status === 'LIVE' || c.status === 'INNINGS_BREAK');
    });
    if (existingCb) {
      dupCricApiIds.push(`live-cricapi-${m.id.slice(0, 20)}`);
    }

    const innings = (m.score ?? []).slice(0, 4).map((sc, idx) => {
      const innLabel = sc.inning.toLowerCase().replace(/\s+inning\s+\d+$/i, '').trim();
      const batMeta = innLabel.includes(metaB.name.toLowerCase()) && !innLabel.startsWith(metaA.name.toLowerCase())
        ? metaB
        : metaA;
      const bowlMeta = batMeta.name === metaA.name ? metaB : metaA;
      return {
        inningsNumber: idx + 1,
        battingTeam: batMeta.name,
        bowlingTeam: bowlMeta.name,
        runs: sc.r ?? 0,
        wickets: sc.w ?? 0,
        legalBalls: toLegalBallsFromOvers(sc.o),
        maxOvers: fmt === 'ODI' ? 50 : fmt === 'TEST' ? 90 : 20,
        strikerName: `${batMeta.short} Active Batter`,
        nonStrikerName: `${batMeta.short} Partner`,
        currentBowler: `${bowlMeta.short} Bowler`,
      };
    });

    normalized.push({
      id: existingCb ? existingCb.id : `live-cricapi-${m.id.slice(0, 20)}`,
      seriesId: existingCb?.seriesId ?? null,
      title: existingCb?.title ?? m.name.split(',')[0].trim(),
      series: existingCb?.series ?? (m.name.split(',').slice(2).join(',').trim() || `CricketData • ${fmt}`),
      format: existingCb?.format ?? fmt,
      category: (existingCb?.category as MatchCategoryExt) ?? baseCat,
      leagueBadge: existingCb?.leagueBadge ?? inferLeagueBadge(m.name, baseCat),
      venue: existingCb?.venue ?? m.venue ?? 'Synced Venue',
      status,
      teamAName: existingCb?.teamAName ?? metaA.name,
      teamAShort: metaA.short,
      teamAColor: metaA.color,
      teamALogo: metaA.logo,
      teamBName: existingCb?.teamBName ?? metaB.name,
      teamBShort: metaB.short,
      teamBColor: metaB.color,
      teamBLogo: metaB.logo,
      currentInnings: innings.length > 0 ? innings.length : 1,
      target: fmt !== 'TEST' && innings.length >= 1 ? innings[0].runs + 1 : null,
      winner: status === 'COMPLETED' ? inferWinnerFromStatus(m.status, metaA.name, metaB.name) : null,
      resultSummary: m.status ?? null,
      scheduledAt: existingCb?.scheduledAt ?? (m.dateTimeGMT ? new Date(m.dateTimeGMT) : new Date()),
      innings,
    });
  }

  if (dupCricApiIds.length > 0) {
    await prisma.match.deleteMany({ where: { id: { in: dupCricApiIds } } });
  }

  const counts = await upsertSyncedMatches(normalized, 'live-cricapi-');
  return { ...counts, pubDate: new Date().toISOString() };
}

async function syncFromPublicRss(): Promise<{
  liveIds: string[];
  completedIds: string[];
  upcomingIds: string[];
  pubDate: string | null;
}> {
  const res = await httpsGetTextIpv4('https://static.cricinfo.com/rss/livescores.xml', {}, 10000);
  if (res.statusCode >= 400) {
    throw new Error(`RSS HTTP ${res.statusCode}`);
  }
  const xml = res.body;
  const pubDate = extractXmlTag(xml, 'pubDate') || null;
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];

  const prisma = getPrisma();
  const existingCandidates = await prisma.match.findMany({
    where: {
      id: { startsWith: 'live-cricbuzz-' },
      status: { in: ['LIVE', 'INNINGS_BREAK', 'UPCOMING'] },
    },
    select: {
      id: true,
      title: true,
      series: true,
      seriesId: true,
      format: true,
      category: true,
      leagueBadge: true,
      venue: true,
      teamAName: true,
      teamBName: true,
      scheduledAt: true,
    },
  });

  const duplicateRssIdsToDelete: string[] = [];
  const normalized: NormalizedExternalMatch[] = [];
  for (const rawItem of itemMatches) {
    const title = extractXmlTag(rawItem, 'title');
    const guid = extractXmlTag(rawItem, 'guid') || extractXmlTag(rawItem, 'link');
    const idMatch = guid.match(/(\d+)\.html/);
    if (!title || !idMatch) continue;

    const extId = idMatch[1];
    const sides = title.split(/\s+v\s+/i);
    if (sides.length < 2) continue;

    const sideA = parseRssSide(sides[0]);
    const sideB = parseRssSide(sides[1]);
    const metaA = inferTeamMeta(sideA.teamName);
    const metaB = inferTeamMeta(sideB.teamName);
    if (isExcludedNonCricketMatch(title, '', metaA.name, metaB.name)) continue;

    const cat = metaA.category === 'INTERNATIONAL' && metaB.category === 'INTERNATIONAL' ? 'INTERNATIONAL' : 'LEAGUE';

    // Match against an existing Cricbuzz LIVE/UPCOMING fixture by team pair to avoid duplicate cards
    const existingCb = existingCandidates.find((c) => {
      const ca = c.teamAName.toLowerCase();
      const cb = c.teamBName.toLowerCase();
      const ra = metaA.name.toLowerCase();
      const rb = metaB.name.toLowerCase();
      return (ca === ra && cb === rb) || (ca === rb && cb === ra);
    });
    if (existingCb) {
      duplicateRssIdsToDelete.push(`live-rss-${extId}`);
    }

    const innings: NormalizedExternalMatch['innings'] = [];
    if (sideA.hasScore && !sideA.isBatting) {
      innings.push({
        inningsNumber: 1,
        battingTeam: metaA.name,
        bowlingTeam: metaB.name,
        runs: sideA.runs,
        wickets: sideA.wickets,
        legalBalls: 120,
        maxOvers: 20,
        strikerName: `${metaA.short} Innings Complete`,
        nonStrikerName: `${metaA.short} Squad`,
        currentBowler: `${metaB.short} Bowling`,
      });
    }
    if (sideB.hasScore) {
      const firstIsB = sideA.isBatting && !sideB.isBatting;
      if (firstIsB) {
        innings.push({
          inningsNumber: 1,
          battingTeam: metaB.name,
          bowlingTeam: metaA.name,
          runs: sideB.runs,
          wickets: sideB.wickets,
          legalBalls: 120,
          maxOvers: 20,
          strikerName: `${metaB.short} Innings Complete`,
          nonStrikerName: `${metaB.short} Squad`,
          currentBowler: `${metaA.short} Bowling`,
        });
        innings.push({
          inningsNumber: 2,
          battingTeam: metaA.name,
          bowlingTeam: metaB.name,
          runs: sideA.runs,
          wickets: sideA.wickets,
          legalBalls: 0,
          maxOvers: 20,
          strikerName: `${metaA.short} Crease`,
          nonStrikerName: `${metaA.short} Partner`,
          currentBowler: `${metaB.short} Attack`,
        });
      } else {
        innings.push({
          inningsNumber: innings.length + 1,
          battingTeam: metaB.name,
          bowlingTeam: metaA.name,
          runs: sideB.runs,
          wickets: sideB.wickets,
          legalBalls: 0,
          maxOvers: 20,
          strikerName: `${metaB.short} Crease`,
          nonStrikerName: `${metaB.short} Partner`,
          currentBowler: `${metaA.short} Attack`,
        });
      }
    } else if (sideA.hasScore && innings.length === 0) {
      innings.push({
        inningsNumber: 1,
        battingTeam: metaA.name,
        bowlingTeam: metaB.name,
        runs: sideA.runs,
        wickets: sideA.wickets,
        legalBalls: 0,
        maxOvers: 20,
        strikerName: `${metaA.short} Crease`,
        nonStrikerName: `${metaA.short} Partner`,
        currentBowler: `${metaB.short} Attack`,
      });
    }

    normalized.push({
      id: existingCb ? existingCb.id : `live-rss-${extId}`,
      seriesId: existingCb?.seriesId ?? null,
      title: existingCb?.title ?? `${metaA.name} vs ${metaB.name}`,
      series: existingCb?.series ?? `Live External Feed (Cricinfo RSS #${extId})`,
      format: existingCb?.format ?? 'T20',
      category: (existingCb?.category as MatchCategoryExt) ?? cat,
      leagueBadge: existingCb?.leagueBadge ?? (cat === 'INTERNATIONAL' ? 'INTL' : 'LEAGUE'),
      venue: existingCb?.venue ?? 'Synced External Venue',
      status: sideA.hasScore || sideB.hasScore ? 'LIVE' : 'UPCOMING',
      teamAName: existingCb?.teamAName ?? metaA.name,
      teamAShort: metaA.short,
      teamAColor: metaA.color,
      teamALogo: metaA.logo,
      teamBName: existingCb?.teamBName ?? metaB.name,
      teamBShort: metaB.short,
      teamBColor: metaB.color,
      teamBLogo: metaB.logo,
      currentInnings: innings.length >= 2 ? 2 : 1,
      target: innings.length >= 2 ? innings[0].runs + 1 : null,
      winner: null,
      resultSummary: null,
      scheduledAt: existingCb?.scheduledAt ?? (pubDate ? new Date(pubDate) : new Date()),
      innings,
    });
  }

  if (duplicateRssIdsToDelete.length > 0) {
    await prisma.match.deleteMany({
      where: { id: { in: duplicateRssIdsToDelete } },
    });
  }

  const counts = await upsertSyncedMatches(normalized, 'live-rss-');
  return { ...counts, pubDate };
}

export async function runExternalSyncOnce(): Promise<SyncStatusSnapshot> {
  if (!syncState.enabled) {
    return syncState;
  }

  let primaryWarning: string | null = null;
  try {
    let result: {
      liveIds: string[];
      completedIds: string[];
      upcomingIds: string[];
      pubDate: string | null;
    };
    if (env.cricbuzzRapidApiKey) {
      try {
        syncState.activeProvider = 'cricbuzz_rapidapi';
        result = await syncFromCricbuzzRapidApi();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        primaryWarning = `Cricbuzz RapidAPI (${env.cricbuzzRapidApiHost}): ${msg}`;
        logger.warn('Cricbuzz RapidAPI sync failed, falling back', { error: primaryWarning });
        syncState.activeProvider = env.cricketDataApiKey ? 'cricketdata' : 'public_rss';
        result = env.cricketDataApiKey ? await syncFromCricketDataApi() : await syncFromPublicRss();
      }
    } else if (env.cricketDataApiKey) {
      syncState.activeProvider = 'cricketdata';
      result = await syncFromCricketDataApi();
    } else {
      syncState.activeProvider = 'public_rss';
      result = await syncFromPublicRss();
    }

    syncState.lastSyncAt = new Date().toISOString();
    syncState.lastSyncStatus = primaryWarning ? 'error' : 'ok';
    syncState.lastError = primaryWarning;
    syncState.syncedLiveCount = result.liveIds.length;
    syncState.syncedCompletedCount = result.completedIds.length;
    syncState.syncedUpcomingCount = result.upcomingIds.length;
    syncState.syncedMatchIds = [...result.liveIds, ...result.upcomingIds, ...result.completedIds].slice(0, 40);
    syncState.feedPubDate = result.pubDate;

    logger.info('External cricket feed sync succeeded', {
      provider: syncState.activeProvider,
      liveCount: result.liveIds.length,
      completedCount: result.completedIds.length,
      upcomingCount: result.upcomingIds.length,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    syncState.lastSyncAt = new Date().toISOString();
    syncState.lastSyncStatus = 'error';
    syncState.lastError = primaryWarning ? `${primaryWarning}; fallback failed: ${msg}` : msg;
    logger.warn('External cricket feed sync error', {
      provider: syncState.activeProvider,
      error: syncState.lastError,
    });
  }

  return { ...syncState };
}

export function getSyncStatus(): SyncStatusSnapshot {
  return { ...syncState };
}

let syncTimer: NodeJS.Timeout | null = null;
let fastRssTimer: NodeJS.Timeout | null = null;

async function runFastLiveRssTick(): Promise<void> {
  try {
    const result = await syncFromPublicRss();
    syncState.lastSyncAt = new Date().toISOString();
    syncState.feedPubDate = result.pubDate;
    if (syncState.activeProvider === 'public_rss' || Date.now() < rapidApiCooldownUntil) {
      syncState.activeProvider = 'public_rss';
      syncState.lastSyncStatus = 'ok';
      syncState.syncedLiveCount = result.liveIds.length;
    }
  } catch (err) {
    logger.warn('Fast live RSS score tick failed', { error: String(err) });
  }
}

export function startExternalSyncLoop(): void {
  if (!env.liveFeedSyncEnabled || env.nodeEnv === 'test' || syncTimer) return;

  // Immediate startup sync (falls back cleanly to free Cricinfo RSS if RapidAPI is at 429 quota)
  void runFastLiveRssTick();
  void runExternalSyncOnce();

  // Fast live-score loop using free zero-quota Cricinfo RSS every 12 seconds
  fastRssTimer = setInterval(() => {
    void runFastLiveRssTick();
  }, 12000);

  // Full Cricbuzz RapidAPI sync loop (respects monthly quota with cooldown)
  const intervalMs = Math.max(5 * 60 * 1000, env.liveFeedSyncIntervalMs);
  syncTimer = setInterval(() => {
    void runExternalSyncOnce();
  }, intervalMs);

  logger.info('Dual-tier live cricket sync initialized', {
    fastRssIntervalMs: 12000,
    fullSyncIntervalMs: intervalMs,
    provider: syncState.activeProvider,
  });
}

export function stopExternalSyncLoop(): void {
  if (fastRssTimer) {
    clearInterval(fastRssTimer);
    fastRssTimer = null;
  }
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}

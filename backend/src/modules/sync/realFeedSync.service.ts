import https from 'node:https';
import { getPrisma } from '../../database/prisma.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getPubSub } from '../../services/pubsub.js';

function httpsGetTextIpv4(
  urlStr: string,
  headers: Record<string, string> = {},
  timeoutMs = 10000
): Promise<string> {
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
        if ((res.statusCode ?? 500) >= 400) {
          res.resume();
          reject(new Error(`External HTTP ${res.statusCode} from ${urlStr}`));
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => resolve(body));
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error(`Timeout after ${timeoutMs}ms fetching ${urlStr}`));
    });
    req.on('error', reject);
  });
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
  syncedMatchIds: [],
  feedPubDate: null,
};

const KNOWN_TEAMS: Record<string, { short: string; color: string; category?: 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC' }> = {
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
  // Match trailing score like "India 191/8" or "Team 120" or "Team 210/4 & 85/2"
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

function extractXmlTag(block: string, tag: string): string {
  const rx = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(rx);
  return m ? m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim() : '';
}

interface NormalizedExternalMatch {
  id: string;
  title: string;
  series: string;
  format: string;
  category: 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC';
  leagueBadge: string;
  venue: string;
  status: 'LIVE' | 'UPCOMING' | 'COMPLETED';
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

async function upsertSyncedMatches(items: NormalizedExternalMatch[], prefix: string): Promise<string[]> {
  const prisma = getPrisma();
  const activeLiveIds: string[] = [];

  for (const item of items) {
    if (item.status === 'LIVE') activeLiveIds.push(item.id);

    const existing = await prisma.match.findUnique({ where: { id: item.id } });
    if (!existing) {
      await prisma.match.create({
        data: {
          id: item.id,
          title: item.title,
          series: item.series,
          format: item.format,
          category: item.category,
          leagueBadge: item.leagueBadge,
          venue: item.venue,
          status: item.status,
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
          startedAt: item.status !== 'UPCOMING' ? new Date() : null,
          completedAt: item.status === 'COMPLETED' ? new Date() : null,
          simulatorPaused: true, // Never locally simulate external synced fixtures
          cycleNumber: 1,
        },
      });
    } else {
      await prisma.match.update({
        where: { id: item.id },
        data: {
          title: item.title,
          series: item.series,
          status: item.status,
          currentInnings: item.currentInnings,
          target: item.target,
          winner: item.winner,
          resultSummary: item.resultSummary,
          completedAt: item.status === 'COMPLETED' ? existing.completedAt ?? new Date() : null,
        },
      });
    }

    for (const inn of item.innings) {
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
          strikerName: inn.strikerName,
          nonStrikerName: inn.nonStrikerName,
          currentBowler: inn.currentBowler,
          isCompleted: item.status === 'COMPLETED',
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
          strikerName: inn.strikerName,
          nonStrikerName: inn.nonStrikerName,
          currentBowler: inn.currentBowler,
          isCompleted: item.status === 'COMPLETED',
        },
      });
    }

    if (item.status === 'LIVE') {
      await getPubSub().publish(`match:${item.id}`, {
        type: 'external_sync',
        matchId: item.id,
        title: item.title,
        ts: new Date().toISOString(),
      });
    }
  }

  // Transition any previously live match from this external prefix that dropped off the live feed to COMPLETED
  const staleLive = await prisma.match.findMany({
    where: {
      id: { startsWith: prefix, notIn: activeLiveIds.length > 0 ? activeLiveIds : ['__none__'] },
      status: { in: ['LIVE', 'INNINGS_BREAK'] },
    },
    select: { id: true },
  });
  if (staleLive.length > 0) {
    await prisma.match.updateMany({
      where: { id: { in: staleLive.map((s) => s.id) } },
      data: {
        status: 'COMPLETED',
        resultSummary: 'Completed in external live feed',
        completedAt: new Date(),
      },
    });
  }

  return activeLiveIds;
}

async function syncFromCricbuzzRapidApi(): Promise<{ ids: string[]; pubDate: string | null }> {
  const raw = await httpsGetTextIpv4(
    `https://${env.cricbuzzRapidApiHost}/matches/v1/live`,
    {
      'x-rapidapi-key': env.cricbuzzRapidApiKey,
      'x-rapidapi-host': env.cricbuzzRapidApiHost,
    },
    10000
  );
  const json = JSON.parse(raw) as {
    typeMatches?: Array<{
      matchType?: string;
      seriesMatches?: Array<{
        seriesAdWrapper?: {
          seriesName?: string;
          matches?: Array<{
            matchInfo?: {
              matchId: number;
              seriesName?: string;
              matchDesc?: string;
              matchFormat?: string;
              startDate?: string;
              status?: string;
              state?: string;
              team1?: { teamName?: string; teamSName?: string };
              team2?: { teamName?: string; teamSName?: string };
              venueInfo?: { ground?: string; city?: string };
            };
            matchScore?: {
              team1Score?: { inngs1?: { runs?: number; wickets?: number; overs?: number } };
              team2Score?: { inngs1?: { runs?: number; wickets?: number; overs?: number } };
            };
          }>;
        };
      }>;
    }>;
  };

  const normalized: NormalizedExternalMatch[] = [];
  for (const tm of json.typeMatches ?? []) {
    const cat: 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC' =
      tm.matchType?.toLowerCase().includes('league')
        ? 'LEAGUE'
        : tm.matchType?.toLowerCase().includes('domestic')
          ? 'DOMESTIC'
          : 'INTERNATIONAL';

    for (const sm of tm.seriesMatches ?? []) {
      const series = sm.seriesAdWrapper;
      if (!series?.matches) continue;
      for (const m of series.matches) {
        const info = m.matchInfo;
        if (!info?.matchId) continue;
        const metaA = inferTeamMeta(info.team1?.teamName ?? info.team1?.teamSName ?? 'Team A');
        const metaB = inferTeamMeta(info.team2?.teamName ?? info.team2?.teamSName ?? 'Team B');
        const stateLower = (info.state ?? '').toLowerCase();
        const status: 'LIVE' | 'UPCOMING' | 'COMPLETED' =
          stateLower.includes('complete') || stateLower.includes('abandon')
            ? 'COMPLETED'
            : stateLower.includes('preview') || stateLower.includes('upcoming')
              ? 'UPCOMING'
              : 'LIVE';

        const toLegal = (ov?: number) => {
          if (!ov) return 0;
          const whole = Math.floor(ov);
          const part = Math.round((ov - whole) * 10);
          return whole * 6 + part;
        };

        const innings: NormalizedExternalMatch['innings'] = [];
        const i1 = m.matchScore?.team1Score?.inngs1;
        const i2 = m.matchScore?.team2Score?.inngs1;
        if (i1 && i1.runs !== undefined) {
          innings.push({
            inningsNumber: 1,
            battingTeam: metaA.name,
            bowlingTeam: metaB.name,
            runs: i1.runs ?? 0,
            wickets: i1.wickets ?? 0,
            legalBalls: toLegal(i1.overs),
            maxOvers: info.matchFormat === 'ODI' ? 50 : info.matchFormat === 'TEST' ? 90 : 20,
            strikerName: `${metaA.short} Batter 1`,
            nonStrikerName: `${metaA.short} Batter 2`,
            currentBowler: `${metaB.short} Bowler`,
          });
        }
        if (i2 && i2.runs !== undefined) {
          innings.push({
            inningsNumber: 2,
            battingTeam: metaB.name,
            bowlingTeam: metaA.name,
            runs: i2.runs ?? 0,
            wickets: i2.wickets ?? 0,
            legalBalls: toLegal(i2.overs),
            maxOvers: info.matchFormat === 'ODI' ? 50 : info.matchFormat === 'TEST' ? 90 : 20,
            strikerName: `${metaB.short} Batter 1`,
            nonStrikerName: `${metaB.short} Batter 2`,
            currentBowler: `${metaA.short} Bowler`,
          });
        }

        normalized.push({
          id: `live-cricbuzz-${info.matchId}`,
          title: `${metaA.name} vs ${metaB.name}`,
          series: `Cricbuzz Live • ${info.seriesName ?? series.seriesName ?? 'Series'}`,
          format: info.matchFormat ?? 'T20',
          category: cat,
          leagueBadge: cat === 'INTERNATIONAL' ? 'INTL' : cat === 'LEAGUE' ? 'LEAGUE' : 'DOM',
          venue: [info.venueInfo?.ground, info.venueInfo?.city].filter(Boolean).join(', ') || 'Cricbuzz Live Venue',
          status,
          teamAName: metaA.name,
          teamAShort: info.team1?.teamSName || metaA.short,
          teamAColor: metaA.color,
          teamALogo: metaA.logo,
          teamBName: metaB.name,
          teamBShort: info.team2?.teamSName || metaB.short,
          teamBColor: metaB.color,
          teamBLogo: metaB.logo,
          currentInnings: innings.length >= 2 ? 2 : 1,
          target: innings.length >= 1 ? innings[0].runs + 1 : null,
          winner: null,
          resultSummary: status === 'COMPLETED' ? info.status ?? null : null,
          scheduledAt: info.startDate ? new Date(Number(info.startDate)) : new Date(),
          innings,
        });
      }
    }
  }

  const ids = await upsertSyncedMatches(normalized, 'live-cricbuzz-');
  return { ids, pubDate: new Date().toISOString() };
}

async function syncFromCricketDataApi(): Promise<{ ids: string[]; pubDate: string | null }> {
  const raw = await httpsGetTextIpv4(
    `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(env.cricketDataApiKey)}&offset=0`,
    {},
    10000
  );
  const json = JSON.parse(raw) as {
    status?: string;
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

  const normalized: NormalizedExternalMatch[] = [];
  for (const m of (json.data ?? []).slice(0, 12)) {
    const teamA = m.teams?.[0] ?? 'Team A';
    const teamB = m.teams?.[1] ?? 'Team B';
    const metaA = inferTeamMeta(teamA);
    const metaB = inferTeamMeta(teamB);
    const cat = metaA.category === 'INTERNATIONAL' && metaB.category === 'INTERNATIONAL' ? 'INTERNATIONAL' : 'LEAGUE';
    const status: 'LIVE' | 'UPCOMING' | 'COMPLETED' = m.matchEnded
      ? 'COMPLETED'
      : m.matchStarted
        ? 'LIVE'
        : 'UPCOMING';

    const innings = (m.score ?? []).slice(0, 2).map((sc, idx) => {
      const batting = sc.inning.toLowerCase().includes(metaB.name.toLowerCase()) ? metaB : metaA;
      const bowling = batting.name === metaA.name ? metaB : metaA;
      const whole = Math.floor(sc.o || 0);
      const frac = Math.round(((sc.o || 0) - whole) * 10);
      return {
        inningsNumber: idx + 1,
        battingTeam: batting.name,
        bowlingTeam: bowling.name,
        runs: sc.r ?? 0,
        wickets: sc.w ?? 0,
        legalBalls: whole * 6 + frac,
        maxOvers: m.matchType?.toUpperCase() === 'ODI' ? 50 : m.matchType?.toUpperCase() === 'TEST' ? 90 : 20,
        strikerName: `${batting.short} Active Batter`,
        nonStrikerName: `${batting.short} Partner`,
        currentBowler: `${bowling.short} Bowler`,
      };
    });

    normalized.push({
      id: `live-cricapi-${m.id.slice(0, 20)}`,
      title: `${metaA.name} vs ${metaB.name}`,
      series: `CricketData Live Sync • ${m.matchType?.toUpperCase() ?? 'CRICKET'}`,
      format: m.matchType?.toUpperCase() ?? 'T20',
      category: cat,
      leagueBadge: cat === 'INTERNATIONAL' ? 'INTL' : 'LEAGUE',
      venue: m.venue ?? 'Synced External Venue',
      status,
      teamAName: metaA.name,
      teamAShort: metaA.short,
      teamAColor: metaA.color,
      teamALogo: metaA.logo,
      teamBName: metaB.name,
      teamBShort: metaB.short,
      teamBColor: metaB.color,
      teamBLogo: metaB.logo,
      currentInnings: innings.length >= 2 ? 2 : 1,
      target: innings.length >= 1 ? innings[0].runs + 1 : null,
      winner: null,
      resultSummary: status === 'COMPLETED' ? m.status ?? null : null,
      scheduledAt: m.dateTimeGMT ? new Date(m.dateTimeGMT) : new Date(),
      innings,
    });
  }

  const ids = await upsertSyncedMatches(normalized, 'live-cricapi-');
  return { ids, pubDate: new Date().toISOString() };
}

async function syncFromPublicRss(): Promise<{ ids: string[]; pubDate: string | null }> {
  const xml = await httpsGetTextIpv4('https://static.cricinfo.com/rss/livescores.xml', {}, 10000);
  const pubDate = extractXmlTag(xml, 'pubDate') || null;
  const itemMatches = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];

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
    const cat =
      metaA.category === 'INTERNATIONAL' && metaB.category === 'INTERNATIONAL'
        ? 'INTERNATIONAL'
        : 'LEAGUE';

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
          strikerName: `${metaA.short} Crease (Live Feed)`,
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
          strikerName: `${metaB.short} Crease (Live Feed)`,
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
        strikerName: `${metaA.short} Crease (Live Feed)`,
        nonStrikerName: `${metaA.short} Partner`,
        currentBowler: `${metaB.short} Attack`,
      });
    }

    normalized.push({
      id: `live-rss-${extId}`,
      title: `${metaA.name} vs ${metaB.name}`,
      series: `Live External Feed (Cricinfo RSS #${extId})`,
      format: 'T20',
      category: cat,
      leagueBadge: cat === 'INTERNATIONAL' ? 'INTL' : 'LEAGUE',
      venue: 'Synced Live External Feed',
      status: sideA.hasScore || sideB.hasScore ? 'LIVE' : 'UPCOMING',
      teamAName: metaA.name,
      teamAShort: metaA.short,
      teamAColor: metaA.color,
      teamALogo: metaA.logo,
      teamBName: metaB.name,
      teamBShort: metaB.short,
      teamBColor: metaB.color,
      teamBLogo: metaB.logo,
      currentInnings: innings.length >= 2 ? 2 : 1,
      target: innings.length >= 2 ? innings[0].runs + 1 : null,
      winner: null,
      resultSummary: null,
      scheduledAt: pubDate ? new Date(pubDate) : new Date(),
      innings,
    });
  }

  const ids = await upsertSyncedMatches(normalized, 'live-rss-');
  return { ids, pubDate };
}

export async function runExternalSyncOnce(): Promise<SyncStatusSnapshot> {
  if (!syncState.enabled) {
    return syncState;
  }

  let primaryWarning: string | null = null;
  try {
    let result: { ids: string[]; pubDate: string | null };
    if (env.cricbuzzRapidApiKey) {
      try {
        syncState.activeProvider = 'cricbuzz_rapidapi';
        result = await syncFromCricbuzzRapidApi();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        primaryWarning = `Cricbuzz RapidAPI (${env.cricbuzzRapidApiHost}): ${msg}`;
        logger.warn('Cricbuzz RapidAPI sync failed, falling back to public RSS', { error: primaryWarning });
        syncState.activeProvider = env.cricketDataApiKey ? 'cricketdata' : 'public_rss';
        result = env.cricketDataApiKey
          ? await syncFromCricketDataApi()
          : await syncFromPublicRss();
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
    syncState.syncedLiveCount = result.ids.length;
    syncState.syncedMatchIds = result.ids;
    syncState.feedPubDate = result.pubDate;

    logger.info('External cricket feed sync succeeded', {
      provider: syncState.activeProvider,
      syncedLiveCount: result.ids.length,
      syncedMatchIds: result.ids,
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

export function startExternalSyncLoop(): void {
  if (!env.liveFeedSyncEnabled || env.nodeEnv === 'test' || syncTimer) return;
  void runExternalSyncOnce();
  const intervalMs = Math.max(20000, env.liveFeedSyncIntervalMs);
  syncTimer = setInterval(() => {
    void runExternalSyncOnce();
  }, intervalMs);
  logger.info('Real cricket feed sync loop initialized', {
    provider: syncState.activeProvider,
    intervalMs,
  });
}

export function stopExternalSyncLoop(): void {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}

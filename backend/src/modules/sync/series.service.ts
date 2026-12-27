import https from 'node:https';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { getPrisma } from '../../database/prisma.js';

export type MatchCategoryExt = 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC' | 'WOMEN';

const EXCLUDED_NON_CRICKET_REGEX =
  /softball|tennis[\s-]?ball|box[\s-]?cricket|gully[\s-]?cricket|tape[\s-]?ball|street[\s-]?cricket|corporate[\s-]?league/i;

export function isExcludedNonCricketMatch(
  seriesName?: string,
  matchDesc?: string,
  teamA?: string,
  teamB?: string
): boolean {
  const combined = [seriesName, matchDesc, teamA, teamB].filter(Boolean).join(' ');
  return EXCLUDED_NON_CRICKET_REGEX.test(combined);
}

export function inferLeagueBadge(seriesName: string, category: MatchCategoryExt): string {
  const upper = seriesName.toUpperCase();
  if (upper.includes("WOMEN'S PREMIER LEAGUE") || upper.includes('WOMENS PREMIER LEAGUE') || /\bWPL\b/.test(upper)) {
    return 'WPL';
  }
  if (upper.includes('INDIAN PREMIER LEAGUE') || /\bIPL\b/.test(upper)) return 'IPL';
  if (upper.includes('WBBL')) return 'WBBL';
  if (upper.includes('BIG BASH') || /\bBBL\b/.test(upper)) return 'BBL';
  if (upper.includes('SA20')) return 'SA20';
  if (upper.includes('ILT20')) return 'ILT20';
  if (upper.includes('SUPER SMASH')) return 'SSM';
  if (upper.includes('THE HUNDRED')) return '100';
  if (upper.includes('T20 BLAST')) return 'BLAST';
  if (upper.includes('VIJAY HAZARE')) return 'VHT';
  if (upper.includes('RANJI')) return 'RANJI';
  if (upper.includes('WORLD CUP')) return 'WC';
  if (upper.includes('CHAMPIONS TROPHY')) return 'CT';
  if (upper.includes('PSL')) return 'PSL';
  if (category === 'WOMEN') return 'WOMEN';
  if (category === 'INTERNATIONAL') return 'INTL';
  return category === 'LEAGUE' ? 'LEAGUE' : 'DOM';
}

export function isTournamentWithPointsTable(seriesName: string, category: MatchCategoryExt): boolean {
  const lower = seriesName.toLowerCase();
  if (
    lower.includes('world cup') ||
    lower.includes('champions trophy') ||
    lower.includes('tri-series') ||
    lower.includes('tri series') ||
    lower.includes('qualifier') ||
    lower.includes('premier league') ||
    lower.includes('big bash') ||
    lower.includes('sa20') ||
    lower.includes('ilt20') ||
    lower.includes('super smash') ||
    lower.includes('t20 blast') ||
    lower.includes('the hundred') ||
    lower.includes('vijay hazare') ||
    lower.includes('ranji') ||
    lower.includes('plunket shield') ||
    lower.includes('league two') ||
    lower.includes('asia cup') ||
    /\b(ipl|wpl|bbl|wbbl|psl|cpl|bpl|lpl|mlc)\b/i.test(lower)
  ) {
    return true;
  }
  if (lower.includes('tour of ') || lower.includes('ashes')) {
    return false;
  }
  return category === 'LEAGUE' || category === 'DOMESTIC';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let lastSeriesApiAt = 0;

async function fetchCricbuzzJson<T>(apiPath: string): Promise<T> {
  if (!env.cricbuzzRapidApiKey) {
    throw new Error('CRICBUZZ_RAPIDAPI_KEY is not configured');
  }
  const gap = Date.now() - lastSeriesApiAt;
  if (gap < 700) await sleep(700 - gap);

  const runOnce = () =>
    new Promise<{ statusCode: number; body: string }>((resolve, reject) => {
      lastSeriesApiAt = Date.now();
      const req = https.get(
        `https://${env.cricbuzzRapidApiHost}${apiPath}`,
        {
          family: 4,
          headers: {
            'User-Agent': 'KrikbuzzLive/1.0',
            'x-rapidapi-key': env.cricbuzzRapidApiKey,
            'x-rapidapi-host': env.cricbuzzRapidApiHost,
          },
          timeout: 12000,
        },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (c) => (body += c));
          res.on('end', () => resolve({ statusCode: res.statusCode ?? 500, body }));
        }
      );
      req.on('timeout', () => req.destroy(new Error(`Timeout fetching ${apiPath}`)));
      req.on('error', reject);
    });

  let res = await runOnce();
  if (res.statusCode === 429) {
    await sleep(1400);
    res = await runOnce();
  }
  if (res.statusCode >= 400) {
    throw new Error(`HTTP ${res.statusCode} from Cricbuzz ${apiPath}`);
  }
  return JSON.parse(res.body) as T;
}

export interface SeriesDirectoryItem {
  id: number;
  name: string;
  monthLabel: string;
  category: MatchCategoryExt;
  leagueBadge: string;
  hasPointsTable: boolean;
  startDt: number | null;
  endDt: number | null;
}

export interface SeriesMatchEntry {
  id: string;
  matchId: number;
  seriesId: number;
  seriesName: string;
  matchDesc: string;
  format: string;
  status: 'LIVE' | 'INNINGS_BREAK' | 'UPCOMING' | 'COMPLETED';
  stateLabel: string;
  statusText: string;
  venue: string;
  startDate: string;
  teamAName: string;
  teamAShort: string;
  teamBName: string;
  teamBShort: string;
  teamAScore: string | null;
  teamBScore: string | null;
}

export interface SeriesDetailResponse {
  seriesId: number;
  seriesName: string;
  category: MatchCategoryExt;
  leagueBadge: string;
  hasPointsTable: boolean;
  counts: {
    all: number;
    live: number;
    upcoming: number;
    completed: number;
  };
  live: SeriesMatchEntry[];
  upcoming: SeriesMatchEntry[];
  completed: SeriesMatchEntry[];
  all: SeriesMatchEntry[];
}

export interface PointsTableRow {
  teamName: string;
  teamFullName: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: string;
  form: string[];
}

export interface PointsTableResponse {
  seriesId: number;
  seriesName: string;
  hasPointsTable: boolean;
  reason?: string;
  groups: Array<{
    groupName: string;
    rows: PointsTableRow[];
  }>;
}

let directoryCache: { expiresAt: number; data: SeriesDirectoryItem[] } | null = null;
const detailCache = new Map<number, { expiresAt: number; data: SeriesDetailResponse }>();
const pointsCache = new Map<number, { expiresAt: number; data: PointsTableResponse }>();

function formatInningsScoreText(
  inngs1?: { runs?: number; wickets?: number; overs?: number },
  inngs2?: { runs?: number; wickets?: number; overs?: number }
): string | null {
  const parts: string[] = [];
  if (inngs1 && inngs1.runs !== undefined) {
    const ov = inngs1.overs !== undefined ? ` (${String(inngs1.overs).replace(/\.6$/, '.0')})` : '';
    parts.push(`${inngs1.runs}/${inngs1.wickets ?? 0}${ov}`);
  }
  if (inngs2 && inngs2.runs !== undefined) {
    const ov = inngs2.overs !== undefined ? ` (${String(inngs2.overs).replace(/\.6$/, '.0')})` : '';
    parts.push(`${inngs2.runs}/${inngs2.wickets ?? 0}${ov}`);
  }
  return parts.length > 0 ? parts.join(' & ') : null;
}

function normalizeState(stateRaw: string | undefined): 'LIVE' | 'INNINGS_BREAK' | 'UPCOMING' | 'COMPLETED' {
  const s = (stateRaw ?? '').toLowerCase();
  if (s.includes('complete') || s.includes('abandon') || s.includes('no result') || s.includes('drawn') || s.includes('tied')) {
    return 'COMPLETED';
  }
  if (s.includes('innings break')) return 'INNINGS_BREAK';
  if (s.includes('in progress') || s.includes('stumps') || s.includes('lunch') || s.includes('tea') || s.includes('drinks') || s.includes('rain') || s.includes('toss')) {
    return 'LIVE';
  }
  return 'UPCOMING';
}

interface SeriesListApiResponse {
  seriesMapProto?: Array<{
    date?: string;
    series?: Array<{ id: number; name: string; startDt?: string; endDt?: string }>;
  }>;
}

export async function getSeriesDirectory(): Promise<SeriesDirectoryItem[]> {
  if (directoryCache && directoryCache.expiresAt > Date.now()) {
    return directoryCache.data;
  }

  const out: SeriesDirectoryItem[] = [];
  const seen = new Set<number>();

  const loadKind = async (pathStr: string, defaultCat: MatchCategoryExt) => {
    try {
      const json = await fetchCricbuzzJson<SeriesListApiResponse>(pathStr);
      for (const grp of json.seriesMapProto ?? []) {
        for (const s of grp.series ?? []) {
          if (!s.id || seen.has(s.id) || isExcludedNonCricketMatch(s.name)) continue;
          seen.add(s.id);
          const cat: MatchCategoryExt =
            defaultCat === 'WOMEN' || /women|\bwpl\b|\bwbbl\b/i.test(s.name) ? 'WOMEN' : defaultCat;
          out.push({
            id: s.id,
            name: s.name,
            monthLabel: grp.date ?? '',
            category: cat,
            leagueBadge: inferLeagueBadge(s.name, cat),
            hasPointsTable: isTournamentWithPointsTable(s.name, cat),
            startDt: s.startDt ? Number(s.startDt) : null,
            endDt: s.endDt ? Number(s.endDt) : null,
          });
        }
      }
    } catch (err) {
      logger.warn('Failed fetching Cricbuzz series directory', { pathStr, error: String(err) });
    }
  };

  if (env.cricbuzzRapidApiKey) {
    await loadKind('/series/v1/international', 'INTERNATIONAL');
    await loadKind('/series/v1/league', 'LEAGUE');
    await loadKind('/series/v1/women', 'WOMEN');
  }

  // Fallback / augment from DB matches when API is temporarily unavailable
  if (out.length === 0) {
    const prisma = getPrisma();
    const dbMatches = await prisma.match.findMany({
      where: { seriesId: { not: null } },
      select: { seriesId: true, series: true, category: true, scheduledAt: true },
    });
    for (const m of dbMatches) {
      if (!m.seriesId || seen.has(m.seriesId) || isExcludedNonCricketMatch(m.series)) continue;
      seen.add(m.seriesId);
      const cat = (m.category as MatchCategoryExt) || 'INTERNATIONAL';
      out.push({
        id: m.seriesId,
        name: m.series,
        monthLabel: m.scheduledAt.toLocaleString('en-US', { month: 'long', year: 'numeric' }).toUpperCase(),
        category: cat,
        leagueBadge: inferLeagueBadge(m.series, cat),
        hasPointsTable: isTournamentWithPointsTable(m.series, cat),
        startDt: m.scheduledAt.getTime(),
        endDt: null,
      });
    }
  }

  directoryCache = { expiresAt: Date.now() + 5 * 60 * 1000, data: out };
  return out;
}

interface SeriesDetailApiResponse {
  matchDetails?: Array<{
    matchDetailsMap?: {
      key?: string;
      match?: Array<{
        matchInfo?: {
          matchId: number;
          seriesId?: number;
          seriesName?: string;
          matchDesc?: string;
          matchFormat?: string;
          startDate?: string;
          state?: string;
          status?: string;
          team1?: { teamName?: string; teamSName?: string };
          team2?: { teamName?: string; teamSName?: string };
          venueInfo?: { ground?: string; city?: string };
        };
        matchScore?: {
          team1Score?: {
            inngs1?: { runs?: number; wickets?: number; overs?: number };
            inngs2?: { runs?: number; wickets?: number; overs?: number };
          };
          team2Score?: {
            inngs1?: { runs?: number; wickets?: number; overs?: number };
            inngs2?: { runs?: number; wickets?: number; overs?: number };
          };
        };
      }>;
    };
  }>;
}

export async function getSeriesDetail(seriesId: number): Promise<SeriesDetailResponse> {
  const cached = detailCache.get(seriesId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let seriesName = `Series #${seriesId}`;
  const allMatches: SeriesMatchEntry[] = [];

  try {
    const json = await fetchCricbuzzJson<SeriesDetailApiResponse>(`/series/v1/${seriesId}`);
    for (const block of json.matchDetails ?? []) {
      for (const m of block.matchDetailsMap?.match ?? []) {
        const info = m.matchInfo;
        if (!info?.matchId) continue;
        if (info.seriesName) seriesName = info.seriesName;
        if (isExcludedNonCricketMatch(info.seriesName, info.matchDesc, info.team1?.teamName, info.team2?.teamName)) {
          continue;
        }
        const status = normalizeState(info.state);
        allMatches.push({
          id: `live-cricbuzz-${info.matchId}`,
          matchId: info.matchId,
          seriesId: info.seriesId ?? seriesId,
          seriesName: info.seriesName ?? seriesName,
          matchDesc: info.matchDesc ?? '',
          format: (info.matchFormat ?? 'T20').toUpperCase(),
          status,
          stateLabel: info.state ?? status,
          statusText: info.status ?? '',
          venue: [info.venueInfo?.ground, info.venueInfo?.city].filter(Boolean).join(', ') || 'TBD Venue',
          startDate: info.startDate ? new Date(Number(info.startDate)).toISOString() : new Date().toISOString(),
          teamAName: info.team1?.teamName ?? 'Team A',
          teamAShort: info.team1?.teamSName ?? 'TMA',
          teamBName: info.team2?.teamName ?? 'Team B',
          teamBShort: info.team2?.teamSName ?? 'TMB',
          teamAScore: formatInningsScoreText(m.matchScore?.team1Score?.inngs1, m.matchScore?.team1Score?.inngs2),
          teamBScore: formatInningsScoreText(m.matchScore?.team2Score?.inngs1, m.matchScore?.team2Score?.inngs2),
        });
      }
    }
  } catch (err) {
    logger.warn('Cricbuzz /series/v1/:id failed, falling back to DB matches', { seriesId, error: String(err) });
    const prisma = getPrisma();
    const dbRows = await prisma.match.findMany({
      where: { seriesId },
      include: { innings: { orderBy: { inningsNumber: 'asc' } } },
      orderBy: { scheduledAt: 'asc' },
    });
    for (const m of dbRows) {
      seriesName = m.series;
      const aInn = m.innings.filter((i) => i.battingTeam.toLowerCase() === m.teamAName.toLowerCase());
      const bInn = m.innings.filter((i) => i.battingTeam.toLowerCase() === m.teamBName.toLowerCase());
      allMatches.push({
        id: m.id,
        matchId: Number.parseInt(m.id.replace('live-cricbuzz-', ''), 10) || 0,
        seriesId,
        seriesName: m.series,
        matchDesc: m.format,
        format: m.format,
        status: m.status,
        stateLabel: m.status,
        statusText: m.resultSummary ?? '',
        venue: m.venue,
        startDate: m.scheduledAt.toISOString(),
        teamAName: m.teamAName,
        teamAShort: m.teamAShort,
        teamBName: m.teamBName,
        teamBShort: m.teamBShort,
        teamAScore: aInn.length ? aInn.map((i) => `${i.runs}/${i.wickets}`).join(' & ') : null,
        teamBScore: bInn.length ? bInn.map((i) => `${i.runs}/${i.wickets}`).join(' & ') : null,
      });
    }
  }

  const category: MatchCategoryExt = /women|\bwpl\b|\bwbbl\b/i.test(seriesName)
    ? 'WOMEN'
    : /premier league|big bash|sa20|ilt20|super smash|t20 blast|the hundred/i.test(seriesName)
      ? 'LEAGUE'
      : /vijay hazare|ranji|plunket|provincial/i.test(seriesName)
        ? 'DOMESTIC'
        : 'INTERNATIONAL';

  const live = allMatches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  const upcoming = allMatches.filter((m) => m.status === 'UPCOMING');
  const completed = allMatches
    .filter((m) => m.status === 'COMPLETED')
    .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());

  const result: SeriesDetailResponse = {
    seriesId,
    seriesName,
    category,
    leagueBadge: inferLeagueBadge(seriesName, category),
    hasPointsTable: isTournamentWithPointsTable(seriesName, category),
    counts: {
      all: allMatches.length,
      live: live.length,
      upcoming: upcoming.length,
      completed: completed.length,
    },
    live,
    upcoming,
    completed,
    all: [...live, ...upcoming, ...completed],
  };

  detailCache.set(seriesId, { expiresAt: Date.now() + 60 * 1000, data: result });
  return result;
}

interface PointsTableApiResponse {
  pointsTable?: Array<{
    groupName?: string;
    pointsTableInfo?: Array<{
      teamName?: string;
      teamFullName?: string;
      matchesPlayed?: number;
      matchesWon?: number;
      matchesLost?: number;
      matchesTied?: number;
      noRes?: number;
      points?: number;
      nrr?: string;
      form?: string[];
    }>;
  }>;
}

export async function getSeriesPointsTable(seriesId: number): Promise<PointsTableResponse> {
  const cached = pointsCache.get(seriesId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const detail = await getSeriesDetail(seriesId);
  if (!detail.hasPointsTable) {
    const res: PointsTableResponse = {
      seriesId,
      seriesName: detail.seriesName,
      hasPointsTable: false,
      reason: 'Bilateral international series do not have a points table. Points tables are available for leagues, World Cups, and multi-team tournaments.',
      groups: [],
    };
    pointsCache.set(seriesId, { expiresAt: Date.now() + 10 * 60 * 1000, data: res });
    return res;
  }

  try {
    const json = await fetchCricbuzzJson<PointsTableApiResponse>(`/stats/v1/series/${seriesId}/points-table`);
    const groups = (json.pointsTable ?? []).map((g) => ({
      groupName: g.groupName ?? 'Standings',
      rows: (g.pointsTableInfo ?? []).map((r) => ({
        teamName: r.teamName ?? '',
        teamFullName: r.teamFullName ?? r.teamName ?? '',
        played: r.matchesPlayed ?? 0,
        won: r.matchesWon ?? 0,
        lost: r.matchesLost ?? 0,
        tied: r.matchesTied ?? 0,
        noResult: r.noRes ?? 0,
        points: r.points ?? 0,
        nrr: r.nrr ?? '0.000',
        form: r.form ?? [],
      })),
    }));

    const res: PointsTableResponse = {
      seriesId,
      seriesName: detail.seriesName,
      hasPointsTable: groups.some((g) => g.rows.length > 0),
      reason: groups.some((g) => g.rows.length > 0)
        ? undefined
        : 'Points table has not been published yet for this tournament (check back once matches begin).',
      groups,
    };
    pointsCache.set(seriesId, { expiresAt: Date.now() + 2 * 60 * 1000, data: res });
    return res;
  } catch {
    return {
      seriesId,
      seriesName: detail.seriesName,
      hasPointsTable: false,
      reason: 'Official Cricbuzz points table is not yet available for this tournament.',
      groups: [],
    };
  }
}

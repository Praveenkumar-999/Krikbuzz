import fs from 'node:fs/promises';
import path from 'node:path';
import https from 'node:https';
import { Router } from 'express';
import { env } from '../../config/env.js';
import { getPrisma } from '../../database/prisma.js';
import { formatOvers, type ExternalInningsScorecard } from '../matches/cricketEngine.js';

export const playersRouter = Router();

interface CachedPlayerCareer {
  id: number;
  name: string;
  country?: string;
  role?: string;
  battingStyle?: string;
  bowlingStyle?: string;
  born?: string;
  teams?: string;
  image?: string;
  bio?: string;
  batting?: {
    headers: string[];
    values: Array<{ values: string[] }>;
  };
  bowling?: {
    headers: string[];
    values: Array<{ values: string[] }>;
  };
  fetchedAt: string;
}

const CACHE_FILE = path.join(env.pgliteDataDir, 'player-career-cache.json');
let careerCacheLoaded = false;
const careerCache = new Map<string, CachedPlayerCareer>();
let quotaCooldownUntil = 0;

async function ensureCareerCacheLoaded() {
  if (careerCacheLoaded) return;
  careerCacheLoaded = true;
  try {
    const raw = await fs.readFile(CACHE_FILE, 'utf8');
    const obj = JSON.parse(raw) as Record<string, CachedPlayerCareer>;
    for (const [k, v] of Object.entries(obj)) {
      careerCache.set(k.toLowerCase(), v);
    }
  } catch {
    // No cache yet
  }
}

async function persistCareerCache() {
  try {
    await fs.mkdir(env.pgliteDataDir, { recursive: true });
    const obj = Object.fromEntries(careerCache.entries());
    await fs.writeFile(CACHE_FILE, JSON.stringify(obj), 'utf8');
  } catch {
    // Non-fatal
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function cricbuzzGet(apiPath: string): Promise<{ statusCode: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      `https://${env.cricbuzzRapidApiHost}${apiPath}`,
      {
        family: 4,
        headers: {
          'User-Agent': 'KrikbuzzLive/1.0',
          'x-rapidapi-key': env.cricbuzzRapidApiKey,
          'x-rapidapi-host': env.cricbuzzRapidApiHost,
        },
        timeout: 10000,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ statusCode: res.statusCode ?? 500, body }));
      }
    );
    req.on('timeout', () => req.destroy(new Error('Timeout')));
    req.on('error', reject);
  });
}

async function fetchLivePlayerCareer(name: string): Promise<{
  career: CachedPlayerCareer | null;
  status: 'ok' | 'cached' | 'quota_exceeded' | 'unavailable';
}> {
  await ensureCareerCacheLoaded();
  const key = name.trim().toLowerCase();
  const existing = careerCache.get(key);
  if (existing) {
    return { career: existing, status: 'cached' };
  }
  if (!env.cricbuzzRapidApiKey) {
    return { career: null, status: 'unavailable' };
  }
  if (Date.now() < quotaCooldownUntil) {
    return { career: null, status: 'quota_exceeded' };
  }

  try {
    const searchRes = await cricbuzzGet(`/stats/v1/player/search?plrN=${encodeURIComponent(name)}`);
    if (searchRes.statusCode === 429) {
      quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
      return { career: null, status: 'quota_exceeded' };
    }
    if (searchRes.statusCode >= 400) return { career: null, status: 'unavailable' };

    const searchJson = JSON.parse(searchRes.body) as {
      player?: Array<{ id: string | number; name: string; teamName?: string }>;
    };
    const match =
      searchJson.player?.find((p) => p.name.toLowerCase() === key) ?? searchJson.player?.[0];
    if (!match?.id) return { career: null, status: 'unavailable' };

    const pid = Number(match.id);
    await sleep(750);
    const infoRes = await cricbuzzGet(`/stats/v1/player/${pid}`);
    if (infoRes.statusCode === 429) {
      quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
      return { career: null, status: 'quota_exceeded' };
    }
    const info = infoRes.statusCode === 200 ? (JSON.parse(infoRes.body) as Record<string, string>) : {};

    await sleep(750);
    const batRes = await cricbuzzGet(`/stats/v1/player/${pid}/batting`);
    const batting =
      batRes.statusCode === 200
        ? (JSON.parse(batRes.body) as { headers: string[]; values: Array<{ values: string[] }> })
        : undefined;

    await sleep(750);
    const bowlRes = await cricbuzzGet(`/stats/v1/player/${pid}/bowling`);
    const bowling =
      bowlRes.statusCode === 200
        ? (JSON.parse(bowlRes.body) as { headers: string[]; values: Array<{ values: string[] }> })
        : undefined;

    const cached: CachedPlayerCareer = {
      id: pid,
      name: info.name ?? match.name,
      country: info.intlTeam ?? match.teamName,
      role: info.role,
      battingStyle: info.bat,
      bowlingStyle: info.bowl,
      born: info.DoB ? [info.DoB, info.birthPlace].filter(Boolean).join(' • ') : undefined,
      teams: info.teams,
      image: info.image,
      bio: info.bio,
      batting,
      bowling,
      fetchedAt: new Date().toISOString(),
    };

    careerCache.set(key, cached);
    await persistCareerCache();
    return { career: cached, status: 'ok' };
  } catch {
    return { career: null, status: 'unavailable' };
  }
}

interface LeagueAccum {
  key: string;
  matches: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highestScore: number;
  wickets: number;
  runsConceded: number;
  legalBalls: number;
}

playersRouter.get('/profile', async (req, res, next) => {
  try {
    const rawName = String(req.query.name ?? '').trim();
    if (!rawName) {
      res.status(400).json({ error: 'Player name query param is required' });
      return;
    }

    const q = rawName.toLowerCase();
    const prisma = getPrisma();

    const matches = await prisma.match.findMany({
      orderBy: [{ completedAt: 'desc' }, { scheduledAt: 'desc' }],
      select: {
        id: true,
        title: true,
        series: true,
        seriesId: true,
        format: true,
        category: true,
        leagueBadge: true,
        venue: true,
        status: true,
        resultSummary: true,
        winner: true,
        scheduledAt: true,
        externalScorecard: true,
      },
    });

    const recentMatches: Array<{
      matchId: string;
      title: string;
      series: string;
      seriesId: number | null;
      format: string;
      leagueBadge: string;
      venue: string;
      status: string;
      resultSummary: string | null;
      scheduledAt: string;
      batting: {
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        strikeRate: number;
        outDesc: string;
      } | null;
      bowling: {
        overs: string;
        runsConceded: number;
        wickets: number;
        economy: number;
        maidens: number;
      } | null;
    }> = [];

    const byLeagueMap = new Map<string, LeagueAccum>();
    const byFormatMap = new Map<string, LeagueAccum>();
    let totalRuns = 0;
    let totalBalls = 0;
    let totalFours = 0;
    let totalSixes = 0;
    let highestScore = 0;
    let totalWickets = 0;
    let totalRunsConceded = 0;
    let totalLegalBalls = 0;

    const addAccum = (
      map: Map<string, LeagueAccum>,
      key: string,
      bat: { runs: number; balls: number; fours: number; sixes: number } | null,
      bowl: { wickets: number; runsConceded: number; legalBalls: number } | null
    ) => {
      let row = map.get(key);
      if (!row) {
        row = {
          key,
          matches: 0,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          highestScore: 0,
          wickets: 0,
          runsConceded: 0,
          legalBalls: 0,
        };
        map.set(key, row);
      }
      row.matches += 1;
      if (bat) {
        row.runs += bat.runs;
        row.balls += bat.balls;
        row.fours += bat.fours;
        row.sixes += bat.sixes;
        row.highestScore = Math.max(row.highestScore, bat.runs);
      }
      if (bowl) {
        row.wickets += bowl.wickets;
        row.runsConceded += bowl.runsConceded;
        row.legalBalls += bowl.legalBalls;
      }
    };

    for (const m of matches) {
      const scorecards = Array.isArray(m.externalScorecard)
        ? (m.externalScorecard as unknown as ExternalInningsScorecard[])
        : [];
      if (scorecards.length === 0) continue;

      let batHit: {
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        strikeRate: number;
        outDesc: string;
      } | null = null;
      let bowlHit: {
        overs: string;
        runsConceded: number;
        wickets: number;
        economy: number;
        maidens: number;
        legalBalls: number;
      } | null = null;

      for (const sc of scorecards) {
        const b = (sc.batters ?? []).find((x) => {
          const xn = x.name.toLowerCase();
          return xn === q || xn.includes(q) || q.includes(xn);
        });
        if (b && !batHit) {
          batHit = {
            runs: b.runs ?? 0,
            balls: b.balls ?? 0,
            fours: b.fours ?? 0,
            sixes: b.sixes ?? 0,
            strikeRate: b.strikeRate ?? 0,
            outDesc: b.outDesc ?? (b.isOut ? b.dismissalType ?? 'out' : 'not out'),
          };
        }

        const bw = (sc.bowlers ?? []).find((x) => {
          const xn = x.name.toLowerCase();
          return xn === q || xn.includes(q) || q.includes(xn);
        });
        if (bw && !bowlHit) {
          bowlHit = {
            overs: bw.overs ?? '0',
            runsConceded: bw.runsConceded ?? 0,
            wickets: bw.wickets ?? 0,
            economy: bw.economy ?? 0,
            maidens: bw.maidens ?? 0,
            legalBalls: bw.legalBalls ?? 0,
          };
        }
      }

      if (!batHit && !bowlHit) continue;

      recentMatches.push({
        matchId: m.id,
        title: m.title,
        series: m.series,
        seriesId: m.seriesId,
        format: m.format,
        leagueBadge: m.leagueBadge,
        venue: m.venue,
        status: m.status,
        resultSummary: m.resultSummary,
        scheduledAt: m.scheduledAt.toISOString(),
        batting: batHit,
        bowling: bowlHit
          ? {
              overs: bowlHit.overs,
              runsConceded: bowlHit.runsConceded,
              wickets: bowlHit.wickets,
              economy: bowlHit.economy,
              maidens: bowlHit.maidens,
            }
          : null,
      });

      if (batHit) {
        totalRuns += batHit.runs;
        totalBalls += batHit.balls;
        totalFours += batHit.fours;
        totalSixes += batHit.sixes;
        highestScore = Math.max(highestScore, batHit.runs);
      }
      if (bowlHit) {
        totalWickets += bowlHit.wickets;
        totalRunsConceded += bowlHit.runsConceded;
        totalLegalBalls += bowlHit.legalBalls;
      }

      addAccum(byLeagueMap, m.leagueBadge, batHit, bowlHit);
      addAccum(byFormatMap, m.format.toUpperCase(), batHit, bowlHit);
    }

    const formatRows = (map: Map<string, LeagueAccum>) =>
      Array.from(map.values()).map((l) => ({
        leagueBadge: l.key,
        format: l.key,
        matches: l.matches,
        runs: l.runs,
        balls: l.balls,
        fours: l.fours,
        sixes: l.sixes,
        highestScore: l.highestScore,
        wickets: l.wickets,
        runsConceded: l.runsConceded,
        strikeRate: l.balls > 0 ? Number(((l.runs / l.balls) * 100).toFixed(1)) : 0,
        overs: formatOvers(l.legalBalls),
        economy: l.legalBalls > 0 ? Number(((l.runsConceded / l.legalBalls) * 6).toFixed(2)) : 0,
      }));

    const liveLookup = await fetchLivePlayerCareer(rawName);

    res.json({
      name: rawName,
      liveCareer: liveLookup.career,
      liveCareerStatus: liveLookup.status,
      totals: {
        matches: recentMatches.length,
        runs: totalRuns,
        balls: totalBalls,
        fours: totalFours,
        sixes: totalSixes,
        strikeRate: totalBalls > 0 ? Number(((totalRuns / totalBalls) * 100).toFixed(1)) : 0,
        highestScore,
        wickets: totalWickets,
        runsConceded: totalRunsConceded,
        overs: formatOvers(totalLegalBalls),
        economy: totalLegalBalls > 0 ? Number(((totalRunsConceded / totalLegalBalls) * 6).toFixed(2)) : 0,
      },
      byLeague: formatRows(byLeagueMap),
      byFormat: formatRows(byFormatMap),
      recentMatches,
    });
  } catch (err) {
    next(err);
  }
});

// Real Records Endpoint computed strictly from persisted DB scorecards
playersRouter.get('/records', async (req, res, next) => {
  try {
    const formatFilter = String(req.query.format ?? 'ALL').toUpperCase();
    const categoryFilter = String(req.query.category ?? 'ALL').toUpperCase();
    const prisma = getPrisma();

    const matches = await prisma.match.findMany({
      where: {
        ...(formatFilter !== 'ALL' ? { format: formatFilter } : {}),
        ...(categoryFilter !== 'ALL' ? { category: categoryFilter } : {}),
      },
      orderBy: { scheduledAt: 'desc' },
      select: {
        id: true,
        title: true,
        series: true,
        seriesId: true,
        format: true,
        category: true,
        leagueBadge: true,
        resultSummary: true,
        scheduledAt: true,
        externalScorecard: true,
      },
    });

    interface InningsBatRecord {
      player: string;
      team: string;
      runs: number;
      balls: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      matchId: string;
      matchTitle: string;
      format: string;
      leagueBadge: string;
      series: string;
      date: string;
    }

    interface InningsBowlRecord {
      player: string;
      team: string;
      wickets: number;
      runsConceded: number;
      overs: string;
      economy: number;
      matchId: string;
      matchTitle: string;
      format: string;
      leagueBadge: string;
      series: string;
      date: string;
    }

    interface TeamTotalRecord {
      team: string;
      runs: number;
      wickets: number;
      overs: string;
      matchId: string;
      matchTitle: string;
      format: string;
      leagueBadge: string;
      series: string;
      date: string;
    }

    const batInnings: InningsBatRecord[] = [];
    const bowlInnings: InningsBowlRecord[] = [];
    const teamTotals: TeamTotalRecord[] = [];
    const playerAgg = new Map<
      string,
      {
        player: string;
        matches: number;
        runs: number;
        balls: number;
        fours: number;
        sixes: number;
        wickets: number;
        runsConceded: number;
        legalBalls: number;
        highest: number;
      }
    >();

    for (const m of matches) {
      const scorecards = Array.isArray(m.externalScorecard)
        ? (m.externalScorecard as unknown as ExternalInningsScorecard[])
        : [];
      for (const sc of scorecards) {
        teamTotals.push({
          team: sc.battingTeam,
          runs: sc.runs ?? 0,
          wickets: sc.wickets ?? 0,
          overs: formatOvers(sc.legalBalls ?? 0),
          matchId: m.id,
          matchTitle: m.title,
          format: m.format,
          leagueBadge: m.leagueBadge,
          series: m.series,
          date: m.scheduledAt.toISOString(),
        });

        for (const b of sc.batters ?? []) {
          if ((b.balls ?? 0) === 0 && (b.runs ?? 0) === 0) continue;
          batInnings.push({
            player: b.name,
            team: sc.battingTeam,
            runs: b.runs ?? 0,
            balls: b.balls ?? 0,
            fours: b.fours ?? 0,
            sixes: b.sixes ?? 0,
            strikeRate: b.strikeRate ?? 0,
            matchId: m.id,
            matchTitle: m.title,
            format: m.format,
            leagueBadge: m.leagueBadge,
            series: m.series,
            date: m.scheduledAt.toISOString(),
          });

          const key = b.name.toLowerCase();
          const cur = playerAgg.get(key) ?? {
            player: b.name,
            matches: 0,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            wickets: 0,
            runsConceded: 0,
            legalBalls: 0,
            highest: 0,
          };
          cur.matches += 1;
          cur.runs += b.runs ?? 0;
          cur.balls += b.balls ?? 0;
          cur.fours += b.fours ?? 0;
          cur.sixes += b.sixes ?? 0;
          cur.highest = Math.max(cur.highest, b.runs ?? 0);
          playerAgg.set(key, cur);
        }

        for (const bw of sc.bowlers ?? []) {
          bowlInnings.push({
            player: bw.name,
            team: sc.battingTeam,
            wickets: bw.wickets ?? 0,
            runsConceded: bw.runsConceded ?? 0,
            overs: bw.overs ?? '0',
            economy: bw.economy ?? 0,
            matchId: m.id,
            matchTitle: m.title,
            format: m.format,
            leagueBadge: m.leagueBadge,
            series: m.series,
            date: m.scheduledAt.toISOString(),
          });

          const key = bw.name.toLowerCase();
          const cur = playerAgg.get(key) ?? {
            player: bw.name,
            matches: 0,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            wickets: 0,
            runsConceded: 0,
            legalBalls: 0,
            highest: 0,
          };
          cur.wickets += bw.wickets ?? 0;
          cur.runsConceded += bw.runsConceded ?? 0;
          cur.legalBalls += bw.legalBalls ?? 0;
          playerAgg.set(key, cur);
        }
      }
    }

    const aggList = Array.from(playerAgg.values());

    res.json({
      formatFilter,
      categoryFilter,
      matchesAnalyzed: matches.filter((m) => Array.isArray(m.externalScorecard)).length,
      highestScores: [...batInnings].sort((a, b) => b.runs - a.runs || b.strikeRate - a.strikeRate).slice(0, 10),
      mostRuns: [...aggList].sort((a, b) => b.runs - a.runs).slice(0, 10),
      mostSixesInnings: [...batInnings].filter((x) => x.sixes > 0).sort((a, b) => b.sixes - a.sixes || b.runs - a.runs).slice(0, 10),
      bestStrikeRatesInnings: [...batInnings]
        .filter((x) => x.balls >= 12)
        .sort((a, b) => b.strikeRate - a.strikeRate || b.runs - a.runs)
        .slice(0, 10),
      bestBowlingFigures: [...bowlInnings]
        .filter((x) => x.wickets > 0)
        .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
        .slice(0, 10),
      mostWickets: [...aggList]
        .filter((x) => x.wickets > 0)
        .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
        .slice(0, 10),
      highestTeamTotals: [...teamTotals].sort((a, b) => b.runs - a.runs).slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
});

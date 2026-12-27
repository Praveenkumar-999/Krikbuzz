// Shared live cricket data aggregator for Vercel Serverless Functions.
// Merges CricketData.org (primary with overs & scorecards), ESPNcricinfo Live RSS (unlimited backup),
// and Cricbuzz RapidAPI (with cooldown when rate-limited/403/unreachable).
// Never exposes API keys to the client.

const CACHE_TTL_MS = 30_000;
const CRICKETDATA_TTL_MS = 60_000;
const SCORECARD_TTL_MS = 90_000;
const RAPIDAPI_COOLDOWN_MS = 10 * 60 * 1000;
const CRICKETDATA_COOLDOWN_MS = 15 * 60 * 1000;

let cachedState = null;
let cachedAt = 0;
let rapidApiCooldownUntil = 0;
let cricketDataCooldownUntil = 0;
let lastGoodCdMatches = [];
let lastGoodCdAt = 0;
const scorecardCache = new Map();

const TEAM_COLORS = [
  '#38BDF8', '#22C55E', '#F59E0B', '#EF4444', '#A855F7',
  '#EC4899', '#14B8A6', '#F97316', '#6366F1', '#84CC16',
];

function colorForTeam(name) {
  let h = 0;
  for (let i = 0; i < (name || '').length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return TEAM_COLORS[h % TEAM_COLORS.length];
}

function makeShort(name) {
  if (!name) return 'TBC';
  const clean = name.replace(/women|u19|under-19|xi|academy|cricket|club/gi, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words.slice(0, 3).map((w) => w[0]).join('').toUpperCase();
}

function isExcludedNonCricket(text) {
  return /\b(softball|tape ?ball|box cricket|tennis ball|gully|ecl|european cricket league|indoor)\b/i.test(text || '');
}

function normalizeTeamKey(name) {
  return (name || '')
    .toLowerCase()
    .replace(/\bwomen\b/g, 'w')
    .replace(/[^a-z0-9]/g, '');
}

function pairKey(a, b) {
  return [normalizeTeamKey(a), normalizeTeamKey(b)].sort().join('__');
}

function inferCategoryAndBadge(seriesName, matchType, title) {
  const text = `${seriesName || ''} ${matchType || ''} ${title || ''}`.toLowerCase();
  const isWomen = /\b(women|wpl|wbbl|womens|women's|wt20|wodi)\b/i.test(text);

  let leagueBadge = 'INTL';
  let category = 'INTERNATIONAL';

  if (/\bipl\b|indian premier league/i.test(text)) { leagueBadge = 'IPL'; category = 'LEAGUE'; }
  else if (/\bwpl\b|women'?s premier league/i.test(text)) { leagueBadge = 'WPL'; category = 'WOMEN'; }
  else if (/\bbbl\b|big bash/i.test(text)) { leagueBadge = 'BBL'; category = 'LEAGUE'; }
  else if (/\bwbbl\b/i.test(text)) { leagueBadge = 'WBBL'; category = 'WOMEN'; }
  else if (/\bpsl\b|pakistan super league/i.test(text)) { leagueBadge = 'PSL'; category = 'LEAGUE'; }
  else if (/\bcpl\b|caribbean premier/i.test(text)) { leagueBadge = 'CPL'; category = 'LEAGUE'; }
  else if (/\bsa20\b/i.test(text)) { leagueBadge = 'SA20'; category = 'LEAGUE'; }
  else if (/\bilt20\b/i.test(text)) { leagueBadge = 'ILT20'; category = 'LEAGUE'; }
  else if (/\bmlc\b|major league cricket/i.test(text)) { leagueBadge = 'MLC'; category = 'LEAGUE'; }
  else if (/\bhundred\b/i.test(text)) { leagueBadge = 'HUNDRED'; category = isWomen ? 'WOMEN' : 'LEAGUE'; }
  else if (isWomen) { leagueBadge = 'WOMEN'; category = 'WOMEN'; }
  else if (/\b(ranji|sheffield|county|vijay hazare|syed mushtaq|super smash|ford trophy|list a|first-class|domestic|plunket|duleep|irani)\b/i.test(text) || matchType === 'Domestic') {
    leagueBadge = 'DOM'; category = 'DOMESTIC';
  } else if (matchType === 'League') {
    leagueBadge = 'T20'; category = 'LEAGUE';
  }

  return { category, leagueBadge };
}

function hasPointsTable(seriesName, category) {
  const s = (seriesName || '').toLowerCase();
  if (category === 'LEAGUE') return true;
  return /\b(world cup|champions trophy|asia cup|tri-series|triangular|quadrangular|qualifier|league|premier|trophy|cup|shield|bash|smash|sa20|ilt20|wpl|ipl|bbl|wbbl|psl|cpl)\b/i.test(s);
}

function oversToLegalBalls(overs) {
  const ov = Number(overs);
  if (!ov || !Number.isFinite(ov) || ov <= 0) return 0;
  const whole = Math.floor(ov);
  const balls = Math.round((ov - whole) * 10);
  return whole * 6 + Math.min(balls, 5);
}

function oversToRate(runs, overs) {
  const totalBalls = oversToLegalBalls(overs);
  if (totalBalls <= 0) return 0;
  return Number(((runs / totalBalls) * 6).toFixed(2));
}

function decodeXml(s) {
  return (s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssSide(raw) {
  const s = raw.replace(/\*/g, '').trim();
  // Capture optional overs inside parentheses too, e.g. "India 191/8 (20)"
  const ovMatch = s.match(/\((\d+(?:\.\d+)?)\s*(?:ov)?\)/i);
  const overs = ovMatch ? ovMatch[1] : null;
  const clean = s.replace(/\([^)]*\)/g, '').trim();
  const m = clean.match(/^(.+?)\s+(\d+(?:\/\d+)?(?:\s*&\s*\d+(?:\/\d+)?)?)$/);
  if (m) {
    const team = m[1].trim();
    const score = m[2].trim();
    const parts = score.split('&').pop().trim().split('/');
    const runs = parseInt(parts[0], 10);
    const wickets = parts[1] !== undefined ? parseInt(parts[1], 10) : 10;
    return {
      team,
      score,
      overs,
      runs: Number.isFinite(runs) ? runs : 0,
      wickets: Number.isFinite(wickets) ? wickets : 0,
      hasScore: true,
    };
  }
  return { team: clean, score: '', overs: null, runs: 0, wickets: 0, hasScore: false };
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 3500) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    if (!res.ok) return { ok: false, status: res.status, data: null };
    const data = await res.json();
    return { ok: true, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err?.message || 'fetch failed', data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchEspnRss() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch('https://static.cricinfo.com/rss/livescores.xml', { signal: ctrl.signal });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    const matches = [];
    for (const [, block] of items) {
      const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
      const guidMatch = block.match(/<guid[^>]*>([\s\S]*?)<\/guid>/);
      const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
      const title = decodeXml(titleMatch?.[1] || '');
      if (!title || isExcludedNonCricket(title)) continue;
      const sides = title.split(/\s+v\s+/i);
      if (sides.length !== 2) continue;
      const sideA = parseRssSide(sides[0]);
      const sideB = parseRssSide(sides[1]);
      const hasLiveStar = /\*/.test(title);
      const status = hasLiveStar || (sideA.hasScore || sideB.hasScore) ? 'LIVE' : 'UPCOMING';
      const idMatch = (linkMatch?.[1] || guidMatch?.[1] || '').match(/(\d{6,})/);
      const id = idMatch ? `espn-${idMatch[1]}` : `espn-${pairKey(sideA.team, sideB.team)}`;
      const { category, leagueBadge } = inferCategoryAndBadge('Live Cricket', 'International', title);

      const inningsSummary = [];
      if (sideA.hasScore) {
        inningsSummary.push({
          inningsNumber: 1,
          battingTeam: sideA.team,
          runs: sideA.runs,
          wickets: sideA.wickets,
          overs: sideA.overs || 'Live',
          runRate: sideA.overs ? oversToRate(sideA.runs, sideA.overs) : 0,
        });
      }
      if (sideB.hasScore) {
        inningsSummary.push({
          inningsNumber: 2,
          battingTeam: sideB.team,
          runs: sideB.runs,
          wickets: sideB.wickets,
          overs: sideB.overs || 'Live',
          runRate: sideB.overs ? oversToRate(sideB.runs, sideB.overs) : 0,
        });
      }

      matches.push({
        id,
        title: `${sideA.team} vs ${sideB.team}`,
        series: 'Live Cricket Feed (ESPNcricinfo)',
        seriesId: null,
        format: 'LIVE',
        category,
        leagueBadge,
        venue: 'Live Ground',
        status,
        teamAName: sideA.team,
        teamAShort: makeShort(sideA.team),
        teamAColor: colorForTeam(sideA.team),
        teamALogo: '',
        teamBName: sideB.team,
        teamBShort: makeShort(sideB.team),
        teamBColor: colorForTeam(sideB.team),
        teamBLogo: '',
        currentInnings: inningsSummary.length || 1,
        lastSeq: 0,
        target: null,
        winner: null,
        resultSummary: hasLiveStar ? 'Live in progress' : null,
        scheduledAt: new Date().toISOString(),
        simulatorPaused: false,
        cycleNumber: 1,
        inningsSummary,
        liveScoreText: [
          sideA.hasScore ? `${makeShort(sideA.team)} ${sideA.score}${sideA.overs ? ` (${sideA.overs})` : ''}` : makeShort(sideA.team),
          sideB.hasScore ? `${makeShort(sideB.team)} ${sideB.score}${sideB.overs ? ` (${sideB.overs})` : ''}` : makeShort(sideB.team),
        ].join(' vs '),
        _source: 'espn_rss',
      });
    }
    return matches;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCricketData() {
  const apiKey = process.env.CRICKETDATA_API_KEY;
  if (!apiKey) return lastGoodCdMatches;
  if (Date.now() < cricketDataCooldownUntil) return lastGoodCdMatches;
  if (lastGoodCdMatches.length && Date.now() - lastGoodCdAt < CRICKETDATA_TTL_MS) {
    return lastGoodCdMatches;
  }
  const res = await fetchJsonWithTimeout(
    `https://api.cricapi.com/v1/currentMatches?apikey=${encodeURIComponent(apiKey)}&offset=0`,
    {},
    4500
  );
  if (res.data?.status === 'failure' || /blocked|limit/i.test(String(res.data?.reason || ''))) {
    cricketDataCooldownUntil = Date.now() + CRICKETDATA_COOLDOWN_MS;
    return lastGoodCdMatches;
  }
  if (!res.ok || !Array.isArray(res.data?.data)) return lastGoodCdMatches;
  const out = [];
  for (const m of res.data.data) {
    const title = m.name || `${m.teams?.[0] || 'TBA'} vs ${m.teams?.[1] || 'TBA'}`;
    if (isExcludedNonCricket(title)) continue;
    const teamAName = m.teamInfo?.[0]?.name || m.teams?.[0] || 'Team A';
    const teamBName = m.teamInfo?.[1]?.name || m.teams?.[1] || 'Team B';
    const teamAShort = m.teamInfo?.[0]?.shortname || makeShort(teamAName);
    const teamBShort = m.teamInfo?.[1]?.shortname || makeShort(teamBName);
    const statusText = m.status || '';
    const isCompleted = Boolean(m.matchEnded) || /\bwon by\b|\bmatch tied\b|\bno result\b|\babandoned\b|\bdrawn\b/i.test(statusText);
    const isLive = !isCompleted && Boolean(m.matchStarted);
    const status = isCompleted ? 'COMPLETED' : isLive ? 'LIVE' : 'UPCOMING';
    const { category, leagueBadge } = inferCategoryAndBadge(title, '', title);

    const inningsSummary = Array.isArray(m.score)
      ? m.score.map((sc, idx) => ({
          inningsNumber: idx + 1,
          battingTeam: (sc.inning || '').replace(/\s*Inning\s*\d*/i, '').trim() || (idx === 0 ? teamAName : teamBName),
          runs: Number(sc.r ?? 0),
          wickets: Number(sc.w ?? 0),
          overs: String(sc.o ?? '0.0'),
          runRate: oversToRate(Number(sc.r ?? 0), sc.o),
        }))
      : [];

    const liveScoreText = inningsSummary.length
      ? inningsSummary.map((i) => `${makeShort(i.battingTeam)} ${i.runs}/${i.wickets} (${i.overs} ov)`).join(' · ')
      : statusText || 'Yet to start';

    out.push({
      id: `cd-${m.id}`,
      title,
      series: title.split(',').slice(-1)[0]?.trim() || 'Live Cricket Series',
      seriesId: null,
      format: (m.matchType || 'T20').toUpperCase(),
      category,
      leagueBadge,
      venue: m.venue || 'TBD',
      status,
      teamAName,
      teamAShort,
      teamAColor: colorForTeam(teamAName),
      teamALogo: m.teamInfo?.[0]?.img || '',
      teamBName,
      teamBShort,
      teamBColor: colorForTeam(teamBName),
      teamBLogo: m.teamInfo?.[1]?.img || '',
      currentInnings: inningsSummary.length || 1,
      lastSeq: 0,
      target: inningsSummary.length >= 2 ? inningsSummary[0].runs + 1 : null,
      winner: isCompleted && /won by/i.test(statusText) ? statusText.split(/won by/i)[0].trim() : null,
      resultSummary: statusText || null,
      scheduledAt: m.dateTimeGMT ? new Date(m.dateTimeGMT).toISOString() : new Date().toISOString(),
      simulatorPaused: false,
      cycleNumber: 1,
      inningsSummary,
      liveScoreText,
      _source: 'cricketdata',
    });
  }
  if (out.length > 0) {
    lastGoodCdMatches = out;
    lastGoodCdAt = Date.now();
  }
  return out;
}

async function fetchCricbuzzEndpoint(endpoint) {
  if (Date.now() < rapidApiCooldownUntil) return null;
  const host = process.env.CRICBUZZ_RAPIDAPI_HOST || 'cricbuzz-cricket.p.rapidapi.com';
  const keys = [process.env.CRICBUZZ_RAPIDAPI_KEY, process.env.CRICBUZZ_RAPIDAPI_KEY_2].filter(Boolean);
  if (!keys.length) return null;
  for (const key of keys) {
    const res = await fetchJsonWithTimeout(
      `https://${host}${endpoint}`,
      { headers: { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': host } },
      3000
    );
    if (res.ok && res.data) return res.data;
    if (res.status === 0 || res.status === 403 || res.status === 429) {
      rapidApiCooldownUntil = Date.now() + RAPIDAPI_COOLDOWN_MS;
    }
  }
  return null;
}

function parseCricbuzzPayload(data, defaultStatus) {
  const out = [];
  if (!data || !Array.isArray(data.typeMatches)) return out;
  for (const tm of data.typeMatches) {
    const matchType = tm.matchType || 'International';
    for (const sm of tm.seriesMatches || []) {
      const wrap = sm.seriesAdWrapper;
      if (!wrap || !Array.isArray(wrap.matches)) continue;
      for (const m of wrap.matches) {
        const info = m.matchInfo;
        if (!info || !info.matchId) continue;
        const seriesName = info.seriesName || wrap.seriesName || '';
        const matchDesc = info.matchDesc || '';
        const title = `${info.team1?.teamName || 'Team A'} vs ${info.team2?.teamName || 'Team B'}${matchDesc ? `, ${matchDesc}` : ''}`;
        if (isExcludedNonCricket(`${seriesName} ${title}`)) continue;

        const state = String(info.state || '').toLowerCase();
        let status = defaultStatus;
        if (state.includes('complete') || state.includes('abandon') || state.includes('result')) status = 'COMPLETED';
        else if (state.includes('progress') || state.includes('toss') || state.includes('lunch') || state.includes('tea') || state.includes('stumps') || state.includes('rain') || state.includes('break')) {
          status = state.includes('break') ? 'INNINGS_BREAK' : 'LIVE';
        } else if (state.includes('preview') || state.includes('upcoming')) {
          status = 'UPCOMING';
        }

        const { category, leagueBadge } = inferCategoryAndBadge(seriesName, matchType, title);
        const inningsSummary = [];
        const addInng = (teamName, inng, num) => {
          if (!inng || inng.runs === undefined) return;
          inningsSummary.push({
            inningsNumber: inng.inningsId || num,
            battingTeam: teamName,
            runs: Number(inng.runs ?? 0),
            wickets: Number(inng.wickets ?? 0),
            overs: String(inng.overs ?? '0.0'),
            runRate: oversToRate(Number(inng.runs ?? 0), inng.overs),
          });
        };
        addInng(info.team1?.teamName || 'Team A', m.matchScore?.team1Score?.inngs1, 1);
        addInng(info.team2?.teamName || 'Team B', m.matchScore?.team2Score?.inngs1, 2);
        addInng(info.team1?.teamName || 'Team A', m.matchScore?.team1Score?.inngs2, 3);
        addInng(info.team2?.teamName || 'Team B', m.matchScore?.team2Score?.inngs2, 4);
        inningsSummary.sort((a, b) => a.inningsNumber - b.inningsNumber);

        const teamAShort = info.team1?.teamSName || makeShort(info.team1?.teamName);
        const teamBShort = info.team2?.teamSName || makeShort(info.team2?.teamName);
        const statusText = info.status || '';
        const liveScoreText = inningsSummary.length
          ? inningsSummary.slice(-2).map((i) => `${makeShort(i.battingTeam)} ${i.runs}/${i.wickets} (${i.overs} ov)`).join(' · ')
          : statusText || 'Upcoming';

        out.push({
          id: `cb-${info.matchId}`,
          title,
          series: seriesName || matchType,
          seriesId: info.seriesId ? Number(info.seriesId) : null,
          format: (info.matchFormat || 'T20').toUpperCase(),
          category,
          leagueBadge,
          venue: info.venueInfo ? `${info.venueInfo.ground || ''}${info.venueInfo.city ? `, ${info.venueInfo.city}` : ''}`.replace(/^,\s*/, '') : 'TBD',
          status,
          teamAName: info.team1?.teamName || 'Team A',
          teamAShort,
          teamAColor: colorForTeam(info.team1?.teamName || 'A'),
          teamALogo: '',
          teamBName: info.team2?.teamName || 'Team B',
          teamBShort,
          teamBColor: colorForTeam(info.team2?.teamName || 'B'),
          teamBLogo: '',
          currentInnings: inningsSummary.length || 1,
          lastSeq: 0,
          target: inningsSummary.length >= 2 && info.matchFormat !== 'TEST' ? inningsSummary[0].runs + 1 : null,
          winner: status === 'COMPLETED' && /won by/i.test(statusText) ? statusText.split(/won by/i)[0].trim() : null,
          resultSummary: statusText || null,
          scheduledAt: info.startDate ? new Date(Number(info.startDate)).toISOString() : new Date().toISOString(),
          simulatorPaused: false,
          cycleNumber: 1,
          inningsSummary,
          liveScoreText,
          _source: 'cricbuzz',
        });
      }
    }
  }
  return out;
}

export async function getAggregatedMatches() {
  const now = Date.now();
  if (cachedState && now - cachedAt < CACHE_TTL_MS) {
    return cachedState;
  }

  // Run fast reliable feeds in parallel; Cricbuzz auto-skips during cooldown
  const [cd, rss, cbLive, cbRecent, cbUpcoming] = await Promise.all([
    fetchCricketData(),
    fetchEspnRss(),
    fetchCricbuzzEndpoint('/matches/v1/live'),
    fetchCricbuzzEndpoint('/matches/v1/recent'),
    fetchCricbuzzEndpoint('/matches/v1/upcoming'),
  ]);

  const cbMatches = [
    ...parseCricbuzzPayload(cbLive, 'LIVE'),
    ...parseCricbuzzPayload(cbRecent, 'COMPLETED'),
    ...parseCricbuzzPayload(cbUpcoming, 'UPCOMING'),
  ];

  // Priority: Cricbuzz -> CricketData (real overs + scorecards!) -> ESPN RSS
  const byId = new Map();
  const byPair = new Map();
  const sources = [];
  if (cbMatches.length) sources.push('cricbuzz_rapidapi');
  if (cd.length) sources.push('cricketdata');
  if (rss.length) sources.push('espncricinfo_rss');

  for (const m of [...cbMatches, ...cd, ...rss]) {
    if (byId.has(m.id)) continue;
    const pk = `${pairKey(m.teamAName, m.teamBName)}_${m.status === 'COMPLETED' ? 'DONE' : 'ACT'}`;
    if (byPair.has(pk)) {
      const existing = byPair.get(pk);
      // Merge richer overs/innings if existing is missing numeric overs
      const existingHasOvers = existing.inningsSummary.some((i) => /^\d+(\.\d+)?$/.test(String(i.overs)));
      const newHasOvers = m.inningsSummary.some((i) => /^\d+(\.\d+)?$/.test(String(i.overs)));
      if ((!existing.inningsSummary.length && m.inningsSummary.length) || (!existingHasOvers && newHasOvers)) {
        existing.inningsSummary = m.inningsSummary;
        existing.liveScoreText = m.liveScoreText;
      }
      if (existing.status === 'UPCOMING' && m.status === 'LIVE') {
        existing.status = 'LIVE';
      }
      continue;
    }
    byId.set(m.id, m);
    byPair.set(pk, m);
  }

  const orderRank = { LIVE: 0, INNINGS_BREAK: 1, UPCOMING: 2, COMPLETED: 3 };
  const matches = [...byId.values()].map(({ _source, ...clean }) => clean).sort((a, b) => {
    const r = (orderRank[a.status] ?? 9) - (orderRank[b.status] ?? 9);
    if (r !== 0) return r;
    if (a.status === 'COMPLETED') {
      return new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime();
    }
    return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
  });

  cachedState = {
    matches,
    sources,
    lastSyncAt: new Date().toISOString(),
    counts: {
      total: matches.length,
      live: matches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK').length,
      upcoming: matches.filter((m) => m.status === 'UPCOMING').length,
      completed: matches.filter((m) => m.status === 'COMPLETED').length,
    },
  };
  cachedAt = now;
  return cachedState;
}

export async function fetchMatchScorecardAndComm(match) {
  const cached = scorecardCache.get(match.id);
  if (cached && Date.now() - cached.at < SCORECARD_TTL_MS) {
    return cached.data;
  }

  let scorecards = [];
  let recentDeliveries = [];
  let strikerName = '';
  let nonStrikerName = '';
  let currentBowler = '';

  // 1) CricketData.org real scorecard (skip if on quota cooldown)
  if (match.id.startsWith('cd-') && process.env.CRICKETDATA_API_KEY && Date.now() >= cricketDataCooldownUntil) {
    const rawId = match.id.slice(3);
    const res = await fetchJsonWithTimeout(
      `https://api.cricapi.com/v1/match_scorecard?apikey=${encodeURIComponent(process.env.CRICKETDATA_API_KEY)}&id=${encodeURIComponent(rawId)}`,
      {},
      5000
    );
    if (res.data?.status === 'failure' || /blocked|limit/i.test(String(res.data?.reason || ''))) {
      cricketDataCooldownUntil = Date.now() + CRICKETDATA_COOLDOWN_MS;
    }
    const cdScorecard = res.data?.data?.scorecard;
    const cdScores = res.data?.data?.score;
    if (res.ok && Array.isArray(cdScorecard) && cdScorecard.length > 0) {
      scorecards = cdScorecard.map((inn, idx) => {
        const scMeta = Array.isArray(cdScores) ? cdScores[idx] : null;
        const battingTeam = String(inn.inning || '').replace(/\s*Inning\s*\d*/i, '').trim() || (idx === 0 ? match.teamAName : match.teamBName);
        const bowlingTeam = battingTeam.toLowerCase() === match.teamAName.toLowerCase() ? match.teamBName : match.teamAName;

        const batters = (Array.isArray(inn.batting) ? inn.batting : []).map((b) => {
          const outText = b['dismissal-text'] || '';
          const isOut = Boolean(outText && !/^(not out|batting)$/i.test(outText.trim()));
          return {
            name: b.batsman?.name || 'Batter',
            runs: Number(b.r ?? 0),
            balls: Number(b.b ?? 0),
            fours: Number(b['4s'] ?? 0),
            sixes: Number(b['6s'] ?? 0),
            strikeRate: Number(b.sr ?? (Number(b.b ?? 0) > 0 ? ((Number(b.r ?? 0) / Number(b.b ?? 1)) * 100).toFixed(1) : 0)),
            isOut,
            dismissalType: b.dismissal || (isOut ? 'out' : null),
            dismissedBy: b.bowler?.name || null,
            dotBalls: 0,
            outDesc: outText || (isOut ? 'out' : 'not out'),
          };
        });

        const bowlers = (Array.isArray(inn.bowling) ? inn.bowling : []).map((bw) => {
          const ov = String(bw.o ?? '0.0');
          return {
            name: bw.bowler?.name || 'Bowler',
            legalBalls: oversToLegalBalls(ov),
            overs: ov,
            runsConceded: Number(bw.r ?? 0),
            wickets: Number(bw.w ?? 0),
            economy: Number(bw.eco ?? 0),
            wides: Number(bw.wd ?? 0),
            noBalls: Number(bw.nb ?? 0),
            dotBalls: 0,
            dotBallPct: 0,
          };
        });

        const fours = batters.reduce((s, b) => s + b.fours, 0);
        const sixes = batters.reduce((s, b) => s + b.sixes, 0);
        const totalRuns = Number(scMeta?.r ?? batters.reduce((s, b) => s + b.runs, 0) + Number(inn.extras?.r ?? 0));
        const totalWkts = Number(scMeta?.w ?? batters.filter((b) => b.isOut).length);
        const oversStr = String(scMeta?.o ?? '0.0');

        return {
          inningsNumber: idx + 1,
          battingTeam,
          bowlingTeam,
          runs: totalRuns,
          wickets: totalWkts,
          legalBalls: oversToLegalBalls(oversStr),
          overs: oversStr,
          oversFloat: Number(oversStr) || 0,
          runRate: oversToRate(totalRuns, oversStr),
          extras: {
            total: Number(inn.extras?.r ?? 0),
            wides: Number(inn.extras?.w ?? 0),
            noBalls: Number(inn.extras?.nb ?? 0),
            byes: Number(inn.extras?.b ?? 0),
            legByes: Number(inn.extras?.lb ?? 0),
          },
          fours,
          sixes,
          boundaryRuns: fours * 4 + sixes * 6,
          batters,
          bowlers,
          overSummaries: [],
          partnerships: [],
          currentPartnership: null,
          recentBalls: [],
        };
      });

      const lastInn = scorecards[scorecards.length - 1];
      const notOut = lastInn?.batters.filter((b) => !b.isOut) || [];
      strikerName = notOut[0]?.name || lastInn?.batters[0]?.name || '';
      nonStrikerName = notOut[1]?.name || '';
      currentBowler = lastInn?.bowlers[lastInn.bowlers.length - 1]?.name || '';

      // Synthesize readable commentary feed entries from real dismissal/scoring highlights
      // so the commentary panel shows factual match events (never invented ball-by-ball fake runs)
      let seq = 1;
      for (const sc of scorecards) {
        for (const b of sc.batters) {
          if (b.isOut && b.outDesc) {
            recentDeliveries.push({
              matchId: match.id,
              seq: seq++,
              cycleNumber: 1,
              innings: sc.inningsNumber,
              over: 0,
              ball: 0,
              isLegal: true,
              batsman: b.name,
              nonStriker: '',
              bowler: b.dismissedBy || sc.bowlingTeam,
              runs: 0,
              extras: 0,
              totalRuns: 0,
              extraType: null,
              wicket: true,
              dismissalType: b.dismissalType || 'wicket',
              dismissedPlayer: b.name,
              commentary: `${b.name} ${b.runs} (${b.balls}b, ${b.fours}×4, ${b.sixes}×6) — ${b.outDesc}`,
              shotRegion: null,
              speedKmh: null,
              timestamp: new Date().toISOString(),
              badge: 'W',
            });
          }
        }
      }
      recentDeliveries.reverse();
    }
  }

  // 2) Cricbuzz RapidAPI real scorecard + ball-by-ball commentary (when available)
  if (match.id.startsWith('cb-') && Date.now() >= rapidApiCooldownUntil) {
    const rawId = match.id.slice(3);
    const [scard, comm] = await Promise.all([
      fetchCricbuzzEndpoint(`/mcenter/v1/${rawId}/scard`),
      fetchCricbuzzEndpoint(`/mcenter/v1/${rawId}/comm`),
    ]);
    if (Array.isArray(scard?.scoreCard) && scard.scoreCard.length > 0) {
      scorecards = scard.scoreCard.map((inn, idx) => {
        const bList = Object.values(inn.batTeamDetails?.batsmenData || {}).map((b) => ({
          name: b.batName || 'Batter',
          runs: Number(b.runs ?? 0),
          balls: Number(b.balls ?? 0),
          fours: Number(b.fours ?? 0),
          sixes: Number(b.sixes ?? 0),
          strikeRate: Number(b.strikeRate ?? 0),
          isOut: Boolean(b.outDesc && !/batting|not out/i.test(b.outDesc)),
          dismissalType: b.outDesc || null,
          dismissedBy: null,
          dotBalls: Number(b.dots ?? 0),
          outDesc: b.outDesc || 'batting',
        }));
        const bwList = Object.values(inn.bowlTeamDetails?.bowlersData || {}).map((bw) => ({
          name: bw.bowlName || 'Bowler',
          legalBalls: oversToLegalBalls(bw.overs),
          overs: String(bw.overs ?? '0.0'),
          runsConceded: Number(bw.runs ?? 0),
          wickets: Number(bw.wickets ?? 0),
          economy: Number(bw.economy ?? 0),
          wides: Number(bw.wides ?? 0),
          noBalls: Number(bw.no_balls ?? 0),
          dotBalls: Number(bw.dots ?? 0),
          dotBallPct: 0,
        }));
        const sd = inn.scoreDetails || {};
        const fours = bList.reduce((s, b) => s + b.fours, 0);
        const sixes = bList.reduce((s, b) => s + b.sixes, 0);
        return {
          inningsNumber: idx + 1,
          battingTeam: inn.batTeamDetails?.batTeamName || match.teamAName,
          bowlingTeam: inn.bowlTeamDetails?.bowlTeamName || match.teamBName,
          runs: Number(sd.runs ?? 0),
          wickets: Number(sd.wickets ?? 0),
          legalBalls: oversToLegalBalls(sd.overs),
          overs: String(sd.overs ?? '0.0'),
          oversFloat: Number(sd.overs ?? 0),
          runRate: Number(sd.runRate ?? oversToRate(Number(sd.runs ?? 0), sd.overs)),
          extras: {
            total: Number(inn.extrasData?.total ?? 0),
            wides: Number(inn.extrasData?.wides ?? 0),
            noBalls: Number(inn.extrasData?.noBalls ?? 0),
            byes: Number(inn.extrasData?.byes ?? 0),
            legByes: Number(inn.extrasData?.legByes ?? 0),
          },
          fours,
          sixes,
          boundaryRuns: fours * 4 + sixes * 6,
          batters: bList,
          bowlers: bwList,
          overSummaries: [],
          partnerships: [],
          currentPartnership: null,
          recentBalls: [],
        };
      });
    }
    if (Array.isArray(comm?.commentaryList)) {
      let seq = comm.commentaryList.length;
      recentDeliveries = comm.commentaryList
        .filter((c) => c.commText)
        .slice(0, 30)
        .map((c) => {
          const text = String(c.commText || '').replace(/B0\$|B1\$/g, '').trim();
          const ev = String(c.event || '').toUpperCase();
          const isW = ev.includes('WICKET') || /\bOUT\b/.test(text);
          const isSix = ev.includes('SIX');
          const isFour = ev.includes('FOUR');
          return {
            matchId: match.id,
            seq: seq--,
            cycleNumber: 1,
            innings: Number(c.inningsId ?? 1),
            over: Math.floor(Number(c.overNumber ?? 0)),
            ball: Math.round((Number(c.overNumber ?? 0) - Math.floor(Number(c.overNumber ?? 0))) * 10),
            isLegal: true,
            batsman: c.batsmanStriker?.batName || '',
            nonStriker: c.batsmanNonStriker?.batName || '',
            bowler: c.bowlerStriker?.bowlName || '',
            runs: isSix ? 6 : isFour ? 4 : 0,
            extras: 0,
            totalRuns: isSix ? 6 : isFour ? 4 : 0,
            extraType: null,
            wicket: isW,
            dismissalType: isW ? 'wicket' : null,
            dismissedPlayer: isW ? c.batsmanStriker?.batName || null : null,
            commentary: text,
            shotRegion: null,
            speedKmh: null,
            timestamp: c.timestamp ? new Date(Number(c.timestamp)).toISOString() : new Date().toISOString(),
            badge: isW ? 'W' : isSix ? '6' : isFour ? '4' : '·',
          };
        });
    }
  }

  // Fallback to match.inningsSummary if detailed scorecard unavailable
  if (!scorecards.length) {
    scorecards = match.inningsSummary.map((inn) => ({
      inningsNumber: inn.inningsNumber,
      battingTeam: inn.battingTeam,
      bowlingTeam: inn.battingTeam === match.teamAName ? match.teamBName : match.teamAName,
      runs: inn.runs,
      wickets: inn.wickets,
      legalBalls: oversToLegalBalls(inn.overs),
      overs: inn.overs,
      oversFloat: Number(inn.overs) || 0,
      runRate: inn.runRate,
      extras: { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 },
      fours: 0,
      sixes: 0,
      boundaryRuns: 0,
      batters: [],
      bowlers: [],
      overSummaries: [],
      partnerships: [],
      currentPartnership: null,
      recentBalls: [],
    }));
  }

  const data = { scorecards, recentDeliveries, strikerName, nonStrikerName, currentBowler };
  scorecardCache.set(match.id, { at: Date.now(), data });
  return data;
}

export function buildSeriesList(matches) {
  const map = new Map();
  for (const m of matches) {
    const key = m.seriesId ? `id-${m.seriesId}` : `name-${m.series.toLowerCase()}`;
    if (!map.has(key)) {
      const dt = new Date(m.scheduledAt);
      const monthLabel = Number.isNaN(dt.getTime())
        ? 'Current'
        : dt.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      map.set(key, {
        id: m.seriesId || Math.abs([...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)),
        name: m.series,
        monthLabel,
        category: m.category,
        leagueBadge: m.leagueBadge,
        hasPointsTable: hasPointsTable(m.series, m.category),
        startDt: Number.isNaN(dt.getTime()) ? null : dt.getTime(),
        endDt: null,
      });
    }
  }
  return [...map.values()];
}

export async function buildMatchDetail(match) {
  const detail = await fetchMatchScorecardAndComm(match);
  const { scorecards, recentDeliveries, strikerName, nonStrikerName, currentBowler } = detail;
  const active = scorecards[scorecards.length - 1] || {
    inningsNumber: 1,
    battingTeam: match.teamAName,
    bowlingTeam: match.teamBName,
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    overs: '0.0',
    runRate: 0,
    batters: [],
    bowlers: [],
  };

  const topScorer =
    active.batters.length > 0
      ? [...active.batters].sort((a, b) => b.runs - a.runs)[0]
      : null;

  const keyWickets = recentDeliveries
    .filter((d) => d.wicket)
    .slice(0, 5)
    .map((d) => ({
      batsman: d.dismissedPlayer || d.batsman,
      bowler: d.bowler,
      dismissalType: d.dismissalType,
      over: d.over > 0 ? `${d.over}.${d.ball}` : '—',
    }));

  const maxOvers = match.format === 'ODI' ? 50 : match.format === 'TEST' ? 90 : 20;
  const ballsRemaining = Math.max(0, maxOvers * 6 - active.legalBalls);
  const runsNeeded =
    match.target && active.inningsNumber >= 2 ? Math.max(0, match.target - active.runs) : null;
  const requiredRunRate =
    runsNeeded !== null && ballsRemaining > 0
      ? Number(((runsNeeded / ballsRemaining) * 6).toFixed(2))
      : null;

  return {
    match,
    activeInningsState: {
      inningsNumber: active.inningsNumber,
      battingTeam: active.battingTeam,
      bowlingTeam: active.bowlingTeam,
      runs: active.runs,
      wickets: active.wickets,
      legalBalls: active.legalBalls,
      maxOvers,
      strikerName: strikerName || active.batters[0]?.name || '',
      nonStrikerName: nonStrikerName || active.batters[1]?.name || '',
      currentBowler: currentBowler || active.bowlers[0]?.name || '',
      isCompleted: match.status === 'COMPLETED',
    },
    scorecards,
    whatChanged: {
      hasData: active.runs > 0 || active.wickets > 0,
      headline:
        match.resultSummary ||
        `${active.battingTeam} are ${active.runs}/${active.wickets} (${active.overs} ov, RR ${active.runRate})`,
      previousOver: null,
      currentOver: null,
      runRateDelta: 0,
      requiredRunRate,
      runsNeeded,
      ballsRemaining,
      wicketImpactSummary: null,
    },
    capsule: {
      lastFiveOvers: {
        oversCount: 0,
        runs: 0,
        wickets: 0,
        summary: match.resultSummary || `${active.battingTeam}: ${active.runs}/${active.wickets} (${active.overs} ov)`,
      },
      topScorer,
      keyWickets,
      turningPoint: match.resultSummary || (topScorer ? `${topScorer.name} leads with ${topScorer.runs} (${topScorer.balls}b)` : 'Live match in progress'),
      highlights: [
        `${active.battingTeam}: ${active.runs}/${active.wickets} (${active.overs} ov)`,
        topScorer ? `Top scorer: ${topScorer.name} ${topScorer.runs} (${topScorer.balls}b)` : `Venue: ${match.venue}`,
        match.resultSummary || `Run rate: ${active.runRate}`,
      ],
    },
    recentDeliveries,
  };
}

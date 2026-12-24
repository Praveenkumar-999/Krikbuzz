import bcrypt from 'bcryptjs';
import { getPrisma } from './prisma.js';
import { logger } from '../config/logger.js';
import { getSquad } from '../modules/matches/squads.js';
import { buildTemplateCommentary } from '../modules/ai/commentary.service.js';

interface SeedBallSpec {
  runs: number;
  extras: number;
  extraType: string | null;
  wicket: boolean;
  dismissalType: string | null;
  shotRegion: string;
}

const DEMO_SEED_BALLS: SeedBallSpec[] = [
  { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'cover' },
  { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'cover' },
  { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'midwicket' },
  { runs: 0, extras: 1, extraType: 'wide', wicket: false, dismissalType: null, shotRegion: 'keeper' },
  { runs: 2, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'long_on' },
  { runs: 6, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'long_on' },
  { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'point' },
  // Over 1
  { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'fine_leg' },
  { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'straight' },
  { runs: 0, extras: 0, extraType: null, wicket: true, dismissalType: 'caught', shotRegion: 'point' },
  { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'midwicket' },
  { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'cover' },
  { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'cover' },
  // Over 2
  { runs: 2, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'midwicket' },
  { runs: 0, extras: 1, extraType: 'leg_bye', wicket: false, dismissalType: null, shotRegion: 'fine_leg' },
  { runs: 6, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'straight' },
  { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'long_on' },
  { runs: 0, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'point' },
  { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'cover' },
  // Over 3 (partial)
  { runs: 1, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'midwicket' },
  { runs: 4, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'long_on' },
  { runs: 2, extras: 0, extraType: null, wicket: false, dismissalType: null, shotRegion: 'cover' },
];

export async function seedDatabase(): Promise<void> {
  const prisma = getPrisma();

  // 1. Ensure Admin & Demo Fan users exist
  const adminEmail = 'admin@krikbuzz.live';
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const adminHash = await bcrypt.hash('Admin@123456', 10);
    await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash: adminHash,
        name: 'Match Control Admin',
        role: 'ADMIN',
        avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Admin&backgroundColor=151f29&textColor=ffb547',
      },
    });
  }

  const demoFans = [
    { email: 'rahul@krikbuzz.live', name: 'Rahul Verma', points: 46, preds: 6, exact: 4, adjacent: 2, streak: 3, best: 4 },
    { email: 'priya@krikbuzz.live', name: 'Priya Reddy', points: 39, preds: 5, exact: 3, adjacent: 3, streak: 2, best: 3 },
    { email: 'arjun@krikbuzz.live', name: 'Arjun Nair', points: 29, preds: 4, exact: 2, adjacent: 3, streak: 1, best: 2 },
  ];

  const fanHash = await bcrypt.hash('Fan@123456', 10);
  const fanIds: string[] = [];
  for (const f of demoFans) {
    let user = await prisma.user.findUnique({ where: { email: f.email } });
    if (!user) {
      user = await prisma.user.create({
        data: {
          email: f.email,
          passwordHash: fanHash,
          name: f.name,
          role: 'FAN',
          preferredLanguage: f.email.startsWith('priya') ? 'te' : 'en',
          avatarUrl: `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(f.name)}&backgroundColor=151f29&textColor=b8f55b`,
        },
      });
    }
    fanIds.push(user.id);
  }

  // 2. Ensure always-live 'demo' match exists (resume safely if already persisted)
  const existingDemo = await prisma.match.findUnique({ where: { id: 'demo' } });
  if (!existingDemo) {
    const ind = getSquad('IND');
    const sl = getSquad('SL');

    await prisma.match.create({
      data: {
        id: 'demo',
        title: 'India vs Sri Lanka',
        series: 'Asia Super Series • T20 International',
        format: 'T20',
        venue: 'Wankhede Stadium, Mumbai',
        status: 'LIVE',
        teamAName: ind.name,
        teamAShort: ind.short,
        teamAColor: ind.color,
        teamALogo: ind.logo,
        teamBName: sl.name,
        teamBShort: sl.short,
        teamBColor: sl.color,
        teamBLogo: sl.logo,
        currentInnings: 1,
        lastSeq: 0,
        scheduledAt: new Date(Date.now() - 30 * 60 * 1000),
        startedAt: new Date(Date.now() - 25 * 60 * 1000),
        simulatorPaused: false,
        cycleNumber: 1,
      },
    });

    const innings1 = await prisma.innings.create({
      data: {
        matchId: 'demo',
        cycleNumber: 1,
        inningsNumber: 1,
        battingTeam: ind.name,
        bowlingTeam: sl.name,
        strikerName: ind.batters[0],
        nonStrikerName: ind.batters[1],
        currentBowler: sl.bowlers[0],
        nextBatsmanIdx: 2,
        nextBowlerIdx: 1,
      },
    });

    // Replay deterministic seed balls cleanly
    let striker = ind.batters[0];
    let nonStriker = ind.batters[1];
    let nextBatsmanIdx = 2;
    let currentBowler = sl.bowlers[0];
    let nextBowlerIdx = 1;
    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let extrasTotal = 0;
    let wides = 0;
    let noBalls = 0;
    let byes = 0;
    let legByes = 0;
    let fours = 0;
    let sixes = 0;
    let seq = 0;

    for (let i = 0; i < DEMO_SEED_BALLS.length; i++) {
      const spec = DEMO_SEED_BALLS[i];
      seq += 1;
      const isLegal = spec.extraType !== 'wide' && spec.extraType !== 'no_ball';
      const over = Math.floor(legalBalls / 6);
      const ballInOver = isLegal ? (legalBalls % 6) + 1 : (legalBalls % 6) || 1;
      const totalRuns = spec.runs + spec.extras;

      runs += totalRuns;
      extrasTotal += spec.extras;
      if (spec.extraType === 'wide') wides += spec.extras;
      if (spec.extraType === 'no_ball') noBalls += spec.extras;
      if (spec.extraType === 'bye') byes += spec.extras;
      if (spec.extraType === 'leg_bye') legByes += spec.extras;
      if (spec.runs === 4) fours += 1;
      if (spec.runs === 6) sixes += 1;

      if (isLegal) legalBalls += 1;

      let dismissedPlayer: string | null = null;
      const currentBatsman = striker;
      const currentNonStriker = nonStriker;

      if (spec.wicket) {
        wickets += 1;
        dismissedPlayer = striker;
        // Bring in Virat Kohli cleanly on wicket
        striker = ind.batters[nextBatsmanIdx] ?? 'Virat Kohli';
        nextBatsmanIdx += 1;
      } else if (spec.runs % 2 === 1 || (spec.extraType === 'leg_bye' && spec.extras % 2 === 1)) {
        [striker, nonStriker] = [nonStriker, striker];
      }

      const commentary = spec.wicket
        ? `OUT! ${currentBowler} removes ${dismissedPlayer} (${spec.dismissalType}).`
        : spec.runs === 6
          ? `SIX! ${currentBatsman} smashes ${currentBowler} over ${spec.shotRegion.replace('_', ' ')}!`
          : spec.runs === 4
            ? `FOUR! Crisp drive through ${spec.shotRegion.replace('_', ' ')} by ${currentBatsman}.`
            : spec.extraType
              ? `${spec.extraType.toUpperCase()} — ${spec.extras} extra added.`
              : spec.runs === 0
                ? `Dot ball from ${currentBowler} to ${currentBatsman}.`
                : `${currentBatsman} takes ${spec.runs} run${spec.runs > 1 ? 's' : ''}.`;

      const ballRow = await prisma.ball.create({
        data: {
          matchId: 'demo',
          inningsId: innings1.id,
          cycleNumber: 1,
          seq,
          innings: 1,
          over,
          ball: ballInOver,
          isLegal,
          batsman: currentBatsman,
          nonStriker: currentNonStriker,
          bowler: currentBowler,
          runs: spec.runs,
          extras: spec.extras,
          totalRuns,
          extraType: spec.extraType,
          wicket: spec.wicket,
          dismissalType: spec.dismissalType,
          dismissedPlayer,
          commentary,
          shotRegion: spec.shotRegion,
          timestamp: new Date(Date.now() - (DEMO_SEED_BALLS.length - i) * 3000),
        },
      });

      const tpl = buildTemplateCommentary(ballRow);
      await prisma.aICommentary.create({
        data: {
          ballId: ballRow.id,
          matchId: 'demo',
          seq,
          textEn: tpl.textEn,
          textTe: tpl.textTe,
          textHi: tpl.textHi,
          provider: 'template_fallback',
          latencyMs: 1,
        },
      });

      // End of over rotation
      if (isLegal && legalBalls % 6 === 0) {
        [striker, nonStriker] = [nonStriker, striker];
        currentBowler = sl.bowlers[nextBowlerIdx % sl.bowlers.length];
        nextBowlerIdx += 1;
      }
    }

    await prisma.innings.update({
      where: { id: innings1.id },
      data: {
        runs,
        wickets,
        legalBalls,
        extras: extrasTotal,
        wides,
        noBalls,
        byes,
        legByes,
        fours,
        sixes,
        strikerName: striker,
        nonStrikerName: nonStriker,
        currentBowler,
        nextBatsmanIdx,
        nextBowlerIdx,
      },
    });

    await prisma.match.update({
      where: { id: 'demo' },
      data: { lastSeq: seq },
    });

    // Seed leaderboard entries for demo fans
    for (let idx = 0; idx < demoFans.length; idx++) {
      const f = demoFans[idx];
      await prisma.leaderboard.create({
        data: {
          userId: fanIds[idx],
          matchId: 'demo',
          totalPoints: f.points,
          totalPredictions: f.preds,
          exactMatches: f.exact,
          adjacentMatches: f.adjacent,
          currentStreak: f.streak,
          bestStreak: f.best,
        },
      });
    }

    // Seed initial lively stadium chat messages
    const starterMessages = [
      { userId: fanIds[0], room: 'ALL', text: 'Wankhede atmosphere is electric tonight! Kohli looking locked in.' },
      { userId: fanIds[1], room: 'IND', text: 'భారత్ పవర్‌ప్లేలో అద్భుతంగా ఆడుతోంది! 180+ పక్కా.' },
      { userId: fanIds[2], room: 'SL', text: 'Hasaranga and Pathirana will test the middle overs!' },
    ];
    for (const msg of starterMessages) {
      await prisma.chatMessage.create({
        data: {
          matchId: 'demo',
          userId: msg.userId,
          room: msg.room,
          text: msg.text,
          moderationStatus: 'APPROVED',
          moderationProvider: 'seed',
          reactions: { '🔥': 4, '🏏': 3 },
        },
      });
    }
  }

  // 3. Additional LIVE matches + Upcoming & Completed Matches for Match Discovery
  const ind = getSquad('IND');
  const aus = getSquad('AUS');
  const eng = getSquad('ENG');
  const sa = getSquad('SA');
  const mi = getSquad('MI');
  const csk = getSquad('CSK');
  const rcb = getSquad('RCB');
  const kkr = getSquad('KKR');
  const mum = getSquad('MUM');
  const kar = getSquad('KAR');

  async function seedAdditionalLiveMatch(
    id: string,
    title: string,
    series: string,
    venue: string,
    category: 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC',
    leagueBadge: string,
    teamA: ReturnType<typeof getSquad>,
    teamB: ReturnType<typeof getSquad>,
    starterBalls: SeedBallSpec[]
  ) {
    const existing = await prisma.match.findUnique({ where: { id } });
    if (existing) return;

    await prisma.match.create({
      data: {
        id,
        title,
        series,
        format: category === 'DOMESTIC' && leagueBadge === 'RANJI' ? 'FIRST-CLASS' : 'T20',
        category,
        leagueBadge,
        venue,
        status: 'LIVE',
        teamAName: teamA.name,
        teamAShort: teamA.short,
        teamAColor: teamA.color,
        teamALogo: teamA.logo,
        teamBName: teamB.name,
        teamBShort: teamB.short,
        teamBColor: teamB.color,
        teamBLogo: teamB.logo,
        currentInnings: 1,
        lastSeq: 0,
        scheduledAt: new Date(Date.now() - 20 * 60 * 1000),
        startedAt: new Date(Date.now() - 15 * 60 * 1000),
        simulatorPaused: false,
        cycleNumber: 1,
      },
    });

    const inn = await prisma.innings.create({
      data: {
        matchId: id,
        cycleNumber: 1,
        inningsNumber: 1,
        battingTeam: teamA.name,
        bowlingTeam: teamB.name,
        strikerName: teamA.batters[0],
        nonStrikerName: teamA.batters[1],
        currentBowler: teamB.bowlers[0],
        nextBatsmanIdx: 2,
        nextBowlerIdx: 1,
      },
    });

    let striker = teamA.batters[0];
    let nonStriker = teamA.batters[1];
    let nextBat = 2;
    let bowler = teamB.bowlers[0];
    let nextBowl = 1;
    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let fours = 0;
    let sixes = 0;
    let seq = 0;

    for (let i = 0; i < starterBalls.length; i++) {
      const spec = starterBalls[i];
      seq += 1;
      const isLegal = spec.extraType !== 'wide' && spec.extraType !== 'no_ball';
      const over = Math.floor(legalBalls / 6);
      const ball = isLegal ? (legalBalls % 6) + 1 : (legalBalls % 6) || 1;
      const totalRuns = spec.runs + spec.extras;
      runs += totalRuns;
      if (spec.runs === 4) fours += 1;
      if (spec.runs === 6) sixes += 1;
      if (isLegal) legalBalls += 1;

      const curBat = striker;
      const curNon = nonStriker;
      let dismissed: string | null = null;
      if (spec.wicket) {
        wickets += 1;
        dismissed = striker;
        striker = teamA.batters[nextBat] ?? teamA.batters[2];
        nextBat += 1;
      } else if (spec.runs % 2 === 1) {
        [striker, nonStriker] = [nonStriker, striker];
      }

      const bRow = await prisma.ball.create({
        data: {
          matchId: id,
          inningsId: inn.id,
          cycleNumber: 1,
          seq,
          innings: 1,
          over,
          ball,
          isLegal,
          batsman: curBat,
          nonStriker: curNon,
          bowler,
          runs: spec.runs,
          extras: spec.extras,
          totalRuns,
          extraType: spec.extraType,
          wicket: spec.wicket,
          dismissalType: spec.dismissalType,
          dismissedPlayer: dismissed,
          commentary: spec.wicket
            ? `OUT! ${bowler} removes ${dismissed}.`
            : spec.runs >= 4
              ? `${spec.runs === 6 ? 'SIX' : 'FOUR'}! ${curBat} hammers ${bowler}!`
              : `${curBat} scores ${totalRuns} off ${bowler}.`,
          shotRegion: spec.shotRegion,
          timestamp: new Date(Date.now() - (starterBalls.length - i) * 4000),
        },
      });
      const tpl = buildTemplateCommentary(bRow);
      await prisma.aICommentary.create({
        data: {
          ballId: bRow.id,
          matchId: id,
          seq,
          textEn: tpl.textEn,
          textTe: tpl.textTe,
          textHi: tpl.textHi,
          provider: 'template_fallback',
          latencyMs: 1,
        },
      });
      if (isLegal && legalBalls % 6 === 0) {
        [striker, nonStriker] = [nonStriker, striker];
        bowler = teamB.bowlers[nextBowl % teamB.bowlers.length];
        nextBowl += 1;
      }
    }

    await prisma.innings.update({
      where: { id: inn.id },
      data: {
        runs,
        wickets,
        legalBalls,
        fours,
        sixes,
        strikerName: striker,
        nonStrikerName: nonStriker,
        currentBowler: bowler,
        nextBatsmanIdx: nextBat,
        nextBowlerIdx: nextBowl,
      },
    });
    await prisma.match.update({ where: { id }, data: { lastSeq: seq } });
  }

  await seedAdditionalLiveMatch(
    'live-rcb-mi',
    'Bengaluru Royals vs Mumbai Strikers',
    'IPL 2026 • Match 18',
    'M. Chinnaswamy Stadium, Bengaluru',
    'LEAGUE',
    'IPL',
    rcb,
    mi,
    DEMO_SEED_BALLS.slice(0, 12)
  );

  await seedAdditionalLiveMatch(
    'live-csk-kkr',
    'Chennai Kings vs Kolkata Knights',
    'IPL 2026 • Match 19',
    'M.A. Chidambaram Stadium, Chennai',
    'LEAGUE',
    'IPL',
    csk,
    kkr,
    DEMO_SEED_BALLS.slice(2, 14)
  );

  await seedAdditionalLiveMatch(
    'live-aus-eng',
    'Australia vs England',
    'Champions T20 Series • International',
    'Adelaide Oval, Adelaide',
    'INTERNATIONAL',
    'INTL',
    aus,
    eng,
    DEMO_SEED_BALLS.slice(4, 16)
  );

  await seedAdditionalLiveMatch(
    'live-dom-mum-kar',
    'Mumbai Ranji vs Karnataka',
    'Ranji Trophy Elite • Quarterfinal',
    'Wankhede Stadium, Mumbai',
    'DOMESTIC',
    'RANJI',
    mum,
    kar,
    DEMO_SEED_BALLS.slice(6, 18)
  );

  await prisma.match.upsert({
    where: { id: 'ind-aus-t20' },
    update: {},
    create: {
      id: 'ind-aus-t20',
      title: 'India vs Australia',
      series: 'Border-Gavaskar T20 Clash',
      format: 'T20',
      venue: 'MCG, Melbourne',
      status: 'UPCOMING',
      teamAName: ind.name,
      teamAShort: ind.short,
      teamAColor: ind.color,
      teamALogo: ind.logo,
      teamBName: aus.name,
      teamBShort: aus.short,
      teamBColor: aus.color,
      teamBLogo: aus.logo,
      scheduledAt: new Date(Date.now() + 20 * 3600 * 1000),
    },
  });

  await prisma.match.upsert({
    where: { id: 'eng-sa-odi' },
    update: {},
    create: {
      id: 'eng-sa-odi',
      title: 'England vs South Africa',
      series: 'Champions Series • ODI',
      format: 'ODI',
      venue: "Lord's, London",
      status: 'UPCOMING',
      teamAName: eng.name,
      teamAShort: eng.short,
      teamAColor: eng.color,
      teamALogo: eng.logo,
      teamBName: sa.name,
      teamBShort: sa.short,
      teamBColor: sa.color,
      teamBLogo: sa.logo,
      scheduledAt: new Date(Date.now() + 44 * 3600 * 1000),
    },
  });

  const existingCompleted = await prisma.match.findUnique({ where: { id: 'mi-csk-clasico' } });
  if (!existingCompleted) {
    await prisma.match.create({
      data: {
        id: 'mi-csk-clasico',
        title: 'Mumbai Strikers vs Chennai Kings',
        series: 'IPL 2026 • Match 14',
        format: 'T20',
        category: 'LEAGUE',
        leagueBadge: 'IPL',
        venue: 'M.A. Chidambaram Stadium, Chennai',
        status: 'COMPLETED',
        teamAName: mi.name,
        teamAShort: mi.short,
        teamAColor: mi.color,
        teamALogo: mi.logo,
        teamBName: csk.name,
        teamBShort: csk.short,
        teamBColor: csk.color,
        teamBLogo: csk.logo,
        currentInnings: 2,
        lastSeq: 6,
        target: 185,
        winner: csk.name,
        resultSummary: 'Chennai Kings won by 4 wickets with 2 balls remaining',
        scheduledAt: new Date(Date.now() - 24 * 3600 * 1000),
        startedAt: new Date(Date.now() - 23 * 3600 * 1000),
        completedAt: new Date(Date.now() - 20 * 3600 * 1000),
      },
    });

    const mInn1 = await prisma.innings.create({
      data: {
        matchId: 'mi-csk-clasico',
        cycleNumber: 1,
        inningsNumber: 1,
        battingTeam: mi.name,
        bowlingTeam: csk.name,
        runs: 184,
        wickets: 6,
        legalBalls: 120,
        fours: 16,
        sixes: 9,
        strikerName: mi.batters[1],
        nonStrikerName: mi.batters[5],
        currentBowler: csk.bowlers[0],
        isCompleted: true,
      },
    });

    const mInn2 = await prisma.innings.create({
      data: {
        matchId: 'mi-csk-clasico',
        cycleNumber: 1,
        inningsNumber: 2,
        battingTeam: csk.name,
        bowlingTeam: mi.name,
        runs: 186,
        wickets: 6,
        legalBalls: 118,
        fours: 15,
        sixes: 10,
        strikerName: csk.batters[5],
        nonStrikerName: csk.batters[4],
        currentBowler: mi.bowlers[0],
        isCompleted: true,
      },
    });

    // Seed summary highlight balls so completed match Ask-the-Match & Analytics work cleanly
    const completedBalls = [
      { inn: mInn1.id, innings: 1, seq: 1, over: 0, ball: 1, bat: mi.batters[0], non: mi.batters[1], bowl: csk.bowlers[0], runs: 4, wicket: false, comm: 'Crisp boundary to open.' },
      { inn: mInn1.id, innings: 1, seq: 2, over: 9, ball: 4, bat: mi.batters[1], non: mi.batters[2], bowl: csk.bowlers[3], runs: 6, wicket: false, comm: 'Tilak Varma launches one into the stands!' },
      { inn: mInn1.id, innings: 1, seq: 3, over: 18, ball: 6, bat: mi.batters[5], non: mi.batters[1], bowl: csk.bowlers[1], runs: 0, wicket: true, comm: 'Tushar Deshpande gets the key breakthrough!' },
      { inn: mInn2.id, innings: 2, seq: 4, over: 2, ball: 3, bat: csk.batters[0], non: csk.batters[1], bowl: mi.bowlers[0], runs: 4, wicket: false, comm: 'Ruturaj Gaikwad threads the gap at cover.' },
      { inn: mInn2.id, innings: 2, seq: 5, over: 15, ball: 2, bat: csk.batters[3], non: csk.batters[5], bowl: mi.bowlers[3], runs: 6, wicket: false, comm: 'Shivam Dube clears long-on effortlessly!' },
      { inn: mInn2.id, innings: 2, seq: 6, over: 19, ball: 4, bat: csk.batters[5], non: csk.batters[4], bowl: mi.bowlers[0], runs: 6, wicket: false, comm: 'MS Dhoni finishes it in style with a towering six!' },
    ];
    for (const cb of completedBalls) {
      await prisma.ball.create({
        data: {
          matchId: 'mi-csk-clasico',
          inningsId: cb.inn,
          cycleNumber: 1,
          seq: cb.seq,
          innings: cb.innings,
          over: cb.over,
          ball: cb.ball,
          isLegal: true,
          batsman: cb.bat,
          nonStriker: cb.non,
          bowler: cb.bowl,
          runs: cb.runs,
          extras: 0,
          totalRuns: cb.runs,
          wicket: cb.wicket,
          dismissalType: cb.wicket ? 'caught' : null,
          dismissedPlayer: cb.wicket ? cb.bat : null,
          commentary: cb.comm,
          shotRegion: 'long_on',
        },
      });
    }

    await prisma.matchArchive.create({
      data: {
        matchId: 'mi-csk-clasico',
        cycleNumber: 1,
        summaryText: 'Chennai Kings chased down a steep target in a thrilling final-over finish at Chepauk.',
        highlights: [
          'Tilak Varma and Shivam Dube traded towering sixes in the middle overs.',
          'Middle-order spin strangled the scoring rate between overs 10 and 14.',
          'MS Dhoni sealed the chase with a final-over maximum.',
        ],
        teamAScore: '184/6 (20.0)',
        teamBScore: '186/6 (19.4)',
        winner: csk.name,
      },
    });
  }

  logger.info('Database seed verification complete');
}

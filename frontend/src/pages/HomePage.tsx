import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  Activity,
  BarChart3,
  Brain,
  Flame,
  Globe,
  MessageSquare,
  Mic,
  Palette,
  Radio,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp, type EffectTheme } from '@/contexts/AppContext';
import { pickFeaturedMatch } from '@/hooks/useActiveMatch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MatchScheduleStrip } from '@/components/MatchScheduleStrip';
import { MatchdayArcWidget } from '@/components/MatchdayArcWidget';
import { LiveScoreTicker } from '@/components/LiveScoreTicker';
import { NumberTicker } from '@/components/magicui/number-ticker';
import { CricketBallBat3D } from '@/components/CricketBallBat3D';
import { StarDuoSpotlight } from '@/components/Analytics3DCharts';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import { WaveCanvas } from '@/components/WaveCanvas';
import { MatchIdentityHeader } from '@/components/MatchIdentityHeader';
import { Stumps3DStage } from '@/components/Stumps3DStage';
import { KrikbuzzLogo } from '@/components/KrikbuzzLogo';
import type { BallRecord, ChatMessageItem, LeaderboardEntry, MatchCategory, MatchCentrePayload, MatchListItem } from '@/types/cricket';

const EFFECT_PALETTES: Array<{ id: EffectTheme; label: string; color: string }> = [
  { id: 'cyber-stadium', label: 'Cyber Neon', color: '#00e5ff' },
  { id: 'aurora-emerald', label: 'Emerald Pitch', color: '#b8f55b' },
  { id: 'crimson-fire', label: 'Crimson Fire', color: '#ff4d5e' },
  { id: 'solar-gold', label: 'Solar Gold', color: '#ffb547' },
];

function chipClass(b: BallRecord) {
  if (b.wicket) return 'bg-[#e5182f] text-white border-red-300 font-bold';
  if (b.runs === 6) return 'bg-[#8b3dff] text-white border-purple-300 font-bold';
  if (b.runs === 4) return 'bg-[#1677ff] text-white border-blue-300 font-bold';
  if (b.extraType === 'wide' || b.extraType === 'no_ball') return 'bg-[#FFB547] text-[#090D12] border-amber-300 font-bold';
  return 'bg-white/15 text-white border-white/25';
}

export function HomePage() {
  const { silentMode, setAuthModalOpen, user, effectTheme, setEffectTheme, openPlayerBio } = useApp();
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | MatchCategory>('ALL');
  const groundStageRef = useRef<HTMLDivElement>(null);

  // Dynamic 3D Ground Scroll Effect + surrounding matches gliding downward on scroll
  const { scrollYProgress } = useScroll({
    target: groundStageRef,
    offset: ['start start', 'end start'],
  });

  const groundScale = useTransform(scrollYProgress, [0, 0.7], [1, 0.84]);
  const groundRotateX = useTransform(scrollYProgress, [0, 0.7], [22, 0]);
  const groundOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.28]);
  const orbitLeftY = useTransform(scrollYProgress, [0, 0.8], [0, 260]);
  const orbitLeftX = useTransform(scrollYProgress, [0, 0.8], [0, 70]);
  const orbitRightY = useTransform(scrollYProgress, [0, 0.8], [0, 290]);
  const orbitRightX = useTransform(scrollYProgress, [0, 0.8], [0, -70]);
  const orbitBottomY = useTransform(scrollYProgress, [0, 0.8], [0, 220]);

  const { data: matchesData, isLoading: matchesLoading } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
    refetchInterval: silentMode ? 12000 : 4000,
  });

  const matches = matchesData?.matches ?? [];
  const demoMatch = pickFeaturedMatch(matches);
  const featuredId = demoMatch?.id ?? '';

  const { data: demoCentre } = useQuery({
    queryKey: ['match-centre', featuredId],
    queryFn: () => apiRequest<MatchCentrePayload>(`/api/matches/${featuredId}`),
    enabled: Boolean(featuredId),
    refetchInterval: silentMode ? 12000 : 5000,
  });

  const { data: lbData } = useQuery({
    queryKey: ['leaderboard', featuredId],
    queryFn: () => apiRequest<{ leaderboard: LeaderboardEntry[] }>(`/api/matches/${featuredId}/leaderboard`),
    enabled: Boolean(featuredId),
    refetchInterval: silentMode ? 15000 : 8000,
  });

  const { data: chatData } = useQuery({
    queryKey: ['chat', featuredId, 'ALL'],
    queryFn: () =>
      apiRequest<{
        messages: ChatMessageItem[];
        fanPulse: { teamSupport: Record<string, number>; mostDiscussedPlayer: string };
      }>(`/api/matches/${featuredId}/chat?room=ALL`),
    enabled: Boolean(featuredId),
    refetchInterval: silentMode ? 15000 : 7000,
  });
  const liveMatches = matches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  const liveInternationalMatches = liveMatches.filter((m) => (m.category ?? 'INTERNATIONAL') === 'INTERNATIONAL');
  const liveLeagueMatches = liveMatches.filter((m) => m.category === 'LEAGUE');
  const liveDomesticMatches = liveMatches.filter((m) => m.category === 'DOMESTIC');
  const liveWomenMatches = liveMatches.filter((m) => m.category === 'WOMEN');
  const upcomingMatchesAll = matches
    .filter(
      (m) => m.status === 'UPCOMING' && (selectedCategory === 'ALL' || (m.category ?? 'INTERNATIONAL') === selectedCategory)
    )
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const upcomingMatches = upcomingMatchesAll.slice(0, 4);

  const demoScore = demoCentre?.scorecards?.[demoCentre.scorecards.length - 1];
  const demoRecent = demoCentre?.recentDeliveries ?? [];
  const teamASupport = chatData?.fanPulse?.teamSupport?.[demoMatch?.teamAShort ?? 'IND'] ?? 62;
  const teamBSupport = chatData?.fanPulse?.teamSupport?.[demoMatch?.teamBShort ?? 'SL'] ?? 38;

  const { data: syncStatus } = useQuery({
    queryKey: ['sync-status'],
    queryFn: () =>
      apiRequest<{
        activeProvider: string;
        lastSyncStatus: string;
        syncedLiveCount: number;
      }>('/api/sync/status'),
    refetchInterval: 20000,
  });

  const orbitMatches = [...liveMatches, ...upcomingMatchesAll].slice(0, 3);

  return (
    <div className="min-h-screen pb-24 lg:pb-14">
      {/* Top Live Score Marquee Ticker */}
      <div className="pt-20 sm:pt-[76px]">
        <LiveScoreTicker matches={matches} />
      </div>

      {/* HERO: AERIAL CRICKET GROUND WITH SURROUNDING MATCHES THAT SCROLL DOWN INTO THE MATCHES SECTION */}
      <section ref={groundStageRef} className="relative flex min-h-[92vh] flex-col justify-center overflow-hidden pt-8 pb-20 sm:pt-12">
        <WaveCanvas />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left Hero Copy + Effect Color Switcher */}
            <div className="lg:col-span-6 space-y-5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e5182f] px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_24px_rgba(229,24,47,0.6)]">
                  <Radio className="h-3 w-3 animate-pulse" />
                  {liveMatches.length > 0
                    ? `${liveMatches.length} LIVE MATCHES STREAMING`
                    : `${matches.length} REAL CRICKET MATCHES SYNCED`}
                </span>
                {syncStatus && (syncStatus.activeProvider === 'cricbuzz_rapidapi' || syncStatus.syncedLiveCount > 0) && (
                  <Badge variant="verified">
                    CRICBUZZ REAL-TIME ({syncStatus.activeProvider.replace('_', ' ').toUpperCase()})
                  </Badge>
                )}
                <Badge variant="secondary">Every Ball. Every Insight. Every Fan.</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-5">
                <h1>
                  <KrikbuzzLogo variant="hero" silentMode={silentMode} />
                </h1>
                <div className="css-ball-3d hidden sm:block h-24 w-24 shrink-0" aria-hidden="true" />
              </div>

              <p className="max-w-xl text-base leading-relaxed text-[#F5F7FA]/90 sm:text-xl">
                Matches orbit the live stadium ground below — scroll down to watch them glide into the real-time match centre, click any batter or bowler for their career bio.
              </p>

              {/* Website Effect Colors Live Selector */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8]">
                  <Palette className="h-3.5 w-3.5 text-[#B8F55B]" /> Effect Colors:
                </span>
                {EFFECT_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => setEffectTheme(pal.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                      effectTheme === pal.id
                        ? 'border-white bg-white text-[#030819] shadow-lg'
                        : 'border-white/15 bg-[#090D12]/70 text-[#F5F7FA] hover:border-white/40'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.color }} />
                    {pal.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg">
                  <Link to={featuredId ? `/match/${featuredId}` : '/match'}>
                    <Activity className="h-4 w-4" />
                    Enter Live Match Centre
                  </Link>
                </Button>
                <Button asChild variant="secondary" size="lg">
                  <Link to="/voice">
                    <Mic className="h-4 w-4 text-[#B8F55B]" />
                    Krikbuzz Voice
                  </Link>
                </Button>
                {!user && (
                  <Button variant="outline" size="lg" onClick={() => setAuthModalOpen(true)}>
                    Join Predictor Arena
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-semibold text-[#F5F7FA]/85">
                <Link to="/intelligence" className="flex items-center gap-1.5 text-[#7de2ff] hover:underline">
                  <Brain className="h-3.5 w-3.5" /> AI Match Intelligence
                </Link>
                <Link to="/ask" className="flex items-center gap-1.5 text-[#B8F55B] hover:underline">
                  <Sparkles className="h-3.5 w-3.5" /> Ask the Match
                </Link>
                <Link to="/analytics" className="flex items-center gap-1.5 text-[#FFB547] hover:underline">
                  <BarChart3 className="h-3.5 w-3.5" /> 2D/3D Player Analytics
                </Link>
              </div>
            </div>

            {/* Right: 3D Perspective Aerial Cricket Ground Oval Surrounded by Live Match Capsules */}
            <div className="lg:col-span-6 relative flex items-center justify-center py-8 sm:py-12" style={{ perspective: '1000px' }}>
              <motion.div
                style={silentMode ? undefined : { scale: groundScale, rotateX: groundRotateX, opacity: groundOpacity }}
                className="relative flex h-[340px] w-[340px] sm:h-[430px] sm:w-[430px] items-center justify-center"
              >
                {/* Glowing Stadium Aura Ring */}
                <div
                  className="absolute -inset-4 rounded-full blur-2xl opacity-55"
                  style={{ background: 'radial-gradient(circle, var(--fx-primary, #00e5ff), var(--fx-secondary, #7c5cff), transparent 70%)' }}
                />

                {/* Aerial Night Cricket Ground Oval Image */}
                <div className="relative h-full w-full overflow-hidden rounded-full border-2 border-white/25 shadow-[0_0_70px_rgba(0,0,0,0.9)]">
                  <img
                    src="/images/aerial-ground.jpg"
                    alt="Aerial Night Cricket Ground Stadium"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#030819]/65 via-transparent to-[#030819]/30" />
                  <div className="absolute inset-x-0 bottom-5 text-center">
                    <span className="rounded-full border border-white/25 bg-[#030819]/80 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#B8F55B] backdrop-blur">
                      LIVE STADIUM GROUND • SCROLL TO EXPLORE
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Surrounding Live Match 1 (Top-Left Orbit -> Scrolls down & right into Matches) */}
              {orbitMatches[0] && (
                <motion.div
                  style={silentMode ? undefined : { y: orbitLeftY, x: orbitLeftX }}
                  className="absolute left-0 top-2 z-20 w-[195px] sm:w-[225px]"
                >
                  <Link to={`/match/${orbitMatches[0].id}`}>
                    <TiltGlassCard className="p-3.5 text-left">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`rounded-full px-2 py-0.5 font-bold text-white ${orbitMatches[0].status === 'LIVE' ? 'bg-[#e5182f]' : orbitMatches[0].status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-amber-600'}`}>
                          {orbitMatches[0].status}
                        </span>
                        <span className="font-mono text-[#7de2ff]">#{orbitMatches[0].lastSeq}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <img src={orbitMatches[0].teamALogo} alt={orbitMatches[0].teamAShort} className="h-6 w-6" />
                        <span className="text-xs font-bold">{orbitMatches[0].teamAShort} vs {orbitMatches[0].teamBShort}</span>
                        <img src={orbitMatches[0].teamBLogo} alt={orbitMatches[0].teamBShort} className="h-6 w-6" />
                      </div>
                      <div className="pop-z-45 mt-1 font-score text-3xl font-extrabold text-[#ffe27a] tabular-nums leading-none">
                        {orbitMatches[0].inningsSummary[orbitMatches[0].inningsSummary.length - 1]?.runs ?? 0}/
                        {orbitMatches[0].inningsSummary[orbitMatches[0].inningsSummary.length - 1]?.wickets ?? 0}
                      </div>
                    </TiltGlassCard>
                  </Link>
                </motion.div>
              )}

              {/* Surrounding Live Match 2 (Top-Right Orbit -> Scrolls down & left into Matches) */}
              {orbitMatches[1] && (
                <motion.div
                  style={silentMode ? undefined : { y: orbitRightY, x: orbitRightX }}
                  className="absolute right-0 top-10 z-20 w-[190px] sm:w-[220px]"
                >
                  <Link to={`/match/${orbitMatches[1].id}`}>
                    <TiltGlassCard className="p-3.5 text-left">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`rounded-full px-2 py-0.5 font-bold text-white ${orbitMatches[1].status === 'LIVE' ? 'bg-[#e5182f]' : orbitMatches[1].status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-amber-600'}`}>
                          {orbitMatches[1].status}
                        </span>
                        <span className="font-mono text-[#B8F55B]">#{orbitMatches[1].lastSeq}</span>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <img src={orbitMatches[1].teamALogo} alt={orbitMatches[1].teamAShort} className="h-6 w-6" />
                        <span className="text-xs font-bold">{orbitMatches[1].teamAShort} vs {orbitMatches[1].teamBShort}</span>
                        <img src={orbitMatches[1].teamBLogo} alt={orbitMatches[1].teamBShort} className="h-6 w-6" />
                      </div>
                      <div className="pop-z-45 mt-1 font-score text-3xl font-extrabold text-white tabular-nums leading-none">
                        {orbitMatches[1].inningsSummary[orbitMatches[1].inningsSummary.length - 1]?.runs ?? 0}/
                        {orbitMatches[1].inningsSummary[orbitMatches[1].inningsSummary.length - 1]?.wickets ?? 0}
                      </div>
                    </TiltGlassCard>
                  </Link>
                </motion.div>
              )}

              {/* Surrounding Live Match 3 (Bottom-Center Orbit -> Scrolls straight down into Matches) */}
              {orbitMatches[2] && (
                <motion.div
                  style={silentMode ? undefined : { y: orbitBottomY }}
                  className="absolute -bottom-2 left-1/2 z-20 w-[210px] -translate-x-1/2 sm:w-[240px]"
                >
                  <Link to={`/match/${orbitMatches[2].id}`}>
                    <TiltGlassCard className="p-3.5 text-center">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`rounded-full px-2 py-0.5 font-bold text-white ${orbitMatches[2].status === 'LIVE' ? 'bg-[#e5182f]' : orbitMatches[2].status === 'COMPLETED' ? 'bg-emerald-600' : 'bg-amber-600'}`}>
                          {orbitMatches[2].status}
                        </span>
                        <span className="font-semibold text-[#F5F7FA]">{orbitMatches[2].teamAShort} vs {orbitMatches[2].teamBShort}</span>
                        <span className="font-mono text-[#FFB547]">#{orbitMatches[2].lastSeq}</span>
                      </div>
                      <div className="pop-z-45 mt-1 font-score text-3xl font-extrabold text-[#B8F55B] tabular-nums leading-none">
                        {orbitMatches[2].inningsSummary[orbitMatches[2].inningsSummary.length - 1]?.runs ?? 0}/
                        {orbitMatches[2].inningsSummary[orbitMatches[2].inningsSummary.length - 1]?.wickets ?? 0}{' '}
                        <span className="font-mono text-[11px] font-normal text-[#94A3B8]">
                          ({orbitMatches[2].inningsSummary[orbitMatches[2].inningsSummary.length - 1]?.overs ?? '0.0'} ov)
                        </span>
                      </div>
                    </TiltGlassCard>
                  </Link>
                </motion.div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: SEPARATED INTERNATIONAL, LEAGUES (IPL) & DOMESTIC MATCHES */}
      <motion.section
        id="Matches"
        initial={silentMode ? false : { opacity: 0, y: 64 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.06 }}
        transition={{ duration: 0.65 }}
        className="mx-auto max-w-7xl rounded-[32px] border border-white/10 bg-[#050a18]/85 px-4 py-14 sm:px-8 my-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#7de2ff]">
              International • T20 Leagues • Domestic • Women &amp; WPL
            </p>
            <h2 className="font-score text-5xl sm:text-7xl font-extrabold uppercase tracking-tight gradient-shine">
              Matches
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'ALL' as const, label: 'All Cricket' },
              { id: 'INTERNATIONAL' as const, label: 'International' },
              { id: 'LEAGUE' as const, label: 'Leagues (BBL / IPL)' },
              { id: 'DOMESTIC' as const, label: 'Domestic' },
              { id: 'WOMEN' as const, label: 'Women & WPL' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedCategory(tab.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  selectedCategory === tab.id
                    ? 'bg-[#B8F55B] text-[#090D12]'
                    : 'border border-white/15 bg-white/5 text-[#94A3B8] hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
            <Link
              to="/matches"
              className="rounded-full border border-[#7de2ff]/40 bg-[#7de2ff]/10 px-4 py-1.5 text-xs font-bold text-[#7de2ff] hover:bg-[#7de2ff]/20 transition"
            >
              All Schedules &amp; Series →
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-8">
            {matchesLoading ? (
              <div className="grid gap-5 sm:grid-cols-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-52 rounded-3xl" />)}
              </div>
            ) : (
              <>
                {(selectedCategory === 'ALL' || selectedCategory === 'INTERNATIONAL') && liveInternationalMatches.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#7de2ff]">
                      <Globe className="h-4 w-4" /> Live International Matches (National Emblems)
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {liveInternationalMatches.map((m, idx) => {
                        const inn = m.inningsSummary[m.inningsSummary.length - 1];
                        const isLead = idx === 0;
                        return (
                          <Link key={m.id} to={`/match/${m.id}`} className={isLead ? 'sm:col-span-2 block' : 'block'}>
                            <TiltGlassCard className="p-6 text-center">
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded-full bg-[#e5182f] px-3 py-0.5 text-[11px] font-bold uppercase text-white">
                                    {m.status}
                                  </span>
                                  <span className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#B8F55B]">
                                    {m.id === 'demo' ? 'DEMO 3s SIM' : 'CRICBUZZ LIVE'}
                                  </span>
                                </div>
                                <span className="font-mono text-xs text-[#7de2ff]">{m.series}</span>
                                <span className="font-mono text-xs text-[#94A3B8]">#{m.lastSeq}</span>
                              </div>
                              <MatchIdentityHeader
                                category={m.category}
                                leagueBadge={m.leagueBadge}
                                teamAName={m.teamAName}
                                teamAShort={m.teamAShort}
                                teamALogo={m.teamALogo}
                                teamBName={m.teamBName}
                                teamBShort={m.teamBShort}
                                teamBLogo={m.teamBLogo}
                                compact={!isLead}
                              />
                              <div className={`pop-z-45 my-3 font-score font-extrabold tracking-tight text-[#ffe27a] tabular-nums leading-none ${isLead ? 'text-7xl sm:text-8xl' : 'text-5xl'}`}>
                                {inn ? (
                                  <>
                                    <NumberTicker value={inn.runs} />
                                    <span className="text-3xl text-white/85">/<NumberTicker value={inn.wickets} /></span>
                                  </>
                                ) : (
                                  '0/0'
                                )}
                              </div>
                              <p className="font-mono text-xs text-[#F5F7FA]/85">
                                {inn
                                  ? inn.overs !== '0.0'
                                    ? `${inn.overs} overs • CRR ${inn.runRate}`
                                    : `${m.venue} • Cricbuzz Live`
                                  : m.venue}
                              </p>
                              {isLead && m.id === featuredId && demoRecent.length > 0 && (
                                <div className="mt-4 flex flex-wrap justify-center gap-2">
                                  {demoRecent.slice(0, 6).map((b) => (
                                    <span key={b.seq} className={`animate-chip-pop flex h-8 w-8 items-center justify-center rounded-full border font-mono text-xs ${chipClass(b)}`}>
                                      {b.badge ?? (b.wicket ? 'W' : b.runs)}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </TiltGlassCard>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(selectedCategory === 'ALL' || selectedCategory === 'LEAGUE') && liveLeagueMatches.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#FFB547]">
                      <Trophy className="h-4 w-4" /> Live T20 Leagues (BBL / IPL / SA20 / ILT20)
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {liveLeagueMatches.map((m) => {
                        const inn = m.inningsSummary[m.inningsSummary.length - 1];
                        return (
                          <Link key={m.id} to={`/match/${m.id}`} className="block">
                            <TiltGlassCard className="p-5 text-center">
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <span className="rounded-full bg-[#e5182f] px-3 py-0.5 text-[11px] font-bold uppercase text-white">
                                  {m.status}
                                </span>
                                <span className="font-mono text-xs text-[#FFB547]">{m.series}</span>
                              </div>
                              <MatchIdentityHeader
                                category={m.category}
                                leagueBadge={m.leagueBadge}
                                teamAName={m.teamAName}
                                teamAShort={m.teamAShort}
                                teamALogo={m.teamALogo}
                                teamBName={m.teamBName}
                                teamBShort={m.teamBShort}
                                teamBLogo={m.teamBLogo}
                                compact
                              />
                              <div className="pop-z-45 my-3 font-score text-5xl font-extrabold text-[#ffe27a] tabular-nums leading-none">
                                {inn ? `${inn.runs}/${inn.wickets}` : '0/0'}
                              </div>
                              <p className="font-mono text-xs text-[#94A3B8]">
                                {inn
                                  ? inn.overs !== '0.0'
                                    ? `${inn.overs} ov • CRR ${inn.runRate}`
                                    : `${m.venue} • External Live Score`
                                  : m.venue}
                              </p>
                            </TiltGlassCard>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(selectedCategory === 'ALL' || selectedCategory === 'DOMESTIC') && liveDomesticMatches.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-300">
                      <Sparkles className="h-4 w-4" /> Live Domestic Cricket
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {liveDomesticMatches.map((m) => {
                        const inn = m.inningsSummary[m.inningsSummary.length - 1];
                        return (
                          <Link key={m.id} to={`/match/${m.id}`} className="sm:col-span-2 block">
                            <TiltGlassCard className="p-5 text-center">
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <span className="rounded-full bg-[#e5182f] px-3 py-0.5 text-[11px] font-bold uppercase text-white">
                                  {m.status}
                                </span>
                                <span className="font-mono text-xs text-emerald-300">{m.series}</span>
                                <span className="font-mono text-xs text-[#94A3B8]">#{m.lastSeq}</span>
                              </div>
                              <MatchIdentityHeader
                                category={m.category}
                                leagueBadge={m.leagueBadge}
                                teamAName={m.teamAName}
                                teamAShort={m.teamAShort}
                                teamALogo={m.teamALogo}
                                teamBName={m.teamBName}
                                teamBShort={m.teamBShort}
                                teamBLogo={m.teamBLogo}
                              />
                              <div className="pop-z-45 my-3 font-score text-5xl font-extrabold text-[#B8F55B] tabular-nums leading-none">
                                {inn ? `${inn.runs}/${inn.wickets}` : '0/0'}
                              </div>
                              <p className="font-mono text-xs text-[#94A3B8]">
                                {inn ? `${inn.overs} overs • CRR ${inn.runRate} • ${m.venue}` : m.venue}
                              </p>
                            </TiltGlassCard>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {(selectedCategory === 'ALL' || selectedCategory === 'WOMEN') && liveWomenMatches.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-pink-300">
                      <Sparkles className="h-4 w-4" /> Live Women&apos;s Cricket &amp; WPL
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      {liveWomenMatches.map((m) => {
                        const inn = m.inningsSummary[m.inningsSummary.length - 1];
                        return (
                          <Link key={m.id} to={`/match/${m.id}`} className="block">
                            <TiltGlassCard className="p-5 text-center">
                              <div className="flex items-center justify-between gap-2 mb-3">
                                <span className="rounded-full bg-[#e5182f] px-3 py-0.5 text-[11px] font-bold uppercase text-white">
                                  {m.status}
                                </span>
                                <span className="font-mono text-xs text-pink-300">{m.series}</span>
                              </div>
                              <MatchIdentityHeader
                                category={m.category}
                                leagueBadge={m.leagueBadge}
                                teamAName={m.teamAName}
                                teamAShort={m.teamAShort}
                                teamALogo={m.teamALogo}
                                teamBName={m.teamBName}
                                teamBShort={m.teamBShort}
                                teamBLogo={m.teamBLogo}
                                compact
                              />
                              <div className="pop-z-45 my-3 font-score text-5xl font-extrabold text-[#ffe27a] tabular-nums leading-none">
                                {inn ? `${inn.runs}/${inn.wickets}` : '0/0'}
                              </div>
                              <p className="font-mono text-xs text-[#94A3B8]">
                                {inn ? `${inn.overs} ov • CRR ${inn.runRate}` : m.venue}
                              </p>
                            </TiltGlassCard>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {liveMatches.length === 0 && (
                  <div className="rounded-2xl border border-white/10 bg-[#111821]/75 p-5 text-sm text-[#94A3B8]">
                    No match is currently in play. Showing the <strong className="text-[#F5F7FA]">next scheduled matches</strong> below — check the Matches page for all completed results and full schedules.
                  </div>
                )}

                {upcomingMatches.length > 0 && (
                  <div className="space-y-4 border-t border-white/10 pt-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-sm font-bold uppercase tracking-wider text-[#FFB547]">
                        Next Matches (Upcoming)
                      </div>
                      <Link to="/matches" className="text-xs font-semibold text-[#7de2ff] hover:underline">
                        View All Upcoming &amp; Completed Matches →
                      </Link>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      {upcomingMatches.map((m) => (
                        <Link key={m.id} to={`/match/${m.id}`} className="block">
                          <TiltGlassCard className="p-5 text-center">
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <span className="rounded-full bg-[#FFB547]/20 px-3 py-0.5 text-[11px] font-bold uppercase text-[#FFB547]">
                                UPCOMING
                              </span>
                              <span className="font-mono text-xs text-[#94A3B8] truncate">{m.series}</span>
                            </div>
                            <MatchIdentityHeader
                              category={m.category}
                              leagueBadge={m.leagueBadge}
                              teamAName={m.teamAName}
                              teamAShort={m.teamAShort}
                              teamALogo={m.teamALogo}
                              teamBName={m.teamBName}
                              teamBShort={m.teamBShort}
                              teamBLogo={m.teamBLogo}
                              compact
                            />
                            <p className="mt-3 font-mono text-xs text-[#7de2ff]">
                              Starts {new Date(m.scheduledAt).toLocaleString()} • {m.venue}
                            </p>
                          </TiltGlassCard>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111821]/80 px-5 py-4">
                  <div className="text-xs text-[#94A3B8]">
                    Home shows only <strong className="text-[#F5F7FA]">playing</strong> and <strong className="text-[#F5F7FA]">next</strong> matches. All completed results, full schedules, Women &amp; WPL, and series points tables are in the Matches page.
                  </div>
                  <Button asChild size="sm" variant="secondary">
                    <Link to="/matches">Open All Matches &amp; Series →</Link>
                  </Button>
                </div>
              </>
            )}
          </div>

          <div className="space-y-6 lg:col-span-4">
            <MatchScheduleStrip match={demoMatch} />
            <MatchdayArcWidget matches={matches} teamASupportPct={teamASupport} teamBSupportPct={teamBSupport} />
            <CricketBallBat3D ball={demoRecent[0]} compact />
            <Stumps3DStage ball={demoRecent[0]} />
          </div>
        </div>
      </motion.section>

      {/* SECTION 2: LIVE SCORECARD TABLE (Click ANY batter or bowler for Career Bio!) */}
      <motion.section
        id="Scorecard"
        initial={silentMode ? false : { opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.6 }}
        className="mx-auto max-w-7xl rounded-[32px] border border-white/10 bg-[#0b0718]/85 px-4 py-14 sm:px-8 my-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#ff3d9a]">
              Verified Database Scorecard • Click any player for Career Bio
            </p>
            <h2 className="font-score text-5xl sm:text-7xl font-extrabold uppercase tracking-tight gradient-shine">
              Scorecard
            </h2>
          </div>
          <Link to={featuredId ? `/match/${featuredId}` : '/match'} className="text-sm font-semibold text-[#7de2ff] hover:underline">
            Full Match Scorecard →
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <TiltGlassCard className="p-6">
            <h3 className="mb-3 font-display text-base font-bold text-[#B8F55B]">Batting (Click player for Career Bio)</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-[#0d1428] text-[#7de2ff]">Batter</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">R</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">B</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">4s</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">6s</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">SR</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(demoScore?.batters ?? []).map((b) => (
                  <TableRow
                    key={b.name}
                    onClick={() => openPlayerBio({ name: b.name, liveBatter: b })}
                    className="cursor-pointer hover:bg-[#B8F55B]/15"
                  >
                    <TableCell className="sticky left-0 z-10 bg-[#0d1428] font-semibold text-white whitespace-nowrap">
                      <span className="underline decoration-[#B8F55B]/45 underline-offset-4">{b.name}</span>{' '}
                      {!b.isOut && <span className="text-[#B8F55B]">*</span>}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-[#ffe27a] tabular-nums">{b.runs}</TableCell>
                    <TableCell className="text-right font-mono text-[#94A3B8] tabular-nums">{b.balls}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{b.fours}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{b.sixes}</TableCell>
                    <TableCell className="text-right font-mono text-[#B8F55B] tabular-nums">{b.strikeRate}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TiltGlassCard>

          <TiltGlassCard className="p-6">
            <h3 className="mb-3 font-display text-base font-bold text-[#FFB547]">Bowling (Click bowler for Career Bio)</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-[#0d1428] text-[#7de2ff]">Bowler</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">O</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">R</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">W</TableHead>
                  <TableHead className="text-right text-[#7de2ff]">Econ</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(demoScore?.bowlers ?? []).map((bw) => (
                  <TableRow
                    key={bw.name}
                    onClick={() => openPlayerBio({ name: bw.name, liveBowler: bw })}
                    className="cursor-pointer hover:bg-[#7de2ff]/15"
                  >
                    <TableCell className="sticky left-0 z-10 bg-[#0d1428] font-semibold text-white whitespace-nowrap">
                      <span className="underline decoration-[#7de2ff]/45 underline-offset-4">{bw.name}</span>
                    </TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{bw.overs}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{bw.runsConceded}</TableCell>
                    <TableCell className="text-right font-mono font-bold text-red-400 tabular-nums">{bw.wickets}</TableCell>
                    <TableCell className="text-right font-mono text-[#B8F55B] tabular-nums">{bw.economy}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TiltGlassCard>
        </div>
      </motion.section>

      {/* SECTION 3: STAR PLAYERS (KOHLI & ROHIT — Clickable Career Bio!) */}
      <motion.section
        id="Players"
        initial={silentMode ? false : { opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.6 }}
        className="mx-auto max-w-7xl rounded-[32px] border border-white/10 bg-[#050a18]/85 px-4 py-14 sm:px-8 my-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B8F55B]">
              Star Batters • Click Cards for Full Career Bio
            </p>
            <h2 className="font-score text-5xl sm:text-7xl font-extrabold uppercase tracking-tight gradient-shine">
              Players
            </h2>
          </div>
          <Link to="/analytics" className="text-sm font-semibold text-[#B8F55B] hover:underline">
            Explore 2D/3D Analytics →
          </Link>
        </div>

        <StarDuoSpotlight batters={demoScore?.batters ?? []} />
      </motion.section>

      {/* SECTION 4: PREDICTOR ARENA & SERIES POINTS TABLES LINK (Main page keeps NO mixed Points Table!) */}
      <motion.section
        id="Predictors"
        initial={silentMode ? false : { opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: 0.6 }}
        className="mx-auto max-w-7xl rounded-[32px] border border-white/10 bg-[#0b0718]/85 px-4 py-14 sm:px-8 my-6"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FFB547]">
              Predictor Arena &amp; Fan Stadium
            </p>
            <h2 className="font-score text-5xl sm:text-7xl font-extrabold uppercase tracking-tight gradient-shine">
              Predictors
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/matches" className="text-sm font-semibold text-[#7de2ff] hover:underline">
              League &amp; World Cup Points Tables →
            </Link>
            <Link to="/predictor" className="text-sm font-semibold text-[#FFB547] hover:underline">
              Play Over Predictor →
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <TiltGlassCard className="p-6 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-[#7de2ff]">
                  Separate Points Tables per League &amp; World Cup
                </h3>
                <Badge variant="amber">NO BILATERAL TABLES</Badge>
              </div>
              <p className="text-sm text-[#94A3B8]">
                Every league (BBL, IPL, WPL, SA20, ILT20) and ICC World Cup / multi-team tournament has its own official Cricbuzz points table inside its dedicated Series page. Bilateral tours (like India vs Sri Lanka) show all Completed, Live, and Upcoming matches on one tour page without a points table.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild size="sm">
                <Link to="/matches">
                  <Trophy className="h-3.5 w-3.5" /> Browse All Series &amp; Tables
                </Link>
              </Button>
              <Button asChild size="sm" variant="secondary">
                <Link to="/series/11913">IND vs SL Tour Page</Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/series/12731">BBL Points Table</Link>
              </Button>
            </div>
          </TiltGlassCard>

          <TiltGlassCard className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#B8F55B]">
                <Trophy className="h-5 w-5 text-[#FFB547]" /> Top Predictors
              </h3>
              <Link to="/stadium" className="text-xs text-[#7de2ff] hover:underline flex items-center gap-1">
                <MessageSquare className="h-3.5 w-3.5" /> Fan Stadium
              </Link>
            </div>
            {(lbData?.leaderboard ?? []).slice(0, 4).map((entry) => (
              <div key={entry.userId} className="flex items-center justify-between rounded-xl bg-[#030819]/75 px-3.5 py-2.5 border border-white/10">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-[#B8F55B]">#{entry.rank}</span>
                  <span className="text-sm font-semibold">{entry.name}</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-[#FFB547] flex items-center gap-1"><Flame className="h-3 w-3" /> {entry.currentStreak}</span>
                  <span className="font-mono font-bold text-[#ffe27a]">{entry.totalPoints} pts</span>
                </div>
              </div>
            ))}
            {(chatData?.messages ?? []).slice(-1).map((msg) => (
              <div key={msg.id} className="rounded-xl bg-[#030819]/85 p-3 text-xs border border-white/10">
                <span className="font-semibold text-[#7de2ff]">{msg.user.name}: </span>
                <span className="text-[#F5F7FA]">{msg.text}</span>
              </div>
            ))}
          </TiltGlassCard>
        </div>
      </motion.section>

      {/* SECTION 5: ARCHITECTURAL ACCORDION */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#FFB547]">Engineering Core</p>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
              Built for <span className="text-[#B8F55B]">Sub-Second</span> Cricket
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link to="/evaluation">
                Evaluation Checklist &amp; Proof
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/ask">
                <Sparkles className="h-4 w-4 text-[#B8F55B]" /> Ask the Match AI
              </Link>
            </Button>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#111821]/85 px-6 py-2 backdrop-blur">
          <Accordion type="single" collapsible defaultValue="001">
            {[
              {
                num: '001',
                title: 'Match Memory — Zero Missed Balls on Reconnect',
                body: 'Every client tracks its last processed sequence number. On reconnect, the WebSocket hub replays missed deliveries in ascending order while buffering concurrent live events so transitions never drop or duplicate a ball.',
              },
              {
                num: '002',
                title: 'Krikbuzz Voice & Grandparent Simple Mode',
                body: 'Supports Telugu, Hindi, English, Tamil, Kannada, and Hinglish with one-tap voice input, interruptible speech, and Grandparent Mode for large contrast text and jargon-free spoken updates.',
              },
              {
                num: '003',
                title: '100% Grounded Ask-the-Match Architecture',
                body: 'Questions route strictly to parameterized Prisma query tools rather than unguarded LLM memory, refusing to fabricate numbers whenever verified match data is absent.',
              },
              {
                num: '004',
                title: 'AI-Moderated Fan Stadium & Over Predictor Arena',
                body: 'Backend enforces 5 messages / 10 seconds rate limiting and rejects abusive content with HTTP 422 before broadcast. Over predictions lock strictly when the over begins.',
              },
            ].map((item) => (
              <AccordionItem key={item.num} value={item.num}>
                <AccordionTrigger className="text-base sm:text-xl font-display">
                  <div className="flex items-center gap-6 sm:gap-12">
                    <span className="font-mono text-xs sm:text-sm text-[#94A3B8]">{item.num}</span>
                    <span>{item.title}</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="pl-12 sm:pl-20 text-sm sm:text-base leading-relaxed text-[#94A3B8]">
                  {item.body}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>
    </div>
  );
}

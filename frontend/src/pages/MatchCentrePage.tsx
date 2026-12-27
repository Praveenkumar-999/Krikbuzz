import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Activity,
  AlertCircle,
  Bell,
  Brain,
  ChevronRight,
  HelpCircle,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useVoiceAssistant } from '@/hooks/useVoiceAssistant';
import { useActiveMatch } from '@/hooks/useActiveMatch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer } from '@/components/ui/chart';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NumberTicker } from '@/components/magicui/number-ticker';
import { AerialFieldRadar } from '@/components/AerialFieldRadar';
import { CricketBallBat3D } from '@/components/CricketBallBat3D';
import { RunBreakdown3DBars, WagonWheel3D } from '@/components/Analytics3DCharts';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import { MatchIdentityHeader } from '@/components/MatchIdentityHeader';
import { Stumps3DStage } from '@/components/Stumps3DStage';
import type { BallRecord, MatchCentrePayload } from '@/types/cricket';

/**
 * Round ball chip styling matching exact colour scheme:
 * 4 -> Blue (#1677ff), 6 -> Purple (#8b3dff), W -> Red (#e5182f), WD/NB -> Amber
 */
function getRoundBallChipClass(ball: BallRecord): string {
  if (ball.wicket) return 'bg-[#e5182f] text-white border-red-300 font-bold shadow-[0_0_12px_rgba(229,24,47,0.45)]';
  if (ball.runs === 6) return 'bg-[#8b3dff] text-white border-purple-300 font-bold shadow-[0_0_12px_rgba(139,61,255,0.45)]';
  if (ball.runs === 4) return 'bg-[#1677ff] text-white border-blue-300 font-bold shadow-[0_0_12px_rgba(22,119,255,0.45)]';
  if (ball.extraType === 'wide' || ball.extraType === 'no_ball')
    return 'bg-[#FFB547] text-[#090D12] border-[#FFB547] font-bold';
  if (ball.extraType === 'bye' || ball.extraType === 'leg_bye')
    return 'bg-slate-600 text-white border-slate-400 font-semibold';
  if (ball.runs === 0) return 'bg-white/15 text-[#94A3B8] border-white/20';
  return 'bg-white/20 text-[#F5F7FA] border-white/25 font-semibold';
}

export function MatchCentrePage() {
  const { id: routeId } = useParams<{ id?: string }>();
  const { matchId: resolvedMatchId } = useActiveMatch(routeId);
  const id = routeId && routeId !== 'demo' ? routeId : resolvedMatchId;
  const {
    silentMode,
    setSilentMode,
    radioEnabled,
    setRadioEnabled,
    radioSpeed,
    setRadioSpeed,
    voiceAlerts,
    setVoiceAlerts,
    uiLang,
    openPlayerBio,
  } = useApp();

  const [explainModal, setExplainModal] = useState<{
    open: boolean;
    loading: boolean;
    data: {
      seq: number;
      overBall: string;
      batsman: string;
      bowler: string;
      badge: string;
      explanation: string;
      provider: string;
    } | null;
  }>({ open: false, loading: false, data: null });

  const [pushEnabled, setPushEnabled] = useState(false);
  const { announceLiveBall, stopSpeaking } = useVoiceAssistant(id);
  const announcedSeqsRef = useRef<Set<number>>(new Set());

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['match-centre', id],
    queryFn: () => apiRequest<MatchCentrePayload>(`/api/matches/${id}`),
    refetchInterval: silentMode ? 20000 : 12000,
  });

  const socket = useMatchSocket({
    matchId: id,
    initialSeq: data?.match.lastSeq ?? 0,
    silentMode,
    onLiveBall: (ball) => {
      if (!announcedSeqsRef.current.has(ball.seq)) {
        announcedSeqsRef.current.add(ball.seq);
        if (radioEnabled || (voiceAlerts.wickets && ball.wicket) || (voiceAlerts.boundaries && ball.runs >= 4)) {
          announceLiveBall(ball, voiceAlerts, radioEnabled);
        }
        if (pushEnabled && ball.wicket && 'Notification' in window && Notification.permission === 'granted') {
          new Notification(`WICKET! ${data?.match.title ?? 'Krikbuzz Live'}`, {
            body: `${ball.dismissedPlayer ?? ball.batsman} (${ball.dismissalType}) — ${ball.bowler}`,
          });
        }
      }
    },
  });

  useEffect(() => {
    if (!radioEnabled) {
      stopSpeaking();
    }
  }, [radioEnabled, stopSpeaking]);

  const handleExplainBall = async (seq: number) => {
    setExplainModal({ open: true, loading: true, data: null });
    try {
      const res = await apiRequest<{
        seq: number;
        overBall: string;
        batsman: string;
        bowler: string;
        badge: string;
        explanation: string;
        provider: string;
      }>(`/api/matches/${id}/explain-ball`, {
        method: 'POST',
        body: JSON.stringify({ seq, language: uiLang }),
      });
      setExplainModal({ open: true, loading: false, data: res });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to explain delivery');
      setExplainModal({ open: false, loading: false, data: null });
    }
  };

  const togglePushAlerts = async () => {
    if (!('Notification' in window)) {
      toast.error('Browser notifications are not supported on this device');
      return;
    }
    if (!pushEnabled) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        setPushEnabled(true);
        toast.success('Wicket push notifications enabled!');
      } else {
        toast.error('Notification permission denied');
      }
    } else {
      setPushEnabled(false);
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-28 pb-24 sm:px-6">
        <Skeleton className="h-52 w-full rounded-3xl" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2 rounded-2xl" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-32 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-red-400" />
        <h2 className="mt-4 font-display text-2xl font-bold">Unable to load match data</h2>
        <p className="mt-2 text-sm text-[#94A3B8]">Please verify the backend connection and try again.</p>
        <Button onClick={() => void refetch()} className="mt-6">
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </div>
    );
  }

  const { match, activeInningsState, scorecards = [], whatChanged, capsule } = data;
  const recentDeliveries = data.recentDeliveries ?? [];
  const activeCard = scorecards[scorecards.length - 1];
  const inn1Card = scorecards[0];
  const inn2Card = scorecards[1];
  const latestBall = recentDeliveries[0];

  const striker = activeCard?.batters.find((b) => b.name === activeInningsState?.strikerName);
  const nonStriker = activeCard?.batters.find((b) => b.name === activeInningsState?.nonStrikerName);
  const currentBowler = activeCard?.bowlers.find((b) => b.name === activeInningsState?.currentBowler);

  // Merge both innings by overNumber for dual-team Manhattan / Worm / Run Rate comparison
  const maxOverLen = Math.max(inn1Card?.overSummaries.length ?? 0, inn2Card?.overSummaries.length ?? 0);
  const comparisonData = Array.from({ length: maxOverLen }, (_, idx) => {
    const o1 = inn1Card?.overSummaries[idx];
    const o2 = inn2Card?.overSummaries[idx];
    return {
      overLabel: `Ov ${idx + 1}`,
      teamARuns: o1?.runs ?? null,
      teamBRuns: o2?.runs ?? null,
      teamACum: o1?.cumulativeRuns ?? null,
      teamBCum: o2?.cumulativeRuns ?? null,
      teamARR: o1?.runRate ?? null,
      teamBRR: o2?.runRate ?? null,
    };
  });

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      {/* CONNECTION & MATCH MEMORY STATUS BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#111821] px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          {socket.status === 'live' && (
            <Badge variant="live">
              <Radio className="h-3 w-3 animate-pulse" />
              LIVE
            </Badge>
          )}
          {socket.status === 'catching_up' && (
            <Badge variant="amber">
              <RefreshCw className="h-3 w-3 animate-spin" />
              REPLAYING ({socket.catchupReplayedCount}/{socket.catchupTargetCount})
            </Badge>
          )}
          {(socket.status === 'reconnecting' || socket.status === 'connecting') && (
            <Badge variant="amber">RECONNECTING...</Badge>
          )}
          {socket.status === 'offline_simulated' && (
            <Badge variant="live">OFFLINE SIMULATION</Badge>
          )}
          <span className="font-mono text-xs text-[#94A3B8]">
            Seq <strong className="text-[#F5F7FA]">#{socket.lastSeq}</strong> • {socket.connectedFans} fan{socket.connectedFans === 1 ? '' : 's'} online
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={socket.simulatedOffline ? 'default' : 'secondary'}
            size="sm"
            onClick={socket.toggleSimulatedOffline}
          >
            {socket.simulatedOffline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {socket.simulatedOffline ? 'Reconnect & Catch Up' : 'Test Match Memory Offline'}
          </Button>
          <Button variant="secondary" size="sm" onClick={togglePushAlerts}>
            <Bell className={`h-3.5 w-3.5 ${pushEnabled ? 'text-[#B8F55B]' : ''}`} />
            {pushEnabled ? 'Alerts ON' : 'Wicket Alerts'}
          </Button>
          <button
            type="button"
            onClick={() => setSilentMode(!silentMode)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              silentMode ? 'border-[#FFB547] bg-[#FFB547]/15 text-[#FFB547]' : 'border-white/10 text-[#94A3B8]'
            }`}
          >
            {silentMode ? 'Silent Stadium: ON' : 'Silent Mode'}
          </button>
        </div>
      </div>

      {/* Catch-up Progress & Recovered Capsule */}
      {socket.status === 'catching_up' && (
        <div className="rounded-2xl border border-[#FFB547]/40 bg-[#FFB547]/10 p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[#FFB547]">
            <span>Match Memory Catch-Up Replay in Ascending Order...</span>
            <span>{socket.catchupProgress}%</span>
          </div>
          <Progress value={socket.catchupProgress} />
        </div>
      )}

      {socket.catchupBanner && (
        <div className="flex items-start justify-between gap-4 rounded-2xl border border-[#B8F55B]/40 bg-[#B8F55B]/10 p-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#B8F55B]">
              <Sparkles className="h-4 w-4" /> Match Memory Recovered
            </div>
            <p className="text-sm font-medium text-[#F5F7FA]">{socket.catchupBanner.summaryText}</p>
          </div>
          <button
            type="button"
            onClick={socket.dismissCatchupBanner}
            aria-label="Dismiss catch-up capsule"
            className="rounded-full p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* MAIN SCOREBOARD HERO CARD (3D Tilt Glass + Stadium Floodlights) */}
      <TiltGlassCard className="relative overflow-hidden bg-[#090D12]/80 p-6">
        <img
          src="/images/hero-stadium.jpg"
          alt="Stadium Floodlights"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#151F29]/90 via-[#111821]/85 to-[#090D12]/95" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            {match.seriesId ? (
              <Link
                to={`/series/${match.seriesId}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#B8F55B] hover:underline"
              >
                {match.series} <ChevronRight className="h-3 w-3" />
              </Link>
            ) : (
              <p className="text-xs font-medium text-[#B8F55B]">{match.series}</p>
            )}
            <h1 className="font-display text-2xl font-bold sm:text-3xl">{match.title}</h1>
            <p className="text-xs text-[#94A3B8]">{match.venue} • Innings {match.currentInnings}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <Link to="/intelligence">
                <Brain className="h-3.5 w-3.5 text-[#7de2ff]" /> AI Intel
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to="/ask">
                <Sparkles className="h-3.5 w-3.5 text-[#B8F55B]" /> Ask Match
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to="/analytics">
                <Activity className="h-3.5 w-3.5 text-[#B8F55B]" /> Analytics
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to="/predictor">
                <Trophy className="h-3.5 w-3.5 text-[#FFB547]" /> Predict Over
              </Link>
            </Button>
          </div>
        </div>

        {/* League Logo Effect or Dual National Emblems */}
        <div className="mt-5 flex justify-center sm:justify-start">
          <MatchIdentityHeader
            category={match.category}
            leagueBadge={match.leagueBadge}
            teamAName={match.teamAName}
            teamAShort={match.teamAShort}
            teamALogo={match.teamALogo}
            teamBName={match.teamBName}
            teamBShort={match.teamBShort}
            teamBLogo={match.teamBLogo}
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-12 lg:items-center">
          {/* Giant White Barlow Condensed Score + NumberTicker */}
          <div className="lg:col-span-5 flex items-center gap-4">
            <div className="css-ball-3d hidden sm:block h-14 w-14 shrink-0" aria-hidden="true" />
            <img
              src={activeCard?.battingTeam === match.teamAName ? match.teamALogo : match.teamBLogo}
              alt={activeCard?.battingTeam ?? match.teamAName}
              className="h-16 w-16 rounded-2xl border border-white/10 bg-[#090D12] p-2"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-bold text-[#F5F7FA]">
                  {activeCard?.battingTeam ?? match.teamAName}
                </span>
                <Badge variant="live" className="text-[10px]">LIVE</Badge>
              </div>
              <div className="pop-z-45 font-score text-6xl sm:text-7xl font-extrabold tracking-tight tabular-nums text-[#ffe27a] leading-none my-1">
                {activeCard ? (
                  <>
                    <NumberTicker value={activeCard.runs} />/<NumberTicker value={activeCard.wickets} />
                  </>
                ) : (
                  '0/0'
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-3 font-mono text-xs text-[#94A3B8]">
                <span>Overs: <strong className="text-[#F5F7FA]">{activeCard?.overs ?? '0.0'}</strong></span>
                <span>CRR: <strong className="text-[#B8F55B]">{activeCard?.runRate ?? 0}</strong></span>
                {match.target && (
                  <span>
                    Target: <strong className="text-[#FFB547]">{match.target}</strong>
                    {whatChanged?.requiredRunRate ? ` (RRR ${whatChanged.requiredRunRate})` : ''}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Current Batters & Bowler (Click any player to open Career Bio) */}
          <div className="lg:col-span-7 grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                activeInningsState?.strikerName &&
                openPlayerBio({ name: activeInningsState.strikerName, liveBatter: striker })
              }
              className="rounded-2xl border border-white/10 bg-[#090D12]/70 p-3.5 text-left transition hover:border-[#B8F55B]/60"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#B8F55B]">
                <span>Striker *</span>
                <span className="text-[10px] text-[#94A3B8]">Bio →</span>
              </div>
              <div className="mt-1 font-display text-base font-bold truncate underline decoration-[#B8F55B]/40 underline-offset-4">
                {activeInningsState?.strikerName ?? '—'}
              </div>
              <div className="mt-1 font-score text-3xl font-bold tabular-nums text-white">
                <NumberTicker value={striker?.runs ?? 0} />{' '}
                <span className="font-mono text-xs font-normal text-[#94A3B8]">({striker?.balls ?? 0})</span>
              </div>
              <div className="mt-1 text-[11px] text-[#94A3B8]">
                {striker?.fours ?? 0}×4 • {striker?.sixes ?? 0}×6 • SR {striker?.strikeRate ?? 0}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                activeInningsState?.nonStrikerName &&
                openPlayerBio({ name: activeInningsState.nonStrikerName, liveBatter: nonStriker })
              }
              className="rounded-2xl border border-white/10 bg-[#090D12]/70 p-3.5 text-left transition hover:border-[#7de2ff]/60"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                <span>Non-Striker</span>
                <span className="text-[10px]">Bio →</span>
              </div>
              <div className="mt-1 font-display text-base font-bold truncate underline decoration-white/25 underline-offset-4">
                {activeInningsState?.nonStrikerName ?? '—'}
              </div>
              <div className="mt-1 font-score text-3xl font-bold tabular-nums text-white">
                <NumberTicker value={nonStriker?.runs ?? 0} />{' '}
                <span className="font-mono text-xs font-normal text-[#94A3B8]">({nonStriker?.balls ?? 0})</span>
              </div>
              <div className="mt-1 text-[11px] text-[#94A3B8]">
                {nonStriker?.fours ?? 0}×4 • {nonStriker?.sixes ?? 0}×6 • SR {nonStriker?.strikeRate ?? 0}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                activeInningsState?.currentBowler &&
                openPlayerBio({ name: activeInningsState.currentBowler, liveBowler: currentBowler })
              }
              className="rounded-2xl border border-white/10 bg-[#090D12]/70 p-3.5 text-left transition hover:border-[#FFB547]/60"
            >
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[#FFB547]">
                <span>Bowler</span>
                <span className="text-[10px] text-[#94A3B8]">Bio →</span>
              </div>
              <div className="mt-1 font-display text-base font-bold truncate underline decoration-[#FFB547]/40 underline-offset-4">
                {activeInningsState?.currentBowler ?? '—'}
              </div>
              <div className="mt-1 font-score text-3xl font-bold tabular-nums text-white">
                {currentBowler?.wickets ?? 0}-{currentBowler?.runsConceded ?? 0}{' '}
                <span className="font-mono text-xs font-normal text-[#94A3B8]">({currentBowler?.overs ?? '0.0'})</span>
              </div>
              <div className="mt-1 text-[11px] text-[#94A3B8]">
                Econ {currentBowler?.economy ?? 0} • Dot {currentBowler?.dotBallPct ?? 0}%
              </div>
            </button>
          </div>
        </div>

        {/* Round Ball Chips Strip (4 Blue, 6 Purple, W Red) */}
        <div className="mt-6 border-t border-white/10 pt-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#94A3B8]">RECENT BALL CHIPS (4 Blue • 6 Purple • W Red — click to explain)</span>
            <span className="text-[#B8F55B]">Partnership: {activeCard?.currentPartnership?.runs ?? 0} ({activeCard?.currentPartnership?.balls ?? 0}b)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentDeliveries.slice(0, 18).map((b) => (
              <button
                key={b.seq}
                type="button"
                onClick={() => void handleExplainBall(b.seq)}
                title={`Over ${b.over}.${b.ball} — Click to explain this delivery`}
                className={`animate-chip-pop flex h-9 w-9 items-center justify-center rounded-full border font-mono text-xs transition hover:scale-110 ${getRoundBallChipClass(b)}`}
              >
                {b.badge ?? (b.wicket ? 'W' : b.runs)}
              </button>
            ))}
          </div>
        </div>
        </div>
      </TiltGlassCard>

      {/* LIVE AI RADIO COMMENTARY BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#151F29] px-5 py-3.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRadioEnabled(!radioEnabled)}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
              radioEnabled ? 'bg-[#B8F55B] text-[#090D12]' : 'bg-[#090D12] text-[#F5F7FA] border border-white/15'
            }`}
            aria-label={radioEnabled ? 'Pause Live AI Radio' : 'Start Live AI Radio'}
          >
            {radioEnabled ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              {radioEnabled ? <Volume2 className="h-4 w-4 text-[#B8F55B]" /> : <VolumeX className="h-4 w-4 text-[#94A3B8]" />}
              Live AI Radio Commentary
            </div>
            <p className="text-xs text-[#94A3B8]">Spoken commentary in English, Telugu, or Hindi</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#94A3B8]">Wickets</span>
            <Switch checked={voiceAlerts.wickets} onCheckedChange={(v) => setVoiceAlerts((p) => ({ ...p, wickets: v }))} />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#94A3B8]">4s & 6s</span>
            <Switch checked={voiceAlerts.boundaries} onCheckedChange={(v) => setVoiceAlerts((p) => ({ ...p, boundaries: v }))} />
          </div>
          <div className="flex items-center gap-1 rounded-full bg-[#090D12] p-1">
            {[0.85, 1.0, 1.25].map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setRadioSpeed(spd)}
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${
                  radioSpeed === spd ? 'bg-[#B8F55B] text-[#090D12] font-bold' : 'text-[#94A3B8]'
                }`}
              >
                {spd}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SHADCN TABS: LIVE | SCORECARD | COMMENTARY | STATS */}
      <Tabs defaultValue="live" className="w-full">
        <TabsList className="flex-wrap">
          <TabsTrigger value="live">Live</TabsTrigger>
          <TabsTrigger value="scorecard">Scorecard</TabsTrigger>
          <TabsTrigger value="commentary">Commentary</TabsTrigger>
          <TabsTrigger value="stats">Stats & Charts</TabsTrigger>
        </TabsList>

        {/* TAB 1: LIVE */}
        <TabsContent value="live">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Live Ball-by-Ball Timeline</CardTitle>
                    <span className="text-xs text-[#94A3B8]">Tap any ball to explain rules</span>
                  </div>
                </CardHeader>
                <CardContent className="relative space-y-4">
                  <div className="absolute bottom-6 left-[34px] top-6 w-px bg-white/10" aria-hidden="true" />
                  {recentDeliveries.slice(0, 12).map((b) => (
                    <button
                      key={b.seq}
                      type="button"
                      onClick={() => void handleExplainBall(b.seq)}
                      className="relative w-full text-left flex items-start gap-4 rounded-2xl border border-white/[0.06] bg-[#090D12]/65 p-3.5 transition hover:border-[#B8F55B]/40"
                    >
                      <div className={`z-10 mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs ${getRoundBallChipClass(b)}`}>
                        {b.badge ?? b.runs}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-semibold text-[#B8F55B]">
                            Over {b.over}.{b.ball} • Seq #{b.seq}
                            {b.speedKmh ? (
                              <span className="ml-2 rounded bg-[#FFB547]/15 px-1.5 py-0.5 text-[10px] text-[#FFB547]">
                                {b.speedKmh} km/h
                              </span>
                            ) : null}
                            {b.shotRegion ? (
                              <span className="ml-1.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#7de2ff]">
                                {b.shotRegion.replace(/_/g, ' ')}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[#94A3B8]">{b.bowler} to {b.batsman}</span>
                        </div>
                        <p className="text-sm leading-relaxed text-[#F5F7FA]">
                          {uiLang === 'te' && b.aiCommentary?.textTe
                            ? b.aiCommentary.textTe
                            : b.aiCommentary?.textEn ?? b.commentary}
                        </p>
                      </div>
                      <HelpCircle className="mt-1 h-4 w-4 shrink-0 text-[#94A3B8]" />
                    </button>
                  ))}
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6 lg:col-span-4">
              <CricketBallBat3D ball={latestBall} compact />
              <Stumps3DStage ball={latestBall} />
              <AerialFieldRadar
                activeRegion={latestBall?.shotRegion}
                lastBallLabel={latestBall ? `${latestBall.over}.${latestBall.ball} (${latestBall.badge ?? latestBall.runs})` : undefined}
                batsman={latestBall?.batsman}
              />

              {whatChanged && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Brain className="h-4 w-4 text-[#FFB547]" /> What Changed?
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="font-medium text-[#F5F7FA]">{whatChanged.headline}</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-xl bg-[#090D12] p-2.5">
                        <div className="text-[#94A3B8]">Current Over</div>
                        <div className="font-mono text-base font-bold text-[#B8F55B]">
                          {whatChanged.currentOver?.runs ?? 0} runs
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#090D12] p-2.5">
                        <div className="text-[#94A3B8]">Prev Over</div>
                        <div className="font-mono text-base font-bold text-[#F5F7FA]">
                          {whatChanged.previousOver?.runs ?? 0} runs
                        </div>
                      </div>
                    </div>
                    {whatChanged.wicketImpactSummary && (
                      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs">
                        <div className="font-semibold text-red-300">Wicket Impact Meter</div>
                        <p className="mt-1 text-[#F5F7FA]">
                          {whatChanged.wicketImpactSummary.batsman} fell for {whatChanged.wicketImpactSummary.runsScored} ({whatChanged.wicketImpactSummary.ballsFaced}b) at {whatChanged.wicketImpactSummary.scoreAtFall}. {whatChanged.wicketImpactSummary.wicketsRemaining} wickets in hand.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {capsule && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center justify-between text-base">
                      <span>Catch-Up Capsule</span>
                      <Link to="/intelligence" className="text-xs font-medium text-[#B8F55B] flex items-center">
                        Full Intel <ChevronRight className="h-3.5 w-3.5" />
                      </Link>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs text-[#94A3B8]">
                    <p className="text-sm font-medium text-[#F5F7FA]">{capsule.lastFiveOvers.summary}</p>
                    {capsule.topScorer && (
                      <p>
                        Top Scorer: <strong className="text-[#B8F55B]">{capsule.topScorer.name}</strong> ({capsule.topScorer.runs} off {capsule.topScorer.balls}b)
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        {/* TAB 2: SCORECARD (shadcn Table with right-aligned numbers & sticky player name on mobile) */}
        <TabsContent value="scorecard">
          <div className="space-y-6">
            {scorecards.map((card) => (
              <Card key={card.inningsNumber}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>
                      Innings {card.inningsNumber}: {card.battingTeam}
                    </CardTitle>
                    <div className="font-score text-3xl font-bold text-white tabular-nums">
                      {card.runs}/{card.wickets}{' '}
                      <span className="font-mono text-xs font-normal text-[#94A3B8]">({card.overs} ov, CRR {card.runRate})</span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#B8F55B]">Batting</h4>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="sticky left-0 z-10 bg-[#151F29] min-w-[140px]">Batter</TableHead>
                          <TableHead className="text-right">R</TableHead>
                          <TableHead className="text-right">B</TableHead>
                          <TableHead className="text-right">4s</TableHead>
                          <TableHead className="text-right">6s</TableHead>
                          <TableHead className="text-right">SR</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {card.batters.map((b) => (
                          <TableRow
                            key={b.name}
                            onClick={() => openPlayerBio({ name: b.name, liveBatter: b })}
                            className="cursor-pointer hover:bg-[#B8F55B]/10"
                          >
                            <TableCell className="sticky left-0 z-10 bg-[#151F29] font-medium text-[#F5F7FA]">
                              <div>
                                <span className="underline decoration-[#B8F55B]/45 underline-offset-4">{b.name}</span>{' '}
                                {!b.isOut && <span className="text-[#B8F55B]">*</span>}
                              </div>
                              <div className="text-[11px] text-[#94A3B8]">
                                {b.outDesc
                                  ? b.outDesc
                                  : b.isOut
                                    ? `${b.dismissalType} (${b.dismissedBy})`
                                    : 'not out • click for career bio'}
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-white tabular-nums">{b.runs}</TableCell>
                            <TableCell className="text-right font-mono text-[#94A3B8] tabular-nums">{b.balls}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{b.fours}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{b.sixes}</TableCell>
                            <TableCell className="text-right font-mono text-[#B8F55B] tabular-nums">{b.strikeRate}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <div className="mt-2 flex flex-wrap justify-between gap-2 rounded-xl bg-[#090D12]/60 px-3 py-2 text-xs text-[#94A3B8]">
                      <span>
                        Extras: <strong className="text-white">{card.extras.total}</strong> (wd {card.extras.wides}, nb {card.extras.noBalls}, b {card.extras.byes}, lb {card.extras.legByes})
                      </span>
                      <span>Total: <strong className="text-[#B8F55B]">{card.runs}/{card.wickets} ({card.overs} ov)</strong></span>
                    </div>
                  </div>

                  <div>
                    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#FFB547]">Bowling</h4>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="sticky left-0 z-10 bg-[#151F29] min-w-[140px]">Bowler</TableHead>
                          <TableHead className="text-right">O</TableHead>
                          <TableHead className="text-right">R</TableHead>
                          <TableHead className="text-right">W</TableHead>
                          <TableHead className="text-right">Econ</TableHead>
                          <TableHead className="text-right">Dot%</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {card.bowlers.map((bw) => (
                          <TableRow
                            key={bw.name}
                            onClick={() => openPlayerBio({ name: bw.name, liveBowler: bw })}
                            className="cursor-pointer hover:bg-[#7de2ff]/10"
                          >
                            <TableCell className="sticky left-0 z-10 bg-[#151F29] font-medium text-[#F5F7FA]">
                              <span className="underline decoration-[#7de2ff]/45 underline-offset-4">{bw.name}</span>
                              <div className="text-[10px] text-[#94A3B8]">Click for career bio</div>
                            </TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{bw.overs}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{bw.runsConceded}</TableCell>
                            <TableCell className="text-right font-mono font-bold text-red-400 tabular-nums">{bw.wickets}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums">{bw.economy}</TableCell>
                            <TableCell className="text-right font-mono text-[#B8F55B] tabular-nums">{bw.dotBallPct}%</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* TAB 3: FULL COMMENTARY TIMELINE */}
        <TabsContent value="commentary">
          <Card>
            <CardHeader>
              <CardTitle>Full Ball-by-Ball Timeline</CardTitle>
            </CardHeader>
            <CardContent className="relative space-y-3">
              <div className="absolute bottom-6 left-[34px] top-6 w-px bg-white/10" aria-hidden="true" />
              {recentDeliveries.map((b) => (
                <button
                  key={b.seq}
                  type="button"
                  onClick={() => void handleExplainBall(b.seq)}
                  className="relative w-full text-left flex items-start gap-4 rounded-2xl border border-white/[0.06] bg-[#090D12]/65 p-3.5 transition hover:border-[#B8F55B]/40"
                >
                  <div className={`z-10 mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border font-mono text-xs ${getRoundBallChipClass(b)}`}>
                    {b.badge ?? b.runs}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-semibold text-[#B8F55B]">
                        Over {b.over}.{b.ball} • Seq #{b.seq}
                      </span>
                      <span className="text-[#94A3B8]">{b.bowler} to {b.batsman}</span>
                    </div>
                    <p className="text-sm text-[#F5F7FA]">{b.aiCommentary?.textEn ?? b.commentary}</p>
                    {b.aiCommentary?.textTe && (
                      <p className="text-xs text-[#94A3B8]">{b.aiCommentary.textTe}</p>
                    )}
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: STATS & DUAL-TEAM CHARTS (Manhattan, Worm, Run Rate) */}
        <TabsContent value="stats">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[#B8F55B]" /> Manhattan (Runs Per Over)
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ChartContainer
                  config={{
                    teamA: { label: match.teamAShort, color: match.teamAColor },
                    teamB: { label: match.teamBShort, color: match.teamBColor },
                  }}
                  className="h-full"
                >
                  <BarChart data={comparisonData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="overLabel" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                    <Legend />
                    <Bar dataKey="teamARuns" name={match.teamAShort} fill={match.teamAColor} radius={[4, 4, 0, 0]} />
                    <Bar dataKey="teamBRuns" name={match.teamBShort} fill={match.teamBColor} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Worm (Cumulative Runs Comparison)</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ChartContainer
                  config={{
                    teamA: { label: match.teamAShort, color: match.teamAColor },
                    teamB: { label: match.teamBShort, color: match.teamBColor },
                  }}
                  className="h-full"
                >
                  <LineChart data={comparisonData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="overLabel" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                    <Legend />
                    <Line type="monotone" dataKey="teamACum" name={match.teamAShort} stroke={match.teamAColor} strokeWidth={2.5} dot={false} connectNulls />
                    <Line type="monotone" dataKey="teamBCum" name={match.teamBShort} stroke={match.teamBColor} strokeWidth={2.5} dot={false} connectNulls />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Run Rate Comparison</CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ChartContainer
                  config={{
                    teamA: { label: match.teamAShort, color: match.teamAColor },
                    teamB: { label: match.teamBShort, color: match.teamBColor },
                  }}
                  className="h-full"
                >
                  <LineChart data={comparisonData}>
                    <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="overLabel" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                    <Legend />
                    <Line type="monotone" dataKey="teamARR" name={`${match.teamAShort} RR`} stroke={match.teamAColor} strokeWidth={2.5} connectNulls />
                    <Line type="monotone" dataKey="teamBRR" name={`${match.teamBShort} RR`} stroke={match.teamBColor} strokeWidth={2.5} connectNulls />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <WagonWheel3D balls={recentDeliveries} />
            <RunBreakdown3DBars
              fours={activeCard?.fours ?? 0}
              sixes={activeCard?.sixes ?? 0}
              singlesAndTwos={Math.max(
                0,
                (activeCard?.runs ?? 0) - (activeCard?.boundaryRuns ?? 0) - (activeCard?.extras.total ?? 0)
              )}
              extras={activeCard?.extras.total ?? 0}
            />
          </div>
        </TabsContent>
      </Tabs>

      {/* Explain This Ball Modal */}
      <Dialog open={explainModal.open} onOpenChange={(o) => setExplainModal((p) => ({ ...p, open: o }))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Explain This Delivery</DialogTitle>
          </DialogHeader>
          {explainModal.loading ? (
            <div className="space-y-2">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : explainModal.data ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between rounded-xl bg-[#090D12] p-3">
                <div>
                  <div className="font-mono text-xs text-[#B8F55B]">
                    Over {explainModal.data.overBall} • Seq #{explainModal.data.seq}
                  </div>
                  <div className="text-sm font-semibold">
                    {explainModal.data.bowler} → {explainModal.data.batsman}
                  </div>
                </div>
                <Badge variant="amber">{explainModal.data.badge}</Badge>
              </div>
              <p className="text-sm leading-relaxed text-[#F5F7FA]">{explainModal.data.explanation}</p>
              <p className="text-[11px] text-[#94A3B8]">
                Grounded on verified ball data & MCC Laws ({explainModal.data.provider})
              </p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

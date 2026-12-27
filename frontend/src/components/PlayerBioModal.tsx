import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, Calendar, Flame, Globe2, Home, MapPin, Shield, Target, Trophy } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getPlayerCareerBio, type FormatCareerLine } from '@/data/playerBios';
import type { BatterStats, BowlerStats } from '@/types/cricket';

interface LivePlayerProfile {
  name: string;
  liveCareerStatus?: 'ok' | 'cached' | 'quota_exceeded' | 'unavailable';
  liveCareer?: {
    id: number;
    name: string;
    country?: string;
    role?: string;
    battingStyle?: string;
    bowlingStyle?: string;
    born?: string;
    teams?: string;
    batting?: {
      headers: string[];
      values: Array<{ values: string[] }>;
    };
    bowling?: {
      headers: string[];
      values: Array<{ values: string[] }>;
    };
  } | null;
  totals: {
    matches: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    highestScore: number;
    wickets: number;
    runsConceded: number;
    overs: string;
    economy: number;
  };
  byLeague: Array<{
    leagueBadge: string;
    matches: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    highestScore: number;
    wickets: number;
    runsConceded: number;
    overs: string;
    economy: number;
  }>;
  byFormat?: Array<{
    format: string;
    matches: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    strikeRate: number;
    highestScore: number;
    wickets: number;
    runsConceded: number;
    overs: string;
    economy: number;
  }>;
  recentMatches: Array<{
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
  }>;
}

export interface SelectedPlayerPayload {
  name: string;
  liveBatter?: BatterStats;
  liveBowler?: BowlerStats;
}

function FormatStatCard({
  label,
  stats,
  emptyReason,
}: {
  label: string;
  stats: FormatCareerLine | null;
  emptyReason?: string;
}) {
  if (!stats) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#090D12]/60 p-4 text-xs text-[#94A3B8]">
        <div className="font-semibold text-white">{label}</div>
        <p className="mt-1">{emptyReason ?? 'Has not debuted in this format.'}</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-[#090D12]/80 p-4 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-display text-sm font-bold text-[#7de2ff] uppercase tracking-wider">{label}</span>
        <Badge variant="outline">{stats.matches} Matches</Badge>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
          <div className="font-score text-2xl font-extrabold text-[#B8F55B] tabular-nums">
            {stats.runs !== null ? stats.runs.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-[#94A3B8]">Runs{stats.average != null ? ` • ${stats.average} avg` : ''}</div>
        </div>

        <div className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
          <div className="font-score text-2xl font-extrabold text-white tabular-nums">
            {stats.strikeRate != null ? stats.strikeRate : stats.highest ?? '—'}
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            {stats.strikeRate != null ? 'Strike Rate' : 'Highest Score'}
          </div>
        </div>

        <div className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
          <div className="font-score text-2xl font-extrabold text-[#FFB547] tabular-nums">
            {stats.wickets > 0 ? stats.wickets : stats.hundreds != null || stats.fifties != null ? `${stats.hundreds ?? 0}/${stats.fifties ?? 0}` : '0'}
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            {stats.wickets > 0 ? `Wickets${stats.bowlingAvg != null ? ` • ${stats.bowlingAvg} avg` : ''}` : '100s / 50s'}
          </div>
        </div>

        <div className="rounded-xl border border-white/5 bg-white/[0.03] px-3 py-2">
          <div className="font-score text-xl font-bold text-[#7de2ff] tabular-nums">
            {stats.bestBowling ?? (stats.economy != null ? `${stats.economy} ec` : stats.highest ?? '—')}
          </div>
          <div className="text-[11px] text-[#94A3B8]">
            {stats.bestBowling ? 'Best Bowling' : stats.economy != null ? 'Economy' : 'High Score'}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PlayerBioModal({
  player,
  onClose,
}: {
  player: SelectedPlayerPayload | null;
  onClose: () => void;
}) {
  const { data: liveProfile } = useQuery({
    queryKey: ['player-profile', player?.name ?? ''],
    queryFn: () =>
      apiRequest<LivePlayerProfile>(`/api/players/profile?name=${encodeURIComponent(player?.name ?? '')}`),
    enabled: Boolean(player?.name),
    staleTime: 60000,
  });

  if (!player) return null;
  const bio = getPlayerCareerBio(player.name);
  const hasStaticStats = Boolean(
    bio.international.test ||
      bio.international.odi ||
      bio.international.t20i ||
      bio.leagues.ipl ||
      bio.domestic.firstClass ||
      bio.domestic.listA
  );
  const defaultTab = hasStaticStats ? 'international' : 'recent';
  const initials = bio.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);

  return (
    <Dialog open={Boolean(player)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[88dvh] w-[95vw] max-w-3xl overflow-y-auto border-white/20 bg-[#071024] p-0">
        {/* Top Hero Banner with Portrait or Initials */}
        <div className="relative overflow-hidden border-b border-white/10 bg-gradient-to-r from-[#0d1936] via-[#071024] to-[#132245] p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {bio.image ? (
              <img
                src={bio.image}
                alt={bio.name}
                className="h-28 w-24 shrink-0 rounded-2xl border border-[#B8F55B]/40 object-cover object-top shadow-xl"
              />
            ) : (
              <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border border-[#7de2ff]/40 bg-[#090D12] font-score text-4xl font-extrabold text-[#B8F55B]">
                {initials}
              </div>
            )}

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                {bio.jerseyNumber != null && <Badge variant="default">#{bio.jerseyNumber}</Badge>}
                <Badge variant="amber">REAL CAREER PROFILE</Badge>
                <span className="flex items-center gap-1 text-xs text-[#94A3B8]">
                  <MapPin className="h-3 w-3" /> {bio.born}
                </span>
              </div>
              <DialogHeader>
                <DialogTitle className="font-score text-4xl font-extrabold uppercase tracking-tight text-white">
                  {bio.name}
                </DialogTitle>
              </DialogHeader>
              <p className="text-xs font-medium text-[#7de2ff]">
                {bio.country} • {bio.role} • {bio.battingStyle} • {bio.bowlingStyle}
              </p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#F5F7FA]/90">{bio.summary}</p>
        </div>

        <div className="space-y-4 p-4 sm:space-y-5 sm:p-6">
          {/* Format Breakdown Tabs: Recent Results & Leagues / International / IPL / Domestic / Live */}
          <Tabs key={`${player.name}-${defaultTab}`} defaultValue={defaultTab}>
            <TabsList className="flex h-auto w-full flex-nowrap justify-start gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
              <TabsTrigger value="recent" className="gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Recent Matches &amp; Results ({liveProfile?.recentMatches.length ?? 0})
              </TabsTrigger>
              <TabsTrigger value="international" className="gap-1.5">
                <Globe2 className="h-3.5 w-3.5" /> International
              </TabsTrigger>
              <TabsTrigger value="ipl" className="gap-1.5">
                <Trophy className="h-3.5 w-3.5" /> IPL / Leagues
              </TabsTrigger>
              <TabsTrigger value="domestic" className="gap-1.5">
                <Home className="h-3.5 w-3.5" /> Domestic (FC / List A)
              </TabsTrigger>
              {(player.liveBatter || player.liveBowler) && (
                <TabsTrigger value="live" className="gap-1.5">
                  <Flame className="h-3.5 w-3.5" /> Current Match
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="recent" className="space-y-4">
              {liveProfile?.liveCareerStatus === 'quota_exceeded' && !hasStaticStats && (
                <div className="rounded-xl border border-[#FFB547]/35 bg-[#FFB547]/10 px-4 py-2.5 text-xs text-[#FFB547]">
                  All-time career lookup from Cricbuzz RapidAPI is paused right now (monthly BASIC plan quota reached — HTTP 429). Showing verified totals from your synced match scorecards below; once quota resets or a new key is set, clicking any player fetches and caches their full Test / ODI / T20I / IPL career automatically.
                </div>
              )}

              {liveProfile?.liveCareer?.batting && (
                <div className="space-y-2 rounded-2xl border border-[#7de2ff]/25 bg-[#090D12]/80 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-[#7de2ff]">
                      Live Cricbuzz Career Batting ({liveProfile.liveCareer.teams ?? liveProfile.liveCareer.country ?? 'All Formats'})
                    </span>
                    <Badge variant="verified">Cached Live</Badge>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono">
                      <thead>
                        <tr className="border-b border-white/10 text-[#94A3B8]">
                          {liveProfile.liveCareer.batting.headers.map((h, i) => (
                            <th key={i} className={`py-1.5 px-2 ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {liveProfile.liveCareer.batting.values.slice(0, 12).map((row, ri) => (
                          <tr key={ri} className="border-b border-white/5 text-[#F5F7FA]">
                            {row.values.map((val, ci) => (
                              <td key={ci} className={`py-1.5 px-2 ${ci === 0 ? 'text-left font-semibold text-[#B8F55B]' : 'text-right tabular-nums'}`}>{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {liveProfile?.liveCareer?.bowling && (
                <div className="space-y-2 rounded-2xl border border-[#FFB547]/25 bg-[#090D12]/80 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold uppercase tracking-wider text-[#FFB547]">
                      Live Cricbuzz Career Bowling
                    </span>
                    <Badge variant="verified">Cached Live</Badge>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono">
                      <thead>
                        <tr className="border-b border-white/10 text-[#94A3B8]">
                          {liveProfile.liveCareer.bowling.headers.map((h, i) => (
                            <th key={i} className={`py-1.5 px-2 ${i === 0 ? 'text-left' : 'text-right'}`}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {liveProfile.liveCareer.bowling.values.slice(0, 12).map((row, ri) => (
                          <tr key={ri} className="border-b border-white/5 text-[#F5F7FA]">
                            {row.values.map((val, ci) => (
                              <td key={ci} className={`py-1.5 px-2 ${ci === 0 ? 'text-left font-semibold text-[#7de2ff]' : 'text-right tabular-nums'}`}>{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {liveProfile && liveProfile.totals.matches > 0 ? (
                <>
                  {/* Aggregated DB Totals Across All Synced Leagues */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl border border-[#B8F55B]/25 bg-[#B8F55B]/10 p-3">
                      <div className="font-score text-2xl font-extrabold text-[#B8F55B] tabular-nums">
                        {liveProfile.totals.runs}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        Runs ({liveProfile.totals.matches} matches)
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#090D12]/80 p-3">
                      <div className="font-score text-2xl font-extrabold text-white tabular-nums">
                        {liveProfile.totals.strikeRate}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        SR • {liveProfile.totals.fours}×4 / {liveProfile.totals.sixes}×6
                      </div>
                    </div>
                    <div className="rounded-xl border border-[#FFB547]/25 bg-[#FFB547]/10 p-3">
                      <div className="font-score text-2xl font-extrabold text-[#FFB547] tabular-nums">
                        {liveProfile.totals.wickets}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        Wickets ({liveProfile.totals.overs} ov)
                      </div>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#090D12]/80 p-3">
                      <div className="font-score text-2xl font-extrabold text-[#7de2ff] tabular-nums">
                        {liveProfile.totals.economy || '—'}
                      </div>
                      <div className="text-[11px] text-[#94A3B8]">
                        Economy • HS {liveProfile.totals.highestScore}
                      </div>
                    </div>
                  </div>

                  {/* Per-Format & Per-League Breakdown */}
                  {(liveProfile.byFormat?.length ?? 0) > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#B8F55B]">
                        Format Totals (T20 / ODI / TEST — From Synced Scorecards)
                      </div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        {liveProfile.byFormat!.map((fm) => (
                          <div
                            key={fm.format}
                            className="rounded-xl border border-white/10 bg-[#090D12]/70 px-3.5 py-2.5 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <Badge variant="default" className="text-[10px]">
                                {fm.format}
                              </Badge>
                              <span className="text-[#94A3B8]">{fm.matches}m</span>
                            </div>
                            <div className="font-mono text-[#F5F7FA]">
                              <span className="text-[#B8F55B] font-bold">{fm.runs}r</span> (SR {fm.strikeRate})
                            </div>
                            <div className="font-mono text-[11px] text-[#FFB547]">
                              {fm.wickets}w • {fm.overs} ov • Econ {fm.economy || '—'}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveProfile.byLeague.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#7de2ff]">
                        League / Format Totals (DB Synced Matches)
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {liveProfile.byLeague.map((lg) => (
                          <div
                            key={lg.leagueBadge}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090D12]/70 px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <Badge variant="secondary" className="text-[10px]">
                                {lg.leagueBadge}
                              </Badge>
                              <span className="ml-2 text-[#94A3B8]">{lg.matches} match{lg.matches === 1 ? '' : 'es'}</span>
                            </div>
                            <div className="font-mono text-right text-[#F5F7FA]">
                              <span className="text-[#B8F55B] font-bold">{lg.runs}r</span>
                              <span className="mx-1.5 text-[#94A3B8]">•</span>
                              <span className="text-[#FFB547] font-bold">{lg.wickets}w</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Last Match Results */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                      Last Match Results &amp; Performances
                    </div>
                    {liveProfile.recentMatches.map((rm) => (
                      <Link
                        key={rm.matchId}
                        to={`/match/${rm.matchId}`}
                        onClick={onClose}
                        className="block rounded-2xl border border-white/10 bg-[#090D12]/80 p-3.5 transition hover:border-[#B8F55B]/50"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-[10px]">
                              {rm.leagueBadge}
                            </Badge>
                            <span className="font-semibold text-white">{rm.title}</span>
                          </div>
                          <span className="font-mono text-[10px] text-[#94A3B8]">
                            {new Date(rm.scheduledAt).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-3 text-xs">
                          {rm.batting && (
                            <span className="text-[#B8F55B] font-mono">
                              Bat: <strong>{rm.batting.runs}({rm.batting.balls})</strong> • {rm.batting.fours}×4 {rm.batting.sixes}×6 • SR {rm.batting.strikeRate}
                            </span>
                          )}
                          {rm.bowling && (
                            <span className="text-[#7de2ff] font-mono">
                              Bowl: <strong>{rm.bowling.wickets}/{rm.bowling.runsConceded}</strong> ({rm.bowling.overs} ov, Econ {rm.bowling.economy})
                            </span>
                          )}
                        </div>
                        {rm.resultSummary && (
                          <div className="mt-1.5 text-[11px] font-medium text-emerald-300">
                            Result: {rm.resultSummary}
                          </div>
                        )}
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[#090D12]/60 p-5 text-xs text-[#94A3B8]">
                  No synced scorecard entries found for <strong className="text-white">{player.name}</strong> yet. Open any match scorecard containing this player to hydrate full Cricbuzz match records.
                </div>
              )}
            </TabsContent>

            <TabsContent value="international" className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#FFB547]">
                  <Award className="h-3.5 w-3.5" /> International Record (Test • ODI • T20I)
                </span>
                <span className="text-[11px] text-[#94A3B8]">Verified Career Figures</span>
              </div>
              <FormatStatCard label="Test Matches" stats={bio.international.test} emptyReason="No Test matches played." />
              <FormatStatCard label="ODI Career" stats={bio.international.odi} emptyReason="No ODI matches played." />
              <FormatStatCard label="T20I Career" stats={bio.international.t20i} emptyReason="No T20I matches played." />
            </TabsContent>

            <TabsContent value="ipl" className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#FFB547]">
                  <Trophy className="h-3.5 w-3.5" /> T20 Franchise Career (IPL)
                </span>
                {bio.leagues.note && <span className="text-[11px] text-[#7de2ff]">{bio.leagues.note}</span>}
              </div>
              <FormatStatCard
                label="Indian Premier League (IPL)"
                stats={bio.leagues.ipl}
                emptyReason={bio.leagues.note ?? 'Has not debuted in the IPL.'}
              />
            </TabsContent>

            <TabsContent value="domestic" className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-emerald-300">
                  <Home className="h-3.5 w-3.5" /> Domestic Cricket (First-Class & List A)
                </span>
                <span className="text-[11px] text-[#94A3B8]">Ranji / Vijay Hazare / Domestic</span>
              </div>
              <FormatStatCard
                label="First-Class (FC / Ranji Trophy)"
                stats={bio.domestic.firstClass}
                emptyReason="First-Class career split awaiting domestic feed sync."
              />
              <FormatStatCard
                label="List A (One-Day Domestic)"
                stats={bio.domestic.listA}
                emptyReason="List A career split awaiting domestic feed sync."
              />
            </TabsContent>

            {(player.liveBatter || player.liveBowler) && (
              <TabsContent value="live" className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[#B8F55B]">
                    <Flame className="h-3.5 w-3.5" /> Current Live Match Telemetry
                  </span>
                  <Badge variant="verified">DB Verified Live</Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {player.liveBatter && (
                    <div className="rounded-2xl border border-[#B8F55B]/35 bg-[#B8F55B]/10 p-3.5">
                      <div className="text-xs font-semibold text-[#B8F55B]">Batting Live</div>
                      <div className="mt-1 font-score text-3xl font-extrabold text-white tabular-nums">
                        {player.liveBatter.runs}{' '}
                        <span className="font-mono text-xs font-normal text-[#94A3B8]">({player.liveBatter.balls}b)</span>
                      </div>
                      <div className="mt-1 text-xs text-[#F5F7FA]/85">
                        {player.liveBatter.fours}×4 • {player.liveBatter.sixes}×6 • SR {player.liveBatter.strikeRate}
                      </div>
                    </div>
                  )}
                  {player.liveBowler && (
                    <div className="rounded-2xl border border-[#7de2ff]/35 bg-[#7de2ff]/10 p-3.5">
                      <div className="text-xs font-semibold text-[#7de2ff]">Bowling Live</div>
                      <div className="mt-1 font-score text-3xl font-extrabold text-white tabular-nums">
                        {player.liveBowler.wickets}-{player.liveBowler.runsConceded}{' '}
                        <span className="font-mono text-xs font-normal text-[#94A3B8]">({player.liveBowler.overs} ov)</span>
                      </div>
                      <div className="mt-1 text-xs text-[#F5F7FA]/85">
                        Economy {player.liveBowler.economy} • Dot {player.liveBowler.dotBallPct}%
                      </div>
                    </div>
                  )}
                </div>
              </TabsContent>
            )}
          </Tabs>

          {/* Signature Skills */}
          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
            <span className="flex items-center gap-1 text-xs font-semibold text-[#94A3B8]">
              <Target className="h-3.5 w-3.5 text-[#B8F55B]" /> Signature Skills:
            </span>
            {bio.signatureShots.map((s) => (
              <Badge key={s} variant="secondary">
                <Shield className="h-3 w-3 text-[#7de2ff]" /> {s}
              </Badge>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

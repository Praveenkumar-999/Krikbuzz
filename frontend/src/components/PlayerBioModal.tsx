import { Award, Flame, Globe2, Home, MapPin, Shield, Target, Trophy } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getPlayerCareerBio, type FormatCareerLine } from '@/data/playerBios';
import type { BatterStats, BowlerStats } from '@/types/cricket';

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
  if (!player) return null;
  const bio = getPlayerCareerBio(player.name);
  const initials = bio.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);

  return (
    <Dialog open={Boolean(player)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto border-white/20 bg-[#071024] p-0">
        {/* Top Hero Banner with Portrait or Initials */}
        <div className="relative overflow-hidden border-b border-white/10 bg-gradient-to-r from-[#0d1936] via-[#071024] to-[#132245] p-6">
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

        <div className="space-y-5 p-6">
          {/* Format Breakdown Tabs: International / IPL & Leagues / Domestic / Live Match */}
          <Tabs defaultValue="international">
            <TabsList className="flex flex-wrap h-auto gap-1.5">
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
                  <Flame className="h-3.5 w-3.5" /> Live Match
                </TabsTrigger>
              )}
            </TabsList>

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

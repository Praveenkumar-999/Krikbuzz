import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CheckCircle2, Clock, Flame, Lock, Trophy } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useActiveMatch } from '@/hooks/useActiveMatch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import type { LeaderboardEntry, MatchCentrePayload, PredictionRecord } from '@/types/cricket';

const BUCKETS: Array<{ id: '0-5' | '6-10' | '11+'; title: string; subtitle: string }> = [
  { id: '0-5', title: '0 – 5 Runs', subtitle: 'Tight over or wicket maiden' },
  { id: '6-10', title: '6 – 10 Runs', subtitle: 'Balanced rotating strike + 1 boundary' },
  { id: '11+', title: '11+ Runs', subtitle: 'Power-hitting boundary blitz' },
];

export function PredictorPage() {
  const { user, setAuthModalOpen, silentMode } = useApp();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const { matchId } = useActiveMatch();

  const { data: matchData } = useQuery({
    queryKey: ['match-centre', matchId],
    queryFn: () => apiRequest<MatchCentrePayload>(`/api/matches/${matchId}`),
    enabled: Boolean(matchId),
    refetchInterval: silentMode ? 12000 : 4000,
  });

  const { data: lbData } = useQuery({
    queryKey: ['leaderboard', matchId, user?.id ?? 'anon'],
    queryFn: () =>
      apiRequest<{ leaderboard: LeaderboardEntry[]; myPredictions: PredictionRecord[] }>(
        `/api/matches/${matchId}/leaderboard`
      ),
    enabled: Boolean(matchId),
    refetchInterval: silentMode ? 12000 : 5000,
  });

  useMatchSocket({ matchId, initialSeq: matchData?.match.lastSeq ?? 0, silentMode });

  const activeInn = matchData?.activeInningsState;
  const currentInnings = activeInn?.inningsNumber ?? 1;
  const currentOverIndex = activeInn ? Math.floor(activeInn.legalBalls / 6) : 0;
  const ballsIntoCurrentOver = activeInn ? activeInn.legalBalls % 6 : 0;
  const ballsLeftUntilLock = 6 - ballsIntoCurrentOver;
  const targetOverIndex = currentOverIndex + 1; // Next upcoming over

  const myPredictions = lbData?.myPredictions ?? [];
  const existingForTargetOver = myPredictions.find(
    (p) => p.innings === currentInnings && p.over === targetOverIndex
  );

  const submitBucket = async (bucket: '0-5' | '6-10' | '11+') => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: JSON.stringify({
          innings: currentInnings,
          over: targetOverIndex,
          bucket,
        }),
      });
      toast.success(`Prediction locked in for Over ${targetOverIndex + 1}: ${bucket} runs!`);
      await queryClient.invalidateQueries({ queryKey: ['leaderboard', matchId] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to submit prediction');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="amber" className="mb-2">
            <Trophy className="h-3.5 w-3.5" /> FAN PREDICTOR ARENA
          </Badge>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Predict Every <span className="text-[#B8F55B]">Over</span>
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Exact bucket: <strong className="text-[#B8F55B]">10 pts</strong> • Adjacent bucket: <strong className="text-[#FFB547]">3 pts</strong> • Strictly locked when the over begins.
          </p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-[#151F29] px-4 py-2.5 text-right">
          <div className="text-xs text-[#94A3B8]">Current Innings {currentInnings}</div>
          <div className="font-mono text-lg font-bold text-[#F5F7FA]">
            Over {currentOverIndex + 1}.{ballsIntoCurrentOver} • Score {activeInn?.runs ?? 0}/{activeInn?.wickets ?? 0}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Active Prediction Card */}
        <div className="space-y-6 lg:col-span-7">
          <Card className="border-[#B8F55B]/30 bg-gradient-to-br from-[#151F29] to-[#0f161f]">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-xl">
                  Predict Over #{targetOverIndex + 1} (Innings {currentInnings})
                </CardTitle>
                <Badge variant="live">
                  <Clock className="h-3 w-3" /> {ballsLeftUntilLock} ball{ballsLeftUntilLock === 1 ? '' : 's'} until lock
                </Badge>
              </div>
              <div className="pt-2">
                <Progress value={(ballsIntoCurrentOver / 6) * 100} />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {existingForTargetOver ? (
                <div className="flex items-center justify-between rounded-2xl border border-[#B8F55B]/40 bg-[#B8F55B]/10 p-5">
                  <div className="flex items-center gap-3">
                    <Lock className="h-6 w-6 text-[#B8F55B]" />
                    <div>
                      <div className="font-display text-lg font-bold text-[#F5F7FA]">
                        Prediction Submitted: {existingForTargetOver.bucket} runs
                      </div>
                      <p className="text-xs text-[#94A3B8]">
                        Status: {existingForTargetOver.status} • Automatically scored once Over #{targetOverIndex + 1} ends.
                      </p>
                    </div>
                  </div>
                  <CheckCircle2 className="h-6 w-6 text-[#B8F55B]" />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  {BUCKETS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitBucket(b.id)}
                      className="group rounded-2xl border border-white/15 bg-[#090D12]/80 p-5 text-left transition hover:border-[#B8F55B] hover:bg-[#151F29]"
                    >
                      <div className="font-display text-2xl font-bold text-[#B8F55B] group-hover:scale-105 transition">
                        {b.title}
                      </div>
                      <p className="mt-1.5 text-xs text-[#94A3B8]">{b.subtitle}</p>
                      <span className="mt-4 inline-block rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#F5F7FA] group-hover:bg-[#B8F55B] group-hover:text-[#090D12]">
                        {user ? 'Lock Pick' : 'Sign In to Pick'}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {!user && (
                <div className="flex items-center justify-between rounded-xl bg-[#090D12] px-4 py-3 text-xs">
                  <span className="text-[#94A3B8]">Sign in with your account or Demo Fan to compete on the leaderboard.</span>
                  <Button size="sm" onClick={() => setAuthModalOpen(true)}>
                    Sign In
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Personal Prediction History */}
          <Card>
            <CardHeader>
              <CardTitle>Your Prediction History</CardTitle>
            </CardHeader>
            <CardContent>
              {myPredictions.length === 0 ? (
                <p className="text-sm text-[#94A3B8]">
                  {user ? 'No predictions submitted for this match yet. Pick a bucket above!' : 'Sign in to view your prediction history.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {myPredictions.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#090D12]/70 px-4 py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-mono font-semibold text-[#F5F7FA]">
                          Inn {p.innings} • Over {p.over + 1}
                        </span>
                        <span className="ml-3 text-xs text-[#94A3B8]">Pick: {p.bucket}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        {p.actualRuns !== null && (
                          <span className="font-mono text-xs text-[#94A3B8]">Actual: {p.actualRuns} runs</span>
                        )}
                        <Badge
                          variant={
                            p.status === 'SCORED'
                              ? p.pointsAwarded >= 10
                                ? 'default'
                                : p.pointsAwarded > 0
                                  ? 'amber'
                                  : 'secondary'
                              : 'outline'
                          }
                        >
                          {p.status === 'SCORED' ? `+${p.pointsAwarded} pts` : p.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Live Points Leaderboard (shadcn Table) */}
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#FFB547]" /> Live Points Table
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="sticky left-0 z-10 bg-[#151F29]">Fan</TableHead>
                    <TableHead className="text-right">Pts</TableHead>
                    <TableHead className="text-right">Exact</TableHead>
                    <TableHead className="text-right">Acc%</TableHead>
                    <TableHead className="text-right">Strk</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(lbData?.leaderboard ?? []).map((entry) => (
                    <TableRow
                      key={entry.userId}
                      className={entry.userId === user?.id ? 'bg-[#B8F55B]/10' : undefined}
                    >
                      <TableCell className="sticky left-0 z-10 bg-[#151F29] font-medium text-[#F5F7FA] whitespace-nowrap">
                        <span className="mr-2 font-mono text-xs text-[#B8F55B]">#{entry.rank}</span>
                        {entry.name}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-[#B8F55B] tabular-nums">
                        {entry.totalPoints}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{entry.exactMatches}</TableCell>
                      <TableCell className="text-right font-mono text-[#94A3B8] tabular-nums">{entry.accuracyPct}%</TableCell>
                      <TableCell className="text-right font-mono text-[#FFB547] tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="h-3 w-3" /> {entry.currentStreak}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

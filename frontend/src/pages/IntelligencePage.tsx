import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Brain, CheckCircle2, Copy, Flame, ShieldAlert, TrendingUp } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { MatchCentrePayload, MatchListItem } from '@/types/cricket';

export function IntelligencePage() {
  const { silentMode } = useApp();
  const [selectedMatchId, setSelectedMatchId] = useState('demo');

  const { data: matchesData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['match-centre', selectedMatchId],
    queryFn: () => apiRequest<MatchCentrePayload>(`/api/matches/${selectedMatchId}`),
    refetchInterval: silentMode ? 15000 : 5000,
  });

  const selectableMatches = (matchesData?.matches ?? []).filter((m) => m.status !== 'UPCOMING');

  const shareSummary = () => {
    if (!data?.capsule) return;
    const text = `KRIKBUZZ LIVE INSIGHT — ${data.match.title}\n${data.capsule.highlights.join('\n')}`;
    navigator.clipboard.writeText(text).then(() => {
      toast.success('Match insight card copied to clipboard!');
    });
  };

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-4 pt-28 pb-24 sm:px-6">
        <Skeleton className="h-40 w-full rounded-3xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  const activeCard = data.scorecards[data.scorecards.length - 1];
  const { whatChanged, capsule } = data;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="default" className="mb-2">
            <Brain className="h-3.5 w-3.5" /> AI MATCH INTELLIGENCE
          </Badge>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Every Turning Point, <span className="text-[#B8F55B]">Verified</span>
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Deterministic DB calculations paired with transparent AI explanations — zero fabricated stats.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Select match"
            value={selectedMatchId}
            onChange={(e) => setSelectedMatchId(e.target.value)}
            className="h-10 rounded-full border border-white/15 bg-[#151F29] px-4 text-sm text-[#F5F7FA]"
          >
            {selectableMatches.length === 0 ? (
              <option value="demo">India vs Sri Lanka (LIVE)</option>
            ) : (
              selectableMatches.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title} ({m.status})
                </option>
              ))
            )}
          </select>
          <Button variant="secondary" size="sm" onClick={shareSummary}>
            <Copy className="h-3.5 w-3.5" /> Share Insight Card
          </Button>
        </div>
      </div>

      {/* Top Grid: What Changed + Wicket Impact + Catch-up Highlights */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-[#B8F55B]/25">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#B8F55B]" /> What Changed?
              </CardTitle>
              <Badge variant="verified">DB + AI</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm font-medium text-[#F5F7FA]">
              {whatChanged?.headline ?? 'Awaiting over comparison data.'}
            </p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#090D12] p-3">
                <div className="text-[#94A3B8]">Run Rate Delta</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#B8F55B]">
                  {whatChanged && whatChanged.runRateDelta >= 0 ? `+${whatChanged.runRateDelta}` : whatChanged?.runRateDelta ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#090D12] p-3">
                <div className="text-[#94A3B8]">Current RR</div>
                <div className="mt-1 font-mono text-lg font-bold text-[#F5F7FA]">{activeCard?.runRate ?? 0}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-red-400" /> Wicket Impact Meter
              </CardTitle>
              <Badge variant="verified">Verified Stats</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {whatChanged?.wicketImpactSummary ? (
              <>
                <p className="font-semibold text-[#F5F7FA]">
                  {whatChanged.wicketImpactSummary.batsman} ({whatChanged.wicketImpactSummary.dismissalType})
                </p>
                <p className="text-xs text-[#94A3B8]">
                  Contributed {whatChanged.wicketImpactSummary.runsScored} runs off {whatChanged.wicketImpactSummary.ballsFaced} balls. Score at fall: {whatChanged.wicketImpactSummary.scoreAtFall}.
                </p>
                <div className="rounded-xl bg-[#090D12] p-3 text-xs">
                  Wickets Remaining: <strong className="text-[#FFB547]">{whatChanged.wicketImpactSummary.wicketsRemaining}/10</strong>
                </div>
              </>
            ) : (
              <p className="text-xs text-[#94A3B8]">No wicket has fallen yet in this innings — all 10 wickets intact.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#FFB547]" /> Innings Highlights
              </CardTitle>
              <Badge variant="amber">3 Highlights</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {(capsule?.highlights ?? []).map((h, i) => (
              <div key={i} className="flex items-start gap-2 text-xs text-[#F5F7FA]">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B8F55B]" />
                <span>{h}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Charts: Run-Rate Progression & Over-by-Over Runs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Run-Rate Trajectory (Verified DB Series)</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={activeCard?.overSummaries ?? []}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="overNumber" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                <Line type="monotone" dataKey="runRate" stroke="#FFB547" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Over-by-Over Scoring Bars</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeCard?.overSummaries ?? []}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="overNumber" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                <Bar dataKey="runs" fill="#B8F55B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Partnership Analysis */}
      <Card>
        <CardHeader>
          <CardTitle>Partnership Breakdown (Calculated from Ball Records)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(activeCard?.partnerships ?? []).map((p) => (
            <div key={`${p.wicketNumber}-${p.batsman1}`} className="rounded-2xl border border-white/10 bg-[#090D12]/70 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94A3B8]">Wicket {p.wicketNumber}</span>
                {p.isActive && <Badge variant="default">ACTIVE</Badge>}
              </div>
              <div className="mt-2 font-display text-2xl font-bold text-[#B8F55B] tabular-nums">
                {p.runs} runs <span className="text-xs font-normal text-[#94A3B8]">({p.balls} balls)</span>
              </div>
              <div className="mt-2 flex justify-between text-xs text-[#F5F7FA]">
                <span>{p.batsman1}: {p.batsman1Runs}</span>
                <span>{p.batsman2}: {p.batsman2Runs}</span>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

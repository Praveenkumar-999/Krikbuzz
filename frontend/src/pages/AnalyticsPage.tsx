import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, BarChart3 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CricketBallBat3D } from '@/components/CricketBallBat3D';
import {
  PlayerImpactRadarChart,
  RunBreakdown3DBars,
  StarDuoSpotlight,
  WagonWheel3D,
} from '@/components/Analytics3DCharts';
import type { MatchCentrePayload, MatchListItem } from '@/types/cricket';

export function AnalyticsPage() {
  const { silentMode, openPlayerBio } = useApp();
  const [matchId, setMatchId] = useState('demo');

  const { data: matchesData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
  });

  const { data } = useQuery({
    queryKey: ['match-centre', matchId],
    queryFn: () => apiRequest<MatchCentrePayload>(`/api/matches/${matchId}`),
    refetchInterval: silentMode ? 15000 : 6000,
  });

  const selectableMatches = (matchesData?.matches ?? []).filter((m) => m.status !== 'UPCOMING');
  const activeCard = data?.scorecards?.[data.scorecards.length - 1];
  const batters = activeCard?.batters ?? [];
  const bowlers = activeCard?.bowlers ?? [];
  const mvpBatter = [...batters].sort((a, b) => b.runs - a.runs)[0];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="default" className="mb-2">
            <BarChart3 className="h-3.5 w-3.5" /> PLAYER ANALYTICS DASHBOARD
          </Badge>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Verified Player <span className="text-[#B8F55B]">Telemetry</span>
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">Every batting, bowling & partnership metric computed strictly from DB ball rows.</p>
        </div>

        <select
          aria-label="Select match"
          value={matchId}
          onChange={(e) => setMatchId(e.target.value)}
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
      </div>

      {/* Star Batters (Kohli & Rohit) + 3D Bat-Ball Stage */}
      <StarDuoSpotlight batters={batters} />

      {/* 2D / 3D Visual Analytics Row */}
      <div className="grid gap-6 lg:grid-cols-3">
        <WagonWheel3D balls={data?.recentDeliveries ?? []} />
        <RunBreakdown3DBars
          fours={activeCard?.fours ?? 0}
          sixes={activeCard?.sixes ?? 0}
          singlesAndTwos={Math.max(
            0,
            (activeCard?.runs ?? 0) - (activeCard?.boundaryRuns ?? 0) - (activeCard?.extras.total ?? 0)
          )}
          extras={activeCard?.extras.total ?? 0}
        />
        <PlayerImpactRadarChart batters={batters} />
      </div>

      <CricketBallBat3D ball={data?.recentDeliveries?.[0]} compact />

      {/* Featured Player Hero Stat Card inspired by Reference Image 2 */}
      {mvpBatter && (
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r from-[#151F29] via-[#1c2938] to-[#090D12] p-6">
          <div className="grid gap-6 md:grid-cols-12 md:items-center">
            <div className="md:col-span-5 space-y-2">
              <Badge variant="amber">
                <Award className="h-3.5 w-3.5" /> MATCH IMPACT LEADER
              </Badge>
              <h2 className="font-display text-3xl font-bold sm:text-4xl">{mvpBatter.name}</h2>
              <p className="text-sm text-[#94A3B8]">
                {activeCard?.battingTeam} • {mvpBatter.isOut ? `Out (${mvpBatter.dismissalType})` : 'Not Out at Crease'}
              </p>
            </div>
            <div className="md:col-span-7 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#090D12] p-4 border border-white/10">
                <div className="font-display text-3xl font-bold text-[#B8F55B] tabular-nums">{mvpBatter.runs}</div>
                <div className="text-xs text-[#94A3B8]">Total Runs ({mvpBatter.balls}b)</div>
              </div>
              <div className="rounded-2xl bg-[#F5F7FA] p-4 text-[#090D12]">
                <div className="font-display text-3xl font-bold tabular-nums">{mvpBatter.strikeRate}</div>
                <div className="text-xs font-medium text-slate-600">Strike Rate</div>
              </div>
              <div className="rounded-2xl bg-white/10 backdrop-blur p-4 border border-white/15">
                <div className="font-display text-3xl font-bold text-[#FFB547] tabular-nums">
                  {mvpBatter.fours} / {mvpBatter.sixes}
                </div>
                <div className="text-xs text-[#94A3B8]">Fours / Sixes</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recharts Visualizations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Batter Runs vs Balls Faced</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={batters}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                <Bar dataKey="runs" fill="#B8F55B" radius={[6, 6, 0, 0]} />
                <Bar dataKey="balls" fill="#FFB547" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bowler Economy & Dot-Ball %</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bowlers}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} />
                <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
                <Bar dataKey="economy" fill="#38BDF8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="dotBallPct" fill="#B8F55B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Batting & Bowling Tables (shadcn Table with right-aligned numbers & sticky player name on mobile) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Batting Scorecard</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-[#151F29]">Batter</TableHead>
                  <TableHead className="text-right">R</TableHead>
                  <TableHead className="text-right">B</TableHead>
                  <TableHead className="text-right">4s</TableHead>
                  <TableHead className="text-right">6s</TableHead>
                  <TableHead className="text-right">SR</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batters.map((b) => (
                  <TableRow
                    key={b.name}
                    onClick={() => openPlayerBio({ name: b.name, liveBatter: b })}
                    className="cursor-pointer hover:bg-[#B8F55B]/10"
                  >
                    <TableCell className="sticky left-0 z-10 bg-[#151F29] font-medium text-[#F5F7FA] whitespace-nowrap">
                      <span className="underline decoration-[#B8F55B]/40 underline-offset-4">{b.name}</span>{' '}
                      {!b.isOut && <span className="text-[#B8F55B]">*</span>}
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
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bowling Figures</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="sticky left-0 z-10 bg-[#151F29]">Bowler</TableHead>
                  <TableHead className="text-right">O</TableHead>
                  <TableHead className="text-right">R</TableHead>
                  <TableHead className="text-right">W</TableHead>
                  <TableHead className="text-right">Econ</TableHead>
                  <TableHead className="text-right">Dot%</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bowlers.map((bw) => (
                  <TableRow
                    key={bw.name}
                    onClick={() => openPlayerBio({ name: bw.name, liveBowler: bw })}
                    className="cursor-pointer hover:bg-[#7de2ff]/10"
                  >
                    <TableCell className="sticky left-0 z-10 bg-[#151F29] font-medium text-[#F5F7FA] whitespace-nowrap">
                      <span className="underline decoration-[#7de2ff]/40 underline-offset-4">{bw.name}</span>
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

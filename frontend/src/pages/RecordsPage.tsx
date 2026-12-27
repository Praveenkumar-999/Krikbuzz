import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, Flame, Trophy, Zap } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface RecordsResponse {
  formatFilter: string;
  categoryFilter: string;
  matchesAnalyzed: number;
  highestScores: Array<{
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
  }>;
  mostRuns: Array<{
    player: string;
    matches: number;
    runs: number;
    balls: number;
    fours: number;
    sixes: number;
    highest: number;
  }>;
  mostSixesInnings: Array<{
    player: string;
    runs: number;
    balls: number;
    sixes: number;
    matchId: string;
    matchTitle: string;
    format: string;
  }>;
  bestStrikeRatesInnings: Array<{
    player: string;
    runs: number;
    balls: number;
    strikeRate: number;
    matchId: string;
    matchTitle: string;
    format: string;
  }>;
  bestBowlingFigures: Array<{
    player: string;
    wickets: number;
    runsConceded: number;
    overs: string;
    economy: number;
    matchId: string;
    matchTitle: string;
    format: string;
  }>;
  mostWickets: Array<{
    player: string;
    wickets: number;
    runsConceded: number;
    legalBalls: number;
  }>;
  highestTeamTotals: Array<{
    team: string;
    runs: number;
    wickets: number;
    overs: string;
    matchId: string;
    matchTitle: string;
    format: string;
    leagueBadge: string;
  }>;
}

export function RecordsPage() {
  const { openPlayerBio } = useApp();
  const [format, setFormat] = useState<'ALL' | 'T20' | 'ODI' | 'TEST'>('ALL');
  const [category, setCategory] = useState<'ALL' | 'INTERNATIONAL' | 'LEAGUE' | 'DOMESTIC' | 'WOMEN'>('ALL');

  const { data, isLoading } = useQuery({
    queryKey: ['records', format, category],
    queryFn: () =>
      apiRequest<RecordsResponse>(`/api/players/records?format=${format}&category=${category}`),
    staleTime: 30000,
  });

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 pt-28 pb-28 sm:space-y-6 sm:px-6 sm:pt-28">
      <div className="space-y-2">
        <Badge variant="amber">
          <Trophy className="h-3.5 w-3.5" /> VERIFIED CRICKET RECORDS
        </Badge>
        <h1 className="font-display text-3xl font-bold text-[#F5F7FA] sm:text-5xl">
          Match &amp; Series <span className="text-[#B8F55B]">Records</span>
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Highest individual scores, most runs, most sixes, best strike rates, best bowling figures, and highest team totals computed directly from verified scorecards ({data?.matchesAnalyzed ?? 0} hydrated matches analyzed).
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
          {(['ALL', 'T20', 'ODI', 'TEST'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFormat(f)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                format === f
                  ? 'bg-[#B8F55B] text-[#090D12]'
                  : 'border border-white/15 bg-[#151F29] text-[#F5F7FA] hover:border-[#B8F55B]/40'
              }`}
            >
              {f === 'ALL' ? 'All Formats' : f}
            </button>
          ))}
        </div>

        <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:pb-0">
          {(['ALL', 'INTERNATIONAL', 'LEAGUE', 'DOMESTIC', 'WOMEN'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                category === c
                  ? 'bg-[#7de2ff] text-[#090D12]'
                  : 'border border-white/15 bg-[#151F29] text-[#94A3B8] hover:text-white'
              }`}
            >
              {c === 'ALL' ? 'All Categories' : c}
            </button>
          ))}
        </div>
      </div>

      {isLoading || !data ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
        </div>
      ) : (
        <Tabs defaultValue="batting" className="space-y-5">
          <TabsList className="w-full justify-start overflow-x-auto flex-nowrap sm:w-auto sm:flex-wrap">
            <TabsTrigger value="batting">
              <Flame className="mr-1 h-3.5 w-3.5 text-[#B8F55B]" /> Highest Scores &amp; Runs
            </TabsTrigger>
            <TabsTrigger value="power">
              <Zap className="mr-1 h-3.5 w-3.5 text-[#FFB547]" /> Sixes &amp; Strike Rates
            </TabsTrigger>
            <TabsTrigger value="bowling">
              <Award className="mr-1 h-3.5 w-3.5 text-[#7de2ff]" /> Bowling Records
            </TabsTrigger>
            <TabsTrigger value="teams">
              <Trophy className="mr-1 h-3.5 w-3.5 text-emerald-400" /> Highest Team Totals
            </TabsTrigger>
          </TabsList>

          <TabsContent value="batting">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-[#B8F55B]">Highest Individual Scores</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player</TableHead>
                        <TableHead className="text-right">Score</TableHead>
                        <TableHead className="text-right">4s/6s</TableHead>
                        <TableHead className="text-right">SR</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.highestScores.map((r, i) => (
                        <TableRow key={`${r.matchId}-${r.player}-${i}`}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openPlayerBio({ name: r.player })}
                              className="font-semibold text-white hover:text-[#B8F55B] text-left"
                            >
                              {r.player}
                            </button>
                            <div className="text-[11px] text-[#94A3B8]">
                              <Link to={`/match/${r.matchId}`} className="hover:text-[#7de2ff]">
                                {r.matchTitle} ({r.format})
                              </Link>
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-[#ffe27a] tabular-nums">
                            {r.runs}({r.balls})
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs tabular-nums">
                            {r.fours}/{r.sixes}
                          </TableCell>
                          <TableCell className="text-right font-mono text-[#B8F55B] tabular-nums">
                            {r.strikeRate}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[#7de2ff]">Most Runs (Aggregated)</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player</TableHead>
                        <TableHead className="text-right">Inn</TableHead>
                        <TableHead className="text-right">Runs</TableHead>
                        <TableHead className="text-right">HS</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.mostRuns.map((r) => (
                        <TableRow key={r.player}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openPlayerBio({ name: r.player })}
                              className="font-semibold text-white hover:text-[#B8F55B]"
                            >
                              {r.player}
                            </button>
                            <div className="text-[11px] text-[#94A3B8]">
                              {r.fours}×4 • {r.sixes}×6
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{r.matches}</TableCell>
                          <TableCell className="text-right font-mono font-bold text-[#B8F55B] tabular-nums">{r.runs}</TableCell>
                          <TableCell className="text-right font-mono text-[#ffe27a] tabular-nums">{r.highest}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="power">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-[#FFB547]">Most Sixes in an Innings</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player</TableHead>
                        <TableHead className="text-right">6s</TableHead>
                        <TableHead className="text-right">Score</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.mostSixesInnings.map((r, i) => (
                        <TableRow key={`${r.matchId}-${r.player}-${i}`}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openPlayerBio({ name: r.player })}
                              className="font-semibold text-white hover:text-[#B8F55B]"
                            >
                              {r.player}
                            </button>
                            <div className="text-[11px] text-[#94A3B8]">{r.matchTitle} ({r.format})</div>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-purple-300 tabular-nums">{r.sixes}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{r.runs}({r.balls})</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[#B8F55B]">Highest Strike Rate (Min 12 Balls)</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Player</TableHead>
                        <TableHead className="text-right">SR</TableHead>
                        <TableHead className="text-right">Score</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.bestStrikeRatesInnings.map((r, i) => (
                        <TableRow key={`${r.matchId}-${r.player}-${i}`}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openPlayerBio({ name: r.player })}
                              className="font-semibold text-white hover:text-[#B8F55B]"
                            >
                              {r.player}
                            </button>
                            <div className="text-[11px] text-[#94A3B8]">{r.matchTitle} ({r.format})</div>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-[#B8F55B] tabular-nums">{r.strikeRate}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{r.runs}({r.balls})</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="bowling">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-[#7de2ff]">Best Bowling Figures</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Bowler</TableHead>
                        <TableHead className="text-right">Figures</TableHead>
                        <TableHead className="text-right">Ov</TableHead>
                        <TableHead className="text-right">Econ</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.bestBowlingFigures.map((r, i) => (
                        <TableRow key={`${r.matchId}-${r.player}-${i}`}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openPlayerBio({ name: r.player })}
                              className="font-semibold text-white hover:text-[#7de2ff]"
                            >
                              {r.player}
                            </button>
                            <div className="text-[11px] text-[#94A3B8]">{r.matchTitle} ({r.format})</div>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-red-400 tabular-nums">
                            {r.wickets}/{r.runsConceded}
                          </TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{r.overs}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{r.economy}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-[#FFB547]">Most Wickets (Aggregated)</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Bowler</TableHead>
                        <TableHead className="text-right">Wkts</TableHead>
                        <TableHead className="text-right">Runs</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.mostWickets.map((r) => (
                        <TableRow key={r.player}>
                          <TableCell>
                            <button
                              type="button"
                              onClick={() => openPlayerBio({ name: r.player })}
                              className="font-semibold text-white hover:text-[#7de2ff]"
                            >
                              {r.player}
                            </button>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-[#FFB547] tabular-nums">{r.wickets}</TableCell>
                          <TableCell className="text-right font-mono tabular-nums">{r.runsConceded}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="teams">
            <Card>
              <CardHeader>
                <CardTitle className="text-emerald-300">Highest Team Totals</CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Team</TableHead>
                      <TableHead>Match</TableHead>
                      <TableHead className="text-right">Total</TableHead>
                      <TableHead className="text-right">Overs</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.highestTeamTotals.map((r, i) => (
                      <TableRow key={`${r.matchId}-${r.team}-${i}`}>
                        <TableCell className="font-semibold text-white">
                          {r.team}
                          <Badge variant="outline" className="ml-2 text-[10px]">{r.leagueBadge}</Badge>
                        </TableCell>
                        <TableCell>
                          <Link to={`/match/${r.matchId}`} className="text-xs text-[#7de2ff] hover:underline">
                            {r.matchTitle} ({r.format})
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-mono font-bold text-[#ffe27a] tabular-nums">
                          {r.runs}/{r.wickets}
                        </TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{r.overs}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

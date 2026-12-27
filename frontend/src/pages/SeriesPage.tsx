import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calendar, CheckCircle2, Radio, Trophy } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { PointsTableResponse, SeriesDetailResponse, SeriesMatchEntry } from '@/types/cricket';

function SeriesMatchCard({ match }: { match: SeriesMatchEntry }) {
  const isLive = match.status === 'LIVE' || match.status === 'INNINGS_BREAK';
  const isDone = match.status === 'COMPLETED';

  return (
    <Link to={`/match/${match.id}`} className="block group">
      <Card className="border-white/10 bg-[#151F29]/90 transition hover:border-[#B8F55B]/50 hover:bg-[#192634]">
        <CardContent className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {isLive ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 font-bold uppercase text-white">
                  <Radio className="h-3 w-3 animate-pulse" /> {match.status}
                </span>
              ) : isDone ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-bold uppercase text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" /> Completed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB547]/20 px-2.5 py-0.5 font-bold uppercase text-[#FFB547]">
                  <Calendar className="h-3 w-3" /> Upcoming
                </span>
              )}
              <span className="font-mono text-[#7de2ff]">{match.matchDesc}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                {match.format}
              </span>
            </div>
            <span className="font-mono text-[11px] text-[#94A3B8]">
              {new Date(match.startDate).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#090D12] font-mono text-[10px] font-bold text-[#B8F55B]">
                  {match.teamAShort.slice(0, 3)}
                </span>
                <span className="font-display text-base font-bold text-[#F5F7FA]">{match.teamAName}</span>
              </div>
              <span className="font-score text-xl font-bold text-[#ffe27a] tabular-nums">
                {match.teamAScore ?? '—'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#090D12] font-mono text-[10px] font-bold text-[#7de2ff]">
                  {match.teamBShort.slice(0, 3)}
                </span>
                <span className="font-display text-base font-bold text-[#F5F7FA]">{match.teamBName}</span>
              </div>
              <span className="font-score text-xl font-bold text-white tabular-nums">
                {match.teamBScore ?? '—'}
              </span>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 text-xs">
            <span className={isDone ? 'font-semibold text-emerald-300' : isLive ? 'font-semibold text-[#B8F55B]' : 'text-[#7de2ff]'}>
              {match.statusText || match.venue}
            </span>
            <span className="text-[#94A3B8] group-hover:text-[#B8F55B] transition">
              {match.venue} →
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

export function SeriesPage({
  initialTab = 'all',
}: {
  initialTab?: 'all' | 'live' | 'upcoming' | 'completed' | 'points';
}) {
  const { seriesId = '' } = useParams<{ seriesId: string }>();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'live' | 'upcoming' | 'completed' | 'points'>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const handleTabChange = (v: string) => {
    const next = v as 'all' | 'live' | 'upcoming' | 'completed' | 'points';
    setTab(next);
    const suffix =
      next === 'all'
        ? ''
        : next === 'completed'
          ? '/results'
          : next === 'points'
            ? '/points-table'
            : `/${next}`;
    navigate(`/series/${seriesId}${suffix}`);
  };

  const { data: detail, isLoading, isError } = useQuery({
    queryKey: ['series-detail', seriesId],
    queryFn: () => apiRequest<SeriesDetailResponse>(`/api/series/${seriesId}`),
    enabled: Boolean(seriesId),
    staleTime: 30000,
  });

  const { data: pointsData, isLoading: pointsLoading } = useQuery({
    queryKey: ['series-points', seriesId],
    queryFn: () => apiRequest<PointsTableResponse>(`/api/series/${seriesId}/points-table`),
    enabled: Boolean(seriesId) && Boolean(detail?.hasPointsTable),
    staleTime: 60000,
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 pt-28 pb-24 sm:px-6">
        <Skeleton className="h-32 w-full rounded-3xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError || !detail) {
    return (
      <div className="mx-auto max-w-xl px-4 pt-32 text-center">
        <h1 className="font-display text-2xl font-bold text-[#F5F7FA]">Series not available</h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          Unable to load full fixture schedule for series #{seriesId}.
        </p>
        <Button asChild className="mt-5">
          <Link to="/matches">Back to Matches & Series</Link>
        </Button>
      </div>
    );
  }

  const renderList = (items: SeriesMatchEntry[], emptyLabel: string) =>
    items.length === 0 ? (
      <div className="rounded-2xl border border-white/10 bg-[#151F29]/60 p-8 text-center text-sm text-[#94A3B8]">
        {emptyLabel}
      </div>
    ) : (
      <div className="grid gap-4 md:grid-cols-2">
        {items.map((m) => (
          <SeriesMatchCard key={m.id} match={m} />
        ))}
      </div>
    );

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3 pt-28 pb-28 sm:space-y-6 sm:px-6 sm:pt-28">
      <div className="rounded-3xl border border-white/10 bg-[#111821]/90 p-4 sm:p-8">
        <Link
          to="/matches"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#7de2ff] hover:text-[#B8F55B]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All Matches & Series
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">{detail.category}</Badge>
              <Badge variant="secondary">{detail.leagueBadge}</Badge>
              {detail.hasPointsTable && (
                <Badge variant="amber">
                  <Trophy className="h-3 w-3" /> Official Points Table
                </Badge>
              )}
            </div>
            <h1 className="font-display text-3xl font-bold text-[#F5F7FA] sm:text-4xl">
              {detail.seriesName}
            </h1>
            <p className="text-xs text-[#94A3B8]">
              {detail.counts.all} matches total • {detail.counts.live} live • {detail.counts.upcoming} upcoming •{' '}
              {detail.counts.completed} completed
            </p>
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={handleTabChange} className="space-y-5">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap sm:w-auto sm:flex-wrap">
          <TabsTrigger value="all">All ({detail.counts.all})</TabsTrigger>
          <TabsTrigger value="live">Live ({detail.counts.live})</TabsTrigger>
          <TabsTrigger value="upcoming">Upcoming ({detail.counts.upcoming})</TabsTrigger>
          <TabsTrigger value="completed">Results ({detail.counts.completed})</TabsTrigger>
          {detail.hasPointsTable && (
            <TabsTrigger value="points">
              <Trophy className="mr-1 h-3.5 w-3.5" /> Points Table
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="all" className="space-y-8">
          {detail.all.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#151F29]/60 p-8 text-center text-sm text-[#94A3B8]">
              No matches scheduled in this series yet.
            </div>
          ) : (
            <>
              {detail.live.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400">
                    <Radio className="h-3.5 w-3.5 animate-pulse" /> Live Now ({detail.live.length})
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {detail.live.map((m) => (
                      <SeriesMatchCard key={m.id} match={m} />
                    ))}
                  </div>
                </div>
              )}

              {detail.upcoming.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFB547]">
                    <Calendar className="h-3.5 w-3.5" /> Upcoming Fixtures ({detail.upcoming.length})
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {detail.upcoming.map((m) => (
                      <SeriesMatchCard key={m.id} match={m} />
                    ))}
                  </div>
                </div>
              )}

              {detail.completed.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Completed Results ({detail.completed.length})
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {detail.completed.map((m) => (
                      <SeriesMatchCard key={m.id} match={m} />
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </TabsContent>
        <TabsContent value="live">
          {renderList(detail.live, 'No match from this series is currently live.')}
        </TabsContent>
        <TabsContent value="upcoming">
          {renderList(detail.upcoming, 'No upcoming fixtures remain in this series.')}
        </TabsContent>
        <TabsContent value="completed">
          {renderList(detail.completed, 'No matches have been completed in this series yet.')}
        </TabsContent>

        {detail.hasPointsTable && (
          <TabsContent value="points">
            {pointsLoading ? (
              <Skeleton className="h-64 w-full rounded-2xl" />
            ) : !pointsData || !pointsData.hasPointsTable || pointsData.groups.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-sm text-[#94A3B8]">
                  {pointsData?.reason ?? 'Points table is not available yet for this tournament.'}
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-6">
                {pointsData.groups.map((grp) => (
                  <Card key={grp.groupName}>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2 text-[#B8F55B]">
                        <Trophy className="h-4 w-4 text-[#FFB547]" />
                        {detail.seriesName} — {grp.groupName}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="sticky left-0 z-10 bg-[#151F29] min-w-[160px]">Team</TableHead>
                            <TableHead className="text-right">P</TableHead>
                            <TableHead className="text-right">W</TableHead>
                            <TableHead className="text-right">L</TableHead>
                            <TableHead className="text-right">T</TableHead>
                            <TableHead className="text-right">NR</TableHead>
                            <TableHead className="text-right">Pts</TableHead>
                            <TableHead className="text-right">NRR</TableHead>
                            <TableHead className="text-right">Form</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {grp.rows.map((r) => (
                            <TableRow key={r.teamName}>
                              <TableCell className="sticky left-0 z-10 bg-[#151F29] font-semibold text-white">
                                {r.teamFullName || r.teamName}
                                <span className="ml-2 text-[11px] font-mono text-[#94A3B8]">{r.teamName}</span>
                              </TableCell>
                              <TableCell className="text-right font-mono tabular-nums">{r.played}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums text-emerald-300">{r.won}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums text-red-300">{r.lost}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums">{r.tied}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums">{r.noResult}</TableCell>
                              <TableCell className="text-right font-mono font-bold text-[#ffe27a] tabular-nums">{r.points}</TableCell>
                              <TableCell className="text-right font-mono text-[#7de2ff] tabular-nums">{r.nrr}</TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex gap-1">
                                  {(r.form ?? []).slice(-5).map((f, idx) => (
                                    <span
                                      key={idx}
                                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                                        f === 'W'
                                          ? 'bg-emerald-500/25 text-emerald-300'
                                          : f === 'L'
                                            ? 'bg-red-500/25 text-red-300'
                                            : 'bg-white/10 text-[#94A3B8]'
                                      }`}
                                    >
                                      {f}
                                    </span>
                                  ))}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

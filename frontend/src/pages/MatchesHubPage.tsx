import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, ChevronRight, Globe, Radio, Sparkles, Trophy } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { MatchCategory, MatchListItem, SeriesDirectoryItem } from '@/types/cricket';

const CATEGORIES: Array<{ id: 'ALL' | MatchCategory; label: string }> = [
  { id: 'ALL', label: 'All Cricket' },
  { id: 'INTERNATIONAL', label: 'International' },
  { id: 'LEAGUE', label: 'Leagues (BBL / IPL / SA20)' },
  { id: 'DOMESTIC', label: 'Domestic' },
  { id: 'WOMEN', label: 'Women & WPL' },
];

export function MatchesHubPage() {
  const [cat, setCat] = useState<'ALL' | MatchCategory>('ALL');
  const [statusTab, setStatusTab] = useState<'live' | 'upcoming' | 'completed' | 'series'>('live');

  const { data: matchesData, isLoading: matchesLoading } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
    refetchInterval: 12000,
  });

  const { data: seriesData, isLoading: seriesLoading } = useQuery({
    queryKey: ['series-directory'],
    queryFn: () => apiRequest<{ series: SeriesDirectoryItem[] }>('/api/series'),
    staleTime: 60000,
  });

  const matches = (matchesData?.matches ?? []).filter(
    (m) => cat === 'ALL' || m.category === cat
  );
  const live = matches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  const upcoming = matches
    .filter((m) => m.status === 'UPCOMING')
    .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  const completed = matches.filter((m) => m.status === 'COMPLETED');

  const seriesList = (seriesData?.series ?? []).filter(
    (s) => cat === 'ALL' || s.category === cat
  );

  // Build clickable Series & League Columns strictly from live Cricbuzz /api/matches & /api/series
  const seriesStatsMap = new Map<
    number,
    {
      seriesId: number;
      name: string;
      leagueBadge: string;
      category: MatchCategory;
      hasPointsTable: boolean;
      liveCount: number;
      upcomingCount: number;
      completedCount: number;
    }
  >();

  for (const s of seriesList) {
    seriesStatsMap.set(s.id, {
      seriesId: s.id,
      name: s.name,
      leagueBadge: s.leagueBadge,
      category: s.category,
      hasPointsTable: s.hasPointsTable,
      liveCount: 0,
      upcomingCount: 0,
      completedCount: 0,
    });
  }

  for (const m of matches) {
    if (!m.seriesId) continue;
    let col = seriesStatsMap.get(m.seriesId);
    if (!col) {
      col = {
        seriesId: m.seriesId,
        name: m.series,
        leagueBadge: m.leagueBadge,
        category: m.category,
        hasPointsTable: ['IPL', 'WPL', 'BBL', 'SA20', 'ILT20', 'SSM', 'WC', 'CT', 'VHT', 'RANJI'].includes(m.leagueBadge),
        liveCount: 0,
        upcomingCount: 0,
        completedCount: 0,
      };
      seriesStatsMap.set(m.seriesId, col);
    }
    if (m.status === 'LIVE' || m.status === 'INNINGS_BREAK') col.liveCount += 1;
    else if (m.status === 'UPCOMING') col.upcomingCount += 1;
    else col.completedCount += 1;
  }

  const featuredColumns = Array.from(seriesStatsMap.values()).sort((a, b) => {
    const score = (c: typeof a) =>
      (c.liveCount > 0 ? 1000 : 0) +
      (c.leagueBadge === 'IPL' || c.leagueBadge === 'WPL' || c.leagueBadge === 'BBL' || c.leagueBadge === 'SA20' ? 500 : 0) +
      (/india|australia|england|sri lanka|new zealand/i.test(c.name) ? 300 : 0) +
      (c.liveCount + c.upcomingCount + c.completedCount) * 10;
    return score(b) - score(a);
  });

  const shortColumnLabel = (name: string, badge: string) => {
    if (badge === 'IPL' || badge === 'WPL' || badge === 'BBL' || badge === 'SA20' || badge === 'ILT20') {
      return name.replace(/\s+202\d(?:-\d\d)?$/, '');
    }
    const tourMatch = name.match(/^([A-Za-z\s]+?)\s+tour\s+of\s+([A-Za-z\s]+?)(?:,|\s+202\d)/i);
    if (tourMatch) {
      const abbr = (t: string) => {
        const l = t.trim().toLowerCase();
        if (l.startsWith('india women')) return 'IND-W';
        if (l.startsWith('south africa women')) return 'SA-W';
        if (l.startsWith('australia women')) return 'AUS-W';
        if (l.startsWith('new zealand women')) return 'NZ-W';
        if (l.startsWith('england women')) return 'ENG-W';
        if (l.startsWith('sri lanka women')) return 'SL-W';
        if (l.startsWith('bangladesh women')) return 'BAN-W';
        if (l.startsWith('india')) return 'IND';
        if (l.startsWith('sri lanka')) return 'SL';
        if (l.startsWith('australia')) return 'AUS';
        if (l.startsWith('new zealand')) return 'NZ';
        if (l.startsWith('england')) return 'ENG';
        if (l.startsWith('south africa')) return 'SA';
        if (l.startsWith('pakistan')) return 'PAK';
        if (l.startsWith('bangladesh')) return 'BAN';
        if (l.startsWith('west indies')) return 'WI';
        if (l.startsWith('afghanistan')) return 'AFG';
        if (l.startsWith('ireland')) return 'IRE';
        if (l.startsWith('thailand')) return 'THA';
        if (l.startsWith('uzbekistan')) return 'UZB';
        return t.trim().slice(0, 4).toUpperCase();
      };
      return `${abbr(tourMatch[2])} vs ${abbr(tourMatch[1])}`;
    }
    return name;
  };

  const renderMatches = (list: MatchListItem[], emptyText: string) =>
    matchesLoading ? (
      <div className="grid gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
      </div>
    ) : list.length === 0 ? (
      <Card>
        <CardContent className="p-8 text-center text-sm text-[#94A3B8]">{emptyText}</CardContent>
      </Card>
    ) : (
      <div className="grid gap-4 md:grid-cols-2">
        {list.map((m) => {
          const inn1 = m.inningsSummary[0];
          const inn2 = m.inningsSummary[1];
          const isLive = m.status === 'LIVE' || m.status === 'INNINGS_BREAK';
          const isDone = m.status === 'COMPLETED';
          return (
            <Card
              key={m.id}
              className="border-white/10 bg-[#151F29]/90 transition hover:border-[#B8F55B]/50"
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    {isLive ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 font-bold uppercase text-white">
                        <Radio className="h-3 w-3 animate-pulse" /> {m.status}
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
                    <Badge variant="secondary" className="text-[10px]">
                      {m.leagueBadge}
                    </Badge>
                    <span className="font-mono text-[10px] text-[#94A3B8]">{m.format}</span>
                  </div>
                  {m.seriesId ? (
                    <Link
                      to={`/series/${m.seriesId}`}
                      className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-[#7de2ff] hover:text-[#B8F55B]"
                    >
                      {m.series} <ChevronRight className="h-3 w-3" />
                    </Link>
                  ) : (
                    <span className="font-mono text-[11px] text-[#94A3B8]">{m.series}</span>
                  )}
                </div>

                <Link to={`/match/${m.id}`} className="block space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-bold text-[#F5F7FA]">{m.teamAName}</span>
                    <span className="font-score text-xl font-bold text-[#ffe27a] tabular-nums">
                      {inn1 ? `${inn1.runs}/${inn1.wickets} (${inn1.overs})` : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-base font-bold text-[#F5F7FA]">{m.teamBName}</span>
                    <span className="font-score text-xl font-bold text-white tabular-nums">
                      {inn2 ? `${inn2.runs}/${inn2.wickets} (${inn2.overs})` : '—'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs">
                    <span className={isDone ? 'font-semibold text-emerald-300' : isLive ? 'font-semibold text-[#B8F55B]' : 'text-[#7de2ff]'}>
                      {m.resultSummary || new Date(m.scheduledAt).toLocaleString()}
                    </span>
                    <span className="text-[#94A3B8]">{m.venue}</span>
                  </div>
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );

  return (
    <div className="relative z-10 min-h-screen bg-[#090D12]/90 backdrop-blur-md">
      <div className="mx-auto max-w-7xl space-y-5 px-3 pt-28 pb-28 sm:space-y-6 sm:px-6 sm:pt-32">
      <div className="space-y-2">
        <Badge variant="default">
          <Globe className="h-3.5 w-3.5" /> CRICBUZZ LIVE & SCHEDULE HUB
        </Badge>
        <h1 className="font-display text-3xl font-bold text-[#F5F7FA] sm:text-5xl">
          Matches, Schedules & <span className="text-[#B8F55B]">Series</span>
        </h1>
        <p className="text-sm text-[#94A3B8]">
          Official cricket only (no softball/tennis-ball leagues) — includes International, Leagues, Domestic, Women&apos;s cricket, and upcoming WPL.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCat(c.id)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold transition sm:px-4 ${
              cat === c.id
                ? 'bg-[#B8F55B] text-[#090D12]'
                : 'border border-white/15 bg-[#151F29] text-[#F5F7FA] hover:border-[#B8F55B]/50'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* CLICKABLE SERIES & LEAGUE COLUMNS (IND vs SL, AUS vs NZ, IPL, WPL, BBL, SA20, etc.) */}
      <div className="space-y-3 rounded-3xl border border-white/10 bg-[#111821]/85 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F7FA]">
              Select a Series or League Column
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Click any column (e.g. IND vs SL, AUS vs NZ, IPL, WPL, BBL) to open its dedicated page with only that series&apos;s Live, Upcoming &amp; Completed matches.
            </p>
          </div>
          <span className="font-mono text-xs text-[#7de2ff]">{featuredColumns.length} dedicated pages</span>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {featuredColumns.slice(0, 15).map((col) => (
            <Link
              key={col.seriesId}
              to={`/series/${col.seriesId}`}
              className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#151F29] p-3.5 transition hover:border-[#B8F55B]/60 hover:bg-[#192634]"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <Badge variant="secondary" className="text-[10px]">
                    {col.leagueBadge}
                  </Badge>
                  {col.hasPointsTable && (
                    <span className="text-[9px] font-bold uppercase text-[#FFB547]">Table</span>
                  )}
                </div>
                <div className="font-display text-sm font-bold text-[#F5F7FA] group-hover:text-[#B8F55B] transition leading-snug line-clamp-2">
                  {shortColumnLabel(col.name, col.leagueBadge)}
                </div>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                {col.liveCount > 0 && (
                  <span className="rounded-full bg-red-600/25 px-1.5 py-0.5 font-bold text-red-300">
                    {col.liveCount} Live
                  </span>
                )}
                {col.upcomingCount > 0 && (
                  <span className="rounded-full bg-[#FFB547]/15 px-1.5 py-0.5 text-[#FFB547]">
                    {col.upcomingCount} Next
                  </span>
                )}
                {col.completedCount > 0 && (
                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300">
                    {col.completedCount} Done
                  </span>
                )}
                {col.liveCount + col.upcomingCount + col.completedCount === 0 && (
                  <span className="text-[#7de2ff]">Open page →</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>

      <Tabs value={statusTab} onValueChange={(v) => setStatusTab(v as typeof statusTab)} className="space-y-5">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap sm:w-auto sm:flex-wrap">
          <TabsTrigger value="live">
            <Radio className="mr-1 h-3.5 w-3.5 text-red-400" /> Live ({live.length})
          </TabsTrigger>
          <TabsTrigger value="upcoming">
            <Calendar className="mr-1 h-3.5 w-3.5 text-[#FFB547]" /> Upcoming Schedule ({upcoming.length})
          </TabsTrigger>
          <TabsTrigger value="completed">
            <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-400" /> Completed ({completed.length})
          </TabsTrigger>
          <TabsTrigger value="series">
            <Trophy className="mr-1 h-3.5 w-3.5 text-[#7de2ff]" /> Series & Points Tables ({seriesList.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="live">
          {renderMatches(live, 'No matches are currently live in this category.')}
        </TabsContent>
        <TabsContent value="upcoming">
          {renderMatches(upcoming, 'No upcoming scheduled fixtures in this category yet.')}
        </TabsContent>
        <TabsContent value="completed">
          {renderMatches(completed, 'No recently completed results in this category.')}
        </TabsContent>
        <TabsContent value="series">
          {seriesLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
            </div>
          ) : seriesList.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-[#94A3B8]">
                No series found for this category.
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {seriesList.map((s) => (
                <Link key={s.id} to={`/series/${s.id}`} className="block group">
                  <Card className="h-full border-white/10 bg-[#151F29]/90 transition hover:border-[#B8F55B]/50 hover:bg-[#192634]">
                    <CardContent className="flex h-full flex-col justify-between p-5 gap-3">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge variant="secondary" className="text-[10px]">
                              {s.leagueBadge}
                            </Badge>
                            {s.category === 'WOMEN' && (
                              <Badge variant="default" className="text-[10px]">
                                <Sparkles className="h-3 w-3" /> WOMEN
                              </Badge>
                            )}
                          </div>
                          {s.hasPointsTable && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFB547]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FFB547]">
                              <Trophy className="h-2.5 w-2.5" /> Points Table
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-bold text-[#F5F7FA] group-hover:text-[#B8F55B] transition">
                          {s.name}
                        </h3>
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                        <span>{s.monthLabel || s.category}</span>
                        <span className="inline-flex items-center gap-0.5 text-[#7de2ff]">
                          View all matches <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
}

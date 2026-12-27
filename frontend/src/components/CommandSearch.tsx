import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pickFeaturedMatch } from '@/hooks/useActiveMatch';
import { useQueries, useQuery } from '@tanstack/react-query';
import { Flame, Radio, Search, Sparkles, Trophy, UserCheck } from 'lucide-react';
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import type { BatterStats, BowlerStats, MatchCentrePayload, MatchListItem } from '@/types/cricket';

export function CommandSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const { openPlayerBio } = useApp();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const { data: matchesData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
    enabled: open,
    refetchInterval: open ? 8000 : false,
  });

  // Strict live-only filtering: never mix past/completed matches into live search
  const liveMatches = (matchesData?.matches ?? []).filter(
    (m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK'
  );

  // Query active match centres across all live matches so active batters/bowlers are searchable live
  const liveCentreQueries = useQueries({
    queries: liveMatches.slice(0, 6).map((m) => ({
      queryKey: ['match-centre', m.id],
      queryFn: () => apiRequest<MatchCentrePayload>(`/api/matches/${m.id}`),
      enabled: open,
      staleTime: 4000,
    })),
  });

  const q = query.trim().toLowerCase();
  const filteredMatches = liveMatches.filter((m) =>
    q
      ? m.title.toLowerCase().includes(q) ||
      m.teamAShort.toLowerCase().includes(q) ||
      m.teamBShort.toLowerCase().includes(q) ||
      m.teamAName.toLowerCase().includes(q) ||
      m.teamBName.toLowerCase().includes(q) ||
      m.series.toLowerCase().includes(q)
      : true
  );

  const seenPlayers = new Set<string>();
  const livePlayers: Array<{
    name: string;
    matchTitle: string;
    matchId: string;
    batter?: BatterStats;
    bowler?: BowlerStats;
  }> = [];

  for (const res of liveCentreQueries) {
    const centre = res.data;
    if (!centre) continue;
    const activeSc = centre.scorecards?.[centre.scorecards.length - 1];
    if (!activeSc) continue;

    for (const bt of activeSc.batters) {
      const k = `${centre.match.id}:${bt.name.toLowerCase()}`;
      if (!seenPlayers.has(k)) {
        seenPlayers.add(k);
        const bwMatch = activeSc.bowlers.find((b) => b.name === bt.name);
        livePlayers.push({
          name: bt.name,
          matchTitle: `${centre.match.teamAShort} vs ${centre.match.teamBShort}`,
          matchId: centre.match.id,
          batter: bt,
          bowler: bwMatch,
        });
      }
    }
    for (const bw of activeSc.bowlers) {
      const k = `${centre.match.id}:${bw.name.toLowerCase()}`;
      if (!seenPlayers.has(k)) {
        seenPlayers.add(k);
        livePlayers.push({
          name: bw.name,
          matchTitle: `${centre.match.teamAShort} vs ${centre.match.teamBShort}`,
          matchId: centre.match.id,
          bowler: bw,
        });
      }
    }
  }

  const filteredPlayers = livePlayers
    .filter((p) => (q ? p.name.toLowerCase().includes(q) || p.matchTitle.toLowerCase().includes(q) : true))
    .slice(0, 12);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs text-[#94A3B8] transition hover:border-[#B8F55B]/40 hover:text-white xl:flex"
      >
        <Search className="h-3.5 w-3.5 text-[#B8F55B]" />
        <span>Live search...</span>
        <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-white">Ctrl+K</kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-[11px] text-[#94A3B8]">
          <span className="flex items-center gap-1.5 font-semibold text-[#B8F55B]">
            <Radio className="h-3 w-3 animate-pulse text-red-500" /> LIVE MATCHES & PLAYERS ONLY
          </span>
          <span>Past fixtures excluded from live feed</span>
        </div>
        <CommandInput
          placeholder="Search live matches, teams, or active players..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          {filteredMatches.length === 0 && filteredPlayers.length === 0 && (
            <div className="px-4 py-6 text-center text-xs text-[#94A3B8]">
              No live match or active player matched "{query}". Completed matches appear in Recent Results.
            </div>
          )}

          {filteredMatches.length > 0 && (
            <CommandGroup heading={`Ongoing Live Matches (${filteredMatches.length})`}>
              {filteredMatches.map((m) => (
                <CommandItem
                  key={m.id}
                  onSelect={() => {
                    setOpen(false);
                    navigate(`/match/${m.id}`);
                  }}
                >
                  <span className="flex items-center gap-2">
                    <Radio className="h-4 w-4 text-red-500" />
                    <span>
                      {m.teamAShort} vs {m.teamBShort}{' '}
                      <span className="text-xs text-[#94A3B8]">• {m.series}</span>
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Badge variant="live" className="text-[10px]">
                      {m.status}
                    </Badge>
                    <span className="font-mono text-xs text-[#B8F55B]">{m.liveScoreText}</span>
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {filteredPlayers.length > 0 && (
            <CommandGroup heading="Active Players in Live Matches (Click for Career Bio)">
              {filteredPlayers.map((p) => (
                <CommandItem
                  key={`${p.matchId}-${p.name}`}
                  onSelect={() => {
                    setOpen(false);
                    openPlayerBio({ name: p.name, liveBatter: p.batter, liveBowler: p.bowler });
                  }}
                >
                  <span className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#7de2ff]" />
                    <span>
                      {p.name}{' '}
                      <span className="text-xs text-[#94A3B8]">({p.matchTitle})</span>
                    </span>
                  </span>
                  <span className="font-mono text-xs text-[#FFB547]">
                    {p.batter
                      ? `${p.batter.runs}(${p.batter.balls})`
                      : p.bowler
                        ? `${p.bowler.wickets}-${p.bowler.runsConceded}`
                        : 'LIVE'}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          <CommandGroup heading="Quick Destinations">
            <CommandItem onSelect={() => { const f = pickFeaturedMatch(matchesData?.matches ?? []); setOpen(false); navigate(f ? `/match/${f.id}` : '/match'); }}>
              <span className="flex items-center gap-2">
                <Flame className="h-4 w-4 text-[#FFB547]" /> Match Centre — {pickFeaturedMatch(matchesData?.matches ?? [])?.title ?? 'Featured Match'}
              </span>
            </CommandItem>
            <CommandItem onSelect={() => { setOpen(false); navigate('/analytics'); }}>
              <span className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#B8F55B]" /> Player Analytics & 2D/3D Charts
              </span>
            </CommandItem>
            <CommandItem onSelect={() => { setOpen(false); navigate('/voice'); }}>
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#7de2ff]" /> Krikbuzz Voice & Simple Mode
              </span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}

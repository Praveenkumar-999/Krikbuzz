import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/services/api';
import type { MatchListItem } from '@/types/cricket';

export function pickFeaturedMatch(matches: MatchListItem[]): MatchListItem | undefined {
  return (
    matches.find((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK') ??
    matches.find((m) => m.status === 'COMPLETED') ??
    matches[0]
  );
}

export function useActiveMatch(requestedId?: string) {
  const { data, isLoading } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
  });

  const matches = data?.matches ?? [];
  const featured = pickFeaturedMatch(matches);

  const match =
    (requestedId ? matches.find((m) => m.id === requestedId) : undefined) ?? featured;

  const matchId =
    match?.id ??
    (requestedId && requestedId !== 'demo' ? requestedId : featured?.id ?? 'demo');

  return { matches, match, featured, matchId, isLoading };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest, getWebSocketUrl } from '@/services/api';
import type { BallRecord, ChatMessageItem } from '@/types/cricket';

export type SocketConnectionState = 'connecting' | 'live' | 'catching_up' | 'reconnecting' | 'offline_simulated';

export interface CatchupBanner {
  missedCount: number;
  runs: number;
  wickets: number;
  fours: number;
  sixes: number;
  summaryText: string;
}

interface UseMatchSocketOptions {
  matchId: string;
  initialSeq?: number;
  silentMode?: boolean;
  onLiveBall?: (ball: BallRecord) => void;
  onChatEvent?: (msg: ChatMessageItem) => void;
  onReactionEvent?: (payload: { messageId: string; reactions: Record<string, number> }) => void;
  onAICommentary?: (payload: { seq: number; textEn: string; textTe?: string; textHi?: string; provider: string }) => void;
}

export function useMatchSocket({
  matchId,
  initialSeq = 0,
  silentMode = false,
  onLiveBall,
  onChatEvent,
  onReactionEvent,
  onAICommentary,
}: UseMatchSocketOptions) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SocketConnectionState>('connecting');
  const [connectedFans, setConnectedFans] = useState<number>(1);
  const [lastSeq, setLastSeq] = useState<number>(() => {
    const saved = Number.parseInt(localStorage.getItem(`krik_seq_${matchId}`) ?? '0', 10);
    return Number.isFinite(saved) && saved > 0 ? saved : initialSeq;
  });
  const [catchupProgress, setCatchupProgress] = useState<number>(100);
  const [catchupTargetCount, setCatchupTargetCount] = useState<number>(0);
  const [catchupReplayedCount, setCatchupReplayedCount] = useState<number>(0);
  const [catchupBanner, setCatchupBanner] = useState<CatchupBanner | null>(null);
  const [lastHeartbeatAt, setLastHeartbeatAt] = useState<number>(Date.now());
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(false);

  const lastSeqRef = useRef<number>(lastSeq);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const catchingUpRef = useRef<boolean>(false);
  const catchupStartSeqRef = useRef<number>(0);
  const callbacksRef = useRef({ onLiveBall, onChatEvent, onReactionEvent, onAICommentary });

  callbacksRef.current = { onLiveBall, onChatEvent, onReactionEvent, onAICommentary };

  useEffect(() => {
    if (initialSeq > 0 && lastSeqRef.current === 0) {
      lastSeqRef.current = initialSeq;
      setLastSeq(initialSeq);
      localStorage.setItem(`krik_seq_${matchId}`, String(initialSeq));
    }
  }, [initialSeq, matchId]);

  const connect = useCallback(() => {
    if (simulatedOffline) return;

    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setStatus((prev) => (prev === 'reconnecting' ? 'reconnecting' : 'connecting'));
    const since = lastSeqRef.current;
    const url = getWebSocketUrl(matchId, since);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      reconnectAttemptRef.current = 0;
      setLastHeartbeatAt(Date.now());
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as Record<string, unknown>;
        const type = String(msg.type ?? '');

        if (type === 'connected') {
          setConnectedFans(Number(msg.connectedFans ?? 1));
          const serverSeq = Number(msg.currentSeq ?? 0);
          if (serverSeq > 0 && lastSeqRef.current > serverSeq) {
            lastSeqRef.current = serverSeq;
            setLastSeq(serverSeq);
            localStorage.setItem(`krik_seq_${matchId}`, String(serverSeq));
          }
          setStatus(catchingUpRef.current ? 'catching_up' : 'live');
          return;
        }

        if (type === 'heartbeat') {
          setConnectedFans(Number(msg.connectedFans ?? 1));
          setLastHeartbeatAt(Date.now());
          return;
        }

        if (type === 'catchup_start') {
          catchingUpRef.current = true;
          catchupStartSeqRef.current = Number(msg.fromSeq ?? lastSeqRef.current + 1);
          const count = Number(msg.count ?? 0);
          setCatchupTargetCount(count);
          setCatchupReplayedCount(0);
          setCatchupProgress(count > 0 ? 5 : 100);
          setStatus('catching_up');
          return;
        }

        if (type === 'ball') {
          const ball = msg as unknown as BallRecord;
          // Strict sequence deduplication
          if (ball.seq <= lastSeqRef.current) return;
          lastSeqRef.current = ball.seq;
          setLastSeq(ball.seq);
          localStorage.setItem(`krik_seq_${matchId}`, String(ball.seq));

          if (catchingUpRef.current) {
            setCatchupReplayedCount((c) => {
              const next = c + 1;
              setCatchupProgress(
                catchupTargetCount > 0 ? Math.min(99, Math.round((next / catchupTargetCount) * 100)) : 100
              );
              return next;
            });
          } else {
            callbacksRef.current.onLiveBall?.(ball);
          }

          // Keep match centre & analytics synced from DB state
          void queryClient.invalidateQueries({ queryKey: ['match-centre', matchId] });
          void queryClient.invalidateQueries({ queryKey: ['matches'] });
          void queryClient.invalidateQueries({ queryKey: ['leaderboard', matchId] });
          return;
        }

        if (type === 'catchup_complete') {
          const missedCount = Number(msg.missedCount ?? 0);
          catchingUpRef.current = false;
          setCatchupProgress(100);
          setStatus('live');
          void queryClient.invalidateQueries({ queryKey: ['match-centre', matchId] });

          if (missedCount > 0) {
            const sinceForCapsule = Math.max(0, catchupStartSeqRef.current - 1);
            apiRequest<CatchupBanner>(`/api/matches/${matchId}/catchup?since=${sinceForCapsule}`)
              .then((banner) => {
                if (banner.missedCount > 0) {
                  setCatchupBanner(banner);
                }
              })
              .catch(() => {});
          }
          return;
        }

        if (type === 'ai_commentary') {
          callbacksRef.current.onAICommentary?.(
            msg as unknown as { seq: number; textEn: string; textTe?: string; textHi?: string; provider: string }
          );
          void queryClient.invalidateQueries({ queryKey: ['match-centre', matchId] });
          return;
        }

        if (type === 'chat' && msg.message) {
          callbacksRef.current.onChatEvent?.(msg.message as ChatMessageItem);
          return;
        }

        if (type === 'chat_reaction') {
          callbacksRef.current.onReactionEvent?.({
            messageId: String(msg.messageId),
            reactions: (msg.reactions as Record<string, number>) ?? {},
          });
        }
      } catch {
        // ignore malformed message
      }
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
      if (simulatedOffline) {
        setStatus('offline_simulated');
        return;
      }
      setStatus('reconnecting');
      const attempt = reconnectAttemptRef.current;
      reconnectAttemptRef.current = attempt + 1;
      const hasExplicitWs = Boolean(import.meta.env.VITE_WS_URL);
      // On static/serverless hosts (e.g. Vercel without VITE_WS_URL), back off smoothly
      // after 2 failed attempts so Match Centre stays responsive via HTTP polling.
      const delayMs = !hasExplicitWs && attempt >= 2
        ? 60000
        : silentMode
          ? Math.min(12000, 2000 * Math.pow(1.6, attempt))
          : Math.min(8000, 1000 * Math.pow(1.5, attempt));
      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, delayMs);
    };
  }, [matchId, queryClient, silentMode, simulatedOffline, catchupTargetCount]);

  useEffect(() => {
    connect();
    return () => {
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  const toggleSimulatedOffline = () => {
    if (!simulatedOffline) {
      setSimulatedOffline(true);
      setStatus('offline_simulated');
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    } else {
      setSimulatedOffline(false);
      setStatus('reconnecting');
    }
  };

  return {
    status,
    connectedFans,
    lastSeq,
    catchupProgress,
    catchupReplayedCount,
    catchupTargetCount,
    catchupBanner,
    dismissCatchupBanner: () => setCatchupBanner(null),
    lastHeartbeatAt,
    simulatedOffline,
    toggleSimulatedOffline,
  };
}

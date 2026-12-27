import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { AlertTriangle, MessageSquare, Send, ShieldCheck, Users } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { useMatchSocket } from '@/hooks/useMatchSocket';
import { useActiveMatch } from '@/hooks/useActiveMatch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { ChatMessageItem } from '@/types/cricket';

const REACTIONS = ['🔥', '🏏', '👏', '😱', '💯'];

export function StadiumPage() {
  const { user, setAuthModalOpen, silentMode } = useApp();
  const queryClient = useQueryClient();
  const { match, matchId } = useActiveMatch();
  const [room, setRoom] = useState<string>('ALL');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [moderationWarning, setModerationWarning] = useState<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<ChatMessageItem[]>([]);

  const { data } = useQuery({
    queryKey: ['chat', matchId, room],
    queryFn: () =>
      apiRequest<{
        messages: ChatMessageItem[];
        fanPulse: {
          isFanSentimentOnly: boolean;
          disclaimer: string;
          mostDiscussedPlayer: string;
          popularReactions: Array<{ emoji: string; count: number }>;
          teamSupport: Record<string, number>;
          trendingTopics: string[];
        };
      }>(`/api/matches/${matchId}/chat?room=${room}`),
    enabled: Boolean(matchId),
    refetchInterval: silentMode ? 15000 : 10000,
  });

  useEffect(() => {
    if (data?.messages) {
      setLiveMessages(data.messages);
    }
  }, [data?.messages]);

  const socket = useMatchSocket({
    matchId,
    silentMode,
    onChatEvent: (msg) => {
      if (room === 'ALL' || msg.room === room) {
        setLiveMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
      void queryClient.invalidateQueries({ queryKey: ['chat', matchId, room] });
    },
    onReactionEvent: ({ messageId, reactions }) => {
      setLiveMessages((prev) =>
        prev.map((m) => (m.id === messageId ? { ...m, reactions } : m))
      );
    },
  });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!text.trim() || sending) return;

    setModerationWarning(null);
    setSending(true);
    try {
      await apiRequest(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text, room }),
      });
      setText('');
      await queryClient.invalidateQueries({ queryKey: ['chat', matchId, room] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message';
      setModerationWarning(msg);
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    try {
      await apiRequest(`/api/matches/${matchId}/chat/${messageId}/react`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
    } catch {
      toast.error('Reaction failed');
    }
  };

  const pulse = data?.fanPulse;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="default" className="mb-2">
            <ShieldCheck className="h-3.5 w-3.5" /> AI-MODERATED STADIUM • MAX 5 MSGS / 10S
          </Badge>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Live Fan <span className="text-[#B8F55B]">Stadium</span>
          </h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#151F29] px-4 py-2 text-xs">
          <Users className="h-4 w-4 text-[#B8F55B]" />
          <span className="font-mono font-bold text-[#F5F7FA]">{socket.connectedFans}</span>
          <span className="text-[#94A3B8]">fans online</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Chat Stream */}
        <Card className="lg:col-span-8 flex flex-col">
          <CardHeader className="border-b border-white/10 pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-1.5">
                {[
                  { id: 'ALL', label: 'Global Stadium' },
                  { id: match?.teamAShort ?? 'IND', label: `${match?.teamAName ?? 'Home'} Room` },
                  { id: match?.teamBShort ?? 'SL', label: `${match?.teamBName ?? 'Away'} Room` },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoom(r.id)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      room === r.id ? 'bg-[#B8F55B] text-[#090D12]' : 'bg-[#090D12] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <Badge variant="verified">Moderation Active</Badge>
            </div>
          </CardHeader>

          <CardContent className="flex-1 space-y-3 pt-4 max-h-[460px] overflow-y-auto">
            {liveMessages.map((m) => (
              <div key={m.id} className="rounded-2xl border border-white/[0.06] bg-[#090D12]/70 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B8F55B]/20 font-bold text-[#B8F55B]">
                      {m.user.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className="font-semibold text-[#F5F7FA]">{m.user.name}</span>
                    <span className="rounded-full bg-[#151F29] px-2 py-0.5 text-[10px] text-[#94A3B8]">
                      {m.room}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#94A3B8]">
                    {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-[#F5F7FA]">{m.text}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {REACTIONS.map((emoji) => {
                    const count = Number(m.reactions?.[emoji] ?? 0);
                    return (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => void handleReact(m.id, emoji)}
                        className="rounded-full border border-white/10 bg-[#151F29] px-2 py-0.5 text-xs hover:border-[#B8F55B]/50"
                      >
                        {emoji} {count > 0 && <span className="ml-0.5 font-mono text-[11px]">{count}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>

          <div className="border-t border-white/10 p-4 space-y-2.5">
            {moderationWarning && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2 text-xs text-red-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{moderationWarning}</span>
              </div>
            )}
            <form onSubmit={handleSend} className="flex gap-2">
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={user ? `Message ${room} room (max 5 msgs / 10s)...` : 'Sign in to join the live stadium chat...'}
              />
              <Button type="submit" disabled={sending}>
                <Send className="h-4 w-4" />
                {user ? 'Send' : 'Sign In'}
              </Button>
            </form>
          </div>
        </Card>

        {/* Fan Pulse Sentiment Sidebar */}
        <Card className="lg:col-span-4 h-fit">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-[#FFB547]" /> Fan Pulse
            </CardTitle>
            <p className="text-[11px] text-[#FFB547]">
              {pulse?.disclaimer ?? 'Fan sentiment only — not match win probability.'}
            </p>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-xl bg-[#090D12] p-3">
              <div className="text-xs text-[#94A3B8]">Most Discussed Player</div>
              <div className="mt-1 font-display text-xl font-bold text-[#B8F55B]">
                {pulse?.mostDiscussedPlayer ?? 'Virat Kohli'}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold">
                <span className="text-[#B8F55B]">IND {pulse?.teamSupport?.IND ?? 62}%</span>
                <span className="text-[#FFB547]">{pulse?.teamSupport?.SL ?? 38}% SL</span>
              </div>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-[#090D12]">
                <div style={{ width: `${pulse?.teamSupport?.IND ?? 62}%` }} className="bg-[#B8F55B]" />
                <div style={{ width: `${pulse?.teamSupport?.SL ?? 38}%` }} className="bg-[#FFB547]" />
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs text-[#94A3B8]">Trending Stadium Topics</div>
              <div className="flex flex-wrap gap-1.5">
                {(pulse?.trendingTopics ?? ['Powerplay', 'Kohli', 'Predictor']).map((topic) => (
                  <Badge key={topic} variant="secondary">#{topic}</Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

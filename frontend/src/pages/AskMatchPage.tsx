import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Database, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { MatchListItem } from '@/types/cricket';

interface QAItem {
  id: string;
  question: string;
  answer: string;
  toolUsed: string;
  provider: string;
  verifiedData: Record<string, unknown>;
}

const SUGGESTED_QUESTIONS = [
  'Who is the top scorer?',
  'How many sixes have been hit?',
  'What happened in the last three overs?',
  'Who has the best strike rate?',
  'How many wickets have fallen?',
  'Which bowler has the best economy?',
  'How many runs came from boundaries?',
  'What is the current required run rate?',
];

export function AskMatchPage() {
  const [matchId, setMatchId] = useState('demo');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<QAItem[]>([]);

  const { data: matchesData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
  });
  const selectableMatches = matchesData?.matches ?? [];

  const ask = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;
    setInput('');
    setLoading(true);
    try {
      const res = await apiRequest<{
        answer: string;
        toolUsed: string;
        grounded: boolean;
        verifiedData: Record<string, unknown>;
        provider: string;
      }>(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: q }),
      });

      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          question: q,
          answer: res.answer,
          toolUsed: res.toolUsed,
          provider: res.provider,
          verifiedData: res.verifiedData,
        },
        ...prev,
      ]);
    } catch (err) {
      setHistory((prev) => [
        {
          id: `${Date.now()}`,
          question: q,
          answer: err instanceof Error ? err.message : 'Unable to query match database.',
          toolUsed: 'error',
          provider: 'error',
          verifiedData: {},
        },
        ...prev,
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="default" className="mb-2">
            <ShieldCheck className="h-3.5 w-3.5" /> GROUNDED DB QUERY ENGINE
          </Badge>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            Ask the <span className="text-[#B8F55B]">Match</span>
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Every answer is retrieved via parameterized database tools. Never guesses or fabricates numbers.
          </p>
        </div>

        <select
          aria-label="Select match context"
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

      {/* Input & Suggested Questions */}
      <Card>
        <CardContent className="space-y-4 pt-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(input);
            }}
            className="flex gap-2"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about verified live match stats..."
            />
            <Button type="submit" disabled={loading}>
              <Send className="h-4 w-4" />
              {loading ? 'Querying...' : 'Ask'}
            </Button>
          </form>

          <div className="flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void ask(q)}
                className="rounded-full border border-white/10 bg-[#090D12] px-3 py-1.5 text-xs text-[#94A3B8] transition hover:border-[#B8F55B]/50 hover:text-[#F5F7FA]"
              >
                {q}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Conversation History */}
      <div className="space-y-4">
        {history.length === 0 ? (
          <Card className="border-dashed border-white/15 bg-[#111821]">
            <CardContent className="py-12 text-center">
              <Sparkles className="mx-auto h-10 w-10 text-[#B8F55B]" />
              <h3 className="mt-3 font-display text-lg font-semibold">Ask a verified cricket question</h3>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Click any chip above or ask an out-of-scope question like “What is the weather tomorrow?” to see strict refusal guardrails.
              </p>
            </CardContent>
          </Card>
        ) : (
          history.map((item) => (
            <Card key={item.id}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base text-[#B8F55B]">Q: {item.question}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="verified">
                      <Database className="h-3 w-3" /> Tool: {item.toolUsed}
                    </Badge>
                    <Badge variant="secondary">{item.provider}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-base leading-relaxed text-[#F5F7FA]">{item.answer}</p>
                {Object.keys(item.verifiedData).length > 0 && (
                  <details className="rounded-xl border border-white/10 bg-[#090D12] p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-[#94A3B8] hover:text-[#F5F7FA]">
                      Inspect Verified Database Source Context
                    </summary>
                    <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-[#B8F55B]">
                      {JSON.stringify(item.verifiedData, null, 2)}
                    </pre>
                  </details>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

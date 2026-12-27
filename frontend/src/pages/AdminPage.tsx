import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Activity, Cpu, Pause, Play, RefreshCw, ShieldAlert, StepForward, Users, Zap } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface AdminOverview {
  matches: Array<{
    id: string;
    title: string;
    status: string;
    currentInnings: number;
    lastSeq: number;
    simulatorPaused: boolean;
    cycleNumber: number;
  }>;
  websocket: {
    totalConnectedClients: number;
    byMatch: Record<string, number>;
    totalMessagesDelivered: number;
  };
  pubsubMode: string;
  ai: {
    activeProvider: string;
    totalCalls: number;
    fallbackCalls: number;
    errors: number;
    avgLatencyMs: number;
  };
  moderation: {
    totalChecked: number;
    totalBlocked: number;
    blockRatePct: number;
    recentBlocks: Array<{ id: string; reason: string | null; provider: string; createdAt: string; user: { name: string } }>;
  };
  totals: { balls: number; predictions: number; chatMessages: number };
  system: { uptimeSeconds: number; rssMb: number; heapUsedMb: number; nodeVersion: string };
  recentLogs: Array<{ ts: string; level: string; msg: string }>;
}

export function AdminPage() {
  const { user, setAuthModalOpen } = useApp();
  const queryClient = useQueryClient();

  const isAdmin = user?.role === 'ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    enabled: isAdmin,
    queryFn: () => apiRequest<AdminOverview>('/api/admin/overview'),
    refetchInterval: 4000,
  });

  const { data: syncStatus } = useQuery({
    queryKey: ['sync-status'],
    enabled: isAdmin,
    queryFn: () =>
      apiRequest<{
        enabled: boolean;
        activeProvider: string;
        configuredKeys: { cricbuzzRapidApi: boolean; cricketData: boolean; publicRssFallback: boolean };
        lastSyncAt: string | null;
        lastSyncStatus: string;
        lastError: string | null;
        syncedLiveCount: number;
        syncedMatchIds: string[];
      }>('/api/sync/status'),
    refetchInterval: 10000,
  });

  const triggerExternalSync = async () => {
    try {
      await apiRequest('/api/sync/trigger', { method: 'POST' });
      toast.success('Synced external live cricket feed!');
      await queryClient.invalidateQueries({ queryKey: ['sync-status'] });
      await queryClient.invalidateQueries({ queryKey: ['matches'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'External feed sync failed');
    }
  };

  const demoMatch = data?.matches.find((m) => m.id === 'demo') ?? data?.matches[0];

  const runSimAction = async (action: 'step' | 'pause' | 'resume' | 'burst', count = 1) => {
    if (!demoMatch || demoMatch.id !== 'demo') {
      toast.info('Local ball simulator is disabled while Cricbuzz real-time sync is active.');
      return;
    }
    try {
      await apiRequest(`/api/matches/${demoMatch.id}/simulate`, {
        method: 'POST',
        body: JSON.stringify({ action, count }),
      });
      toast.success(`Simulator action executed: ${action}`);
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] });
      await queryClient.invalidateQueries({ queryKey: ['match-centre', demoMatch.id] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Admin action failed');
    }
  };

  if (!user || !isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-32 text-center">
        <ShieldAlert className="mx-auto h-14 w-14 text-[#FFB547]" />
        <h1 className="mt-4 font-display text-3xl font-bold">Admin Authorization Required</h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          All simulator controls and telemetry endpoints strictly reject FAN accounts (HTTP 403). Sign in as Admin to access Match Control.
        </p>
        {!user && (
          <Button onClick={() => setAuthModalOpen(true)} className="mt-6">
            Sign In as Admin
          </Button>
        )}
      </div>
    );
  }

  const hasDemoMatch = Boolean(data?.matches.some((m) => m.id === 'demo'));

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Badge variant="amber" className="mb-2">ADMIN MISSION CONTROL</Badge>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            System & Simulator <span className="text-[#B8F55B]">Operations</span>
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" asChild>
            <a href="/evaluation">Evaluation Checklist</a>
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void triggerExternalSync()}>
            <RefreshCw className="h-3.5 w-3.5 text-[#7de2ff]" /> Sync Real Cricket Feed
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void triggerExternalSync()}>
            <RefreshCw className="h-3.5 w-3.5 text-[#7de2ff]" /> Sync Real Cricket Feed
          </Button>
          {hasDemoMatch && (
            <>
              <Button size="sm" onClick={() => void runSimAction('step')}>
                <StepForward className="h-3.5 w-3.5" /> Generate 1 Ball
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void runSimAction('burst', 6)}>
                <Zap className="h-3.5 w-3.5 text-[#B8F55B]" /> Burst 1 Over (6 Balls)
              </Button>
              {demoMatch?.simulatorPaused ? (
                <Button size="sm" variant="amber" onClick={() => void runSimAction('resume')}>
                  <Play className="h-3.5 w-3.5" /> Resume Auto-Sim
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => void runSimAction('pause')}>
                  <Pause className="h-3.5 w-3.5" /> Pause Auto-Sim
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      {isLoading || !data ? (
        <p className="text-sm text-[#94A3B8]">Loading admin telemetry...</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>Connected WebSocket Fans</span>
                  <Users className="h-4 w-4 text-[#B8F55B]" />
                </div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#B8F55B]">
                  {data.websocket.totalConnectedClients}
                </div>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  Delivered: {data.websocket.totalMessagesDelivered} frames ({data.pubsubMode})
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>{hasDemoMatch ? 'Demo Match State' : 'Featured Cricbuzz Match'}</span>
                  <Activity className="h-4 w-4 text-[#FFB547]" />
                </div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#F5F7FA]">
                  #{demoMatch?.lastSeq ?? 0}
                </div>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  {demoMatch?.title ?? '—'} • {demoMatch?.status ?? 'SYNCED'}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>Moderation Guardrails</span>
                  <ShieldAlert className="h-4 w-4 text-red-400" />
                </div>
                <div className="mt-2 font-mono text-3xl font-bold text-[#F5F7FA]">
                  {data.moderation.totalBlocked} / {data.moderation.totalChecked}
                </div>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  Blocked ({data.moderation.blockRatePct}% block rate)
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-5">
                <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                  <span>AI Engine & System</span>
                  <Cpu className="h-4 w-4 text-[#B8F55B]" />
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-[#B8F55B] uppercase">
                  {data.ai.activeProvider}
                </div>
                <div className="mt-1 text-xs text-[#94A3B8]">
                  RAM {data.system.rssMb}MB • Uptime {data.system.uptimeSeconds}s
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Recent Moderation Blocks</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {data.moderation.recentBlocks.length === 0 ? (
                  <p className="text-[#94A3B8]">No blocked chat messages recorded yet.</p>
                ) : (
                  data.moderation.recentBlocks.map((b) => (
                    <div key={b.id} className="flex items-center justify-between rounded-xl bg-[#090D12] p-3">
                      <div>
                        <span className="font-semibold text-red-300">{b.user.name}</span>
                        <p className="text-[#94A3B8]">{b.reason}</p>
                      </div>
                      <Badge variant="secondary">{b.provider}</Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Structured Event Logs</CardTitle>
              </CardHeader>
              <CardContent className="max-h-64 overflow-y-auto space-y-1.5 font-mono text-[11px]">
                {data.recentLogs.map((l, idx) => (
                  <div key={idx} className="rounded bg-[#090D12] px-2.5 py-1.5 text-[#94A3B8]">
                    <span className="text-[#B8F55B]">[{l.level}]</span> {l.msg}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {syncStatus && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-[#7de2ff]" /> External Live Cricket Sync (Cricbuzz API / Public RSS)
                  </CardTitle>
                  <Badge variant={syncStatus.lastSyncStatus === 'ok' ? 'verified' : 'amber'}>
                    Provider: {syncStatus.activeProvider.toUpperCase()}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 text-xs sm:grid-cols-4">
                <div className="rounded-xl bg-[#090D12] p-3">
                  <div className="text-[#94A3B8]">Live Matches Synced</div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[#B8F55B]">{syncStatus.syncedLiveCount}</div>
                </div>
                <div className="rounded-xl bg-[#090D12] p-3">
                  <div className="text-[#94A3B8]">Last Sync Status</div>
                  <div className="mt-1 font-mono text-sm font-bold text-white uppercase">{syncStatus.lastSyncStatus}</div>
                </div>
                <div className="rounded-xl bg-[#090D12] p-3">
                  <div className="text-[#94A3B8]">Cricbuzz RapidAPI Key</div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#FFB547]">
                    {syncStatus.configuredKeys.cricbuzzRapidApi ? 'CONFIGURED' : 'NOT SET (Using RSS)'}
                  </div>
                </div>
                <div className="rounded-xl bg-[#090D12] p-3">
                  <div className="text-[#94A3B8]">Last Sync Time</div>
                  <div className="mt-1 font-mono text-[11px] text-[#7de2ff]">
                    {syncStatus.lastSyncAt ? new Date(syncStatus.lastSyncAt).toLocaleTimeString() : 'Not yet synced'}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

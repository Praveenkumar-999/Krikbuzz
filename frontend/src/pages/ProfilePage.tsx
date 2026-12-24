import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Award, Heart, MessageSquare, Shield, Trophy, User as UserIcon } from 'lucide-react';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';

interface FullProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: 'FAN' | 'ADMIN';
  preferredLanguage: string;
  silentMode: boolean;
  grandparentMode: boolean;
  favourites: Array<{ id: string; teamShort: string; teamName: string }>;
  achievements: Array<{ id: string; code: string; title: string; description: string; earnedAt: string }>;
  stats: {
    chatMessagesCount: number;
    totalPredictionsCount: number;
    totalPoints: number;
  };
}

const TEAMS = [
  { short: 'IND', name: 'India' },
  { short: 'SL', name: 'Sri Lanka' },
  { short: 'AUS', name: 'Australia' },
  { short: 'MI', name: 'Mumbai Strikers' },
  { short: 'CSK', name: 'Chennai Kings' },
];

export function ProfilePage() {
  const { user, setAuthModalOpen, silentMode, setSilentMode, grandparentMode, setGrandparentMode, uiLang, setUiLang } =
    useApp();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['profile', user?.id],
    enabled: Boolean(user),
    queryFn: () => apiRequest<{ user: FullProfile }>('/api/auth/me'),
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 pt-32 text-center">
        <UserIcon className="mx-auto h-14 w-14 text-[#B8F55B]" />
        <h1 className="mt-4 font-display text-3xl font-bold">Sign in to view your Profile</h1>
        <p className="mt-2 text-sm text-[#94A3B8]">
          Track your predictor streaks, achievement badges, favourite teams, and chat stats.
        </p>
        <Button onClick={() => setAuthModalOpen(true)} className="mt-6">
          Sign In / Sign Up
        </Button>
      </div>
    );
  }

  const profile = data?.user;

  const toggleFav = async (teamShort: string, teamName: string) => {
    try {
      await apiRequest('/api/auth/favourites', {
        method: 'POST',
        body: JSON.stringify({ teamShort, teamName }),
      });
      await queryClient.invalidateQueries({ queryKey: ['profile', user.id] });
      toast.success(`Updated favourite team: ${teamName}`);
    } catch {
      toast.error('Unable to update favourite');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      <Card className="bg-gradient-to-r from-[#151F29] to-[#111821]">
        <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <img
              src={profile?.avatarUrl ?? `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(user.name)}`}
              alt={user.name}
              className="h-16 w-16 rounded-2xl border border-[#B8F55B]/40"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold">{user.name}</h1>
                <Badge variant={user.role === 'ADMIN' ? 'amber' : 'default'}>
                  <Shield className="h-3 w-3" /> {user.role}
                </Badge>
              </div>
              <p className="text-sm text-[#94A3B8]">{user.email}</p>
            </div>
          </div>

          <div className="flex gap-4 text-center">
            <div className="rounded-2xl bg-[#090D12] px-4 py-2.5">
              <div className="font-mono text-xl font-bold text-[#B8F55B]">{profile?.stats.totalPoints ?? 0}</div>
              <div className="text-[11px] text-[#94A3B8]">Points</div>
            </div>
            <div className="rounded-2xl bg-[#090D12] px-4 py-2.5">
              <div className="font-mono text-xl font-bold text-[#FFB547]">{profile?.stats.totalPredictionsCount ?? 0}</div>
              <div className="text-[11px] text-[#94A3B8]">Predictions</div>
            </div>
            <div className="rounded-2xl bg-[#090D12] px-4 py-2.5">
              <div className="font-mono text-xl font-bold text-[#F5F7FA]">{profile?.stats.chatMessagesCount ?? 0}</div>
              <div className="text-[11px] text-[#94A3B8]">Chat Msgs</div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-[#FFB547]" /> Achievement Badges
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(profile?.achievements ?? []).map((ach) => (
              <div key={ach.id} className="flex items-center justify-between rounded-xl bg-[#090D12] p-3">
                <div>
                  <div className="font-semibold text-[#B8F55B]">{ach.title}</div>
                  <div className="text-xs text-[#94A3B8]">{ach.description}</div>
                </div>
                <Trophy className="h-4 w-4 text-[#FFB547]" />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-400" /> Favourite Teams & Preferences
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {TEAMS.map((tm) => {
                const active = profile?.favourites.some((f) => f.teamShort === tm.short);
                return (
                  <button
                    key={tm.short}
                    type="button"
                    onClick={() => void toggleFav(tm.short, tm.name)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active ? 'bg-[#B8F55B] text-[#090D12]' : 'bg-[#090D12] text-[#94A3B8] border border-white/10'
                    }`}
                  >
                    {tm.name}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3 border-t border-white/10 pt-4 text-sm">
              <div className="flex items-center justify-between">
                <span>Silent Stadium Mode (Low Data)</span>
                <Switch checked={silentMode} onCheckedChange={setSilentMode} />
              </div>
              <div className="flex items-center justify-between">
                <span>Simple Cricket Mode (Grandparent Voice)</span>
                <Switch checked={grandparentMode} onCheckedChange={setGrandparentMode} />
              </div>
              <div className="flex items-center justify-between">
                <span>Interface Language</span>
                <Button size="sm" variant="secondary" onClick={() => setUiLang(uiLang === 'en' ? 'te' : 'en')}>
                  {uiLang === 'en' ? 'English' : 'తెలుగు'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

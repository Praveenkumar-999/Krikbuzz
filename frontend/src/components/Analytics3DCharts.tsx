import { motion } from 'motion/react';
import { Award, Flame, Sparkles, Target } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useApp } from '@/contexts/AppContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TiltGlassCard } from '@/components/TiltGlassCard';
import type { BallRecord, BatterStats } from '@/types/cricket';

const REGION_COORDS: Record<string, { x: number; y: number; label: string }> = {
  keeper: { x: 50, y: 18, label: 'Keeper' },
  third_man: { x: 23, y: 20, label: 'Third Man' },
  point: { x: 16, y: 42, label: 'Point' },
  cover: { x: 22, y: 68, label: 'Cover' },
  long_on: { x: 64, y: 86, label: 'Long On' },
  straight: { x: 48, y: 88, label: 'Straight' },
  midwicket: { x: 80, y: 65, label: 'Midwicket' },
  square_leg: { x: 84, y: 42, label: 'Square Leg' },
  fine_leg: { x: 76, y: 22, label: 'Fine Leg' },
};

export function WagonWheel3D({ balls }: { balls: BallRecord[] }) {
  const { silentMode } = useApp();
  const scoringBalls = balls.filter((b) => b.totalRuns > 0 || b.wicket).slice(-28);

  return (
    <Card className="overflow-hidden border-white/10 bg-[#0d1512]">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-4 w-4 text-[#B8F55B]" /> 3D Stadium Wagon Wheel
          </CardTitle>
          <div className="flex items-center gap-2 text-[10px]">
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-purple-500" />6s</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-blue-500" />4s</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-[#B8F55B]" />1-3</span>
            <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" />W</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div
          className="relative mx-auto flex h-64 items-center justify-center"
          style={{ perspective: '850px' }}
        >
          <motion.div
            initial={silentMode ? false : { rotateX: 52, rotateZ: -6 }}
            animate={{ rotateX: 46, rotateZ: 0 }}
            transition={{ duration: 0.9, ease: 'easeOut' }}
            className="relative h-60 w-60 rounded-full border-2 border-[#B8F55B]/40 bg-gradient-to-b from-[#173623] via-[#11291b] to-[#0b1b12] shadow-[0_24px_60px_rgba(0,0,0,0.75)]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full overflow-visible">
              <ellipse cx="50" cy="50" rx="34" ry="34" fill="none" stroke="rgba(255,255,255,0.14)" strokeDasharray="2 2" strokeWidth="0.6" />
              <rect x="46.5" y="34" width="7" height="32" rx="1" fill="#c7a575" opacity="0.9" />

              {scoringBalls.map((b, i) => {
                const pos = REGION_COORDS[b.shotRegion ?? 'cover'] ?? REGION_COORDS.cover;
                const jitterX = ((b.seq * 7) % 9) - 4;
                const jitterY = ((b.seq * 11) % 9) - 4;
                const tx = Math.max(8, Math.min(92, pos.x + jitterX));
                const ty = Math.max(8, Math.min(92, pos.y + jitterY));
                const color = b.wicket
                  ? '#EF4444'
                  : b.runs === 6
                    ? '#A855F7'
                    : b.runs === 4
                      ? '#3B82F6'
                      : '#B8F55B';
                const isSix = b.runs === 6;

                return isSix ? (
                  <path
                    key={`${b.seq}-${i}`}
                    d={`M 50 39 Q ${(50 + tx) / 2} ${Math.min(39, ty) - 22} ${tx} ${ty}`}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.6"
                    strokeOpacity="0.9"
                  />
                ) : (
                  <line
                    key={`${b.seq}-${i}`}
                    x1="50"
                    y1="39"
                    x2={tx}
                    y2={ty}
                    stroke={color}
                    strokeWidth={b.runs === 4 ? '1.5' : '0.9'}
                    strokeOpacity={b.runs === 4 || b.wicket ? '0.9' : '0.55'}
                  />
                );
              })}
            </svg>
          </motion.div>
        </div>
      </CardContent>
    </Card>
  );
}

export function RunBreakdown3DBars({
  fours,
  sixes,
  singlesAndTwos,
  extras,
}: {
  fours: number;
  sixes: number;
  singlesAndTwos: number;
  extras: number;
}) {
  const { silentMode } = useApp();
  const items = [
    { label: 'Sixes (6s)', runs: sixes * 6, count: `${sixes} hits`, color: '#A855F7', top: '#c084fc' },
    { label: 'Fours (4s)', runs: fours * 4, count: `${fours} hits`, color: '#3B82F6', top: '#60a5fa' },
    { label: 'Running (1-3)', runs: singlesAndTwos, count: 'Singles/2s', color: '#B8F55B', top: '#d9ff8f' },
    { label: 'Extras', runs: extras, count: 'WD/NB/B', color: '#FFB547', top: '#ffd085' },
  ];
  const maxVal = Math.max(12, ...items.map((i) => i.runs));

  return (
    <Card className="overflow-hidden border-white/10 bg-[#111821]">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-[#FFB547]" /> 3D Run Source Columns
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-4 items-end gap-4 pt-6 pb-2" style={{ height: 220 }}>
          {items.map((item, idx) => {
            const pct = Math.max(14, Math.round((item.runs / maxVal) * 100));
            return (
              <div key={item.label} className="flex h-full flex-col items-center justify-end gap-2">
                <span className="font-score text-xl font-bold text-white tabular-nums">{item.runs}</span>
                <motion.div
                  initial={silentMode ? false : { height: '10%' }}
                  animate={{ height: `${pct}%` }}
                  transition={{ duration: 0.7, delay: idx * 0.08, ease: 'easeOut' }}
                  className="relative w-full max-w-[54px] rounded-t-xl shadow-[8px_12px_24px_rgba(0,0,0,0.5)]"
                  style={{
                    background: `linear-gradient(135deg, ${item.top} 0%, ${item.color} 55%, #090D12 120%)`,
                    transform: 'skewY(-4deg)',
                  }}
                >
                  <div
                    className="absolute -top-2 inset-x-0 h-3 rounded-full opacity-80"
                    style={{ backgroundColor: item.top }}
                  />
                </motion.div>
                <div className="text-center leading-tight">
                  <div className="text-[11px] font-semibold text-[#F5F7FA]">{item.label}</div>
                  <div className="text-[10px] text-[#94A3B8]">{item.count}</div>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function StarDuoSpotlight({ batters }: { batters: BatterStats[] }) {
  const { openPlayerBio } = useApp();
  const kohliStats = batters.find((b) => b.name.toLowerCase().includes('kohli'));
  const rohitStats = batters.find((b) => b.name.toLowerCase().includes('rohit'));
  const topBackup = [...batters].sort((a, b) => b.runs - a.runs);

  const cards = [
    {
      name: kohliStats?.name ?? 'Virat Kohli',
      subtitle: 'Anchor & Chase Master • #18 • Click for Career Bio',
      image: '/images/kohli-hero.jpg',
      accent: '#B8F55B',
      stats: kohliStats ?? topBackup[0],
    },
    {
      name: rohitStats?.name ?? 'Rohit Sharma',
      subtitle: 'Powerplay Enforcer • #45 • Click for Career Bio',
      image: '/images/rohit-hero.jpg',
      accent: '#FFB547',
      stats: rohitStats ?? topBackup[1] ?? topBackup[0],
    },
  ];

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {cards.map((c) => (
        <button
          key={c.name}
          type="button"
          onClick={() => openPlayerBio({ name: c.name, liveBatter: c.stats })}
          className="text-left focus:outline-none"
        >
          <TiltGlassCard className="group min-h-[340px] overflow-hidden bg-[#090D12]/80 cursor-pointer">
          <img
            src={c.image}
            alt={c.name}
            className="pop-z-50 absolute right-0 top-0 h-full w-3/4 object-cover object-top opacity-90 drop-shadow-[0_18px_22px_rgba(0,0,0,0.85)] transition duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#090D12] via-[#090D12]/80 to-transparent" />

          {/* Floating Stat Pills inspired by Reference Image 2 + 3D Pop */}
          <div className="relative z-10 flex h-full flex-col justify-between p-5">
            <div className="space-y-2.5">
              <Badge variant={c.accent === '#B8F55B' ? 'default' : 'amber'}>
                <Award className="h-3 w-3" /> STAR BATTER TELEMETRY
              </Badge>

              <div className="pop-z-45 grid max-w-[170px] gap-2 pt-2">
                <div className="rounded-2xl border border-white/15 bg-[#090D12]/90 px-3.5 py-2.5 backdrop-blur">
                  <div className="font-score text-3xl font-extrabold leading-none" style={{ color: c.accent }}>
                    {c.stats?.runs ?? 0}
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">Runs ({c.stats?.balls ?? 0} balls)</div>
                </div>
                <div className="rounded-2xl bg-[#F5F7FA] px-3.5 py-2.5 text-[#090D12]">
                  <div className="font-score text-3xl font-extrabold leading-none">{c.stats?.strikeRate ?? 0}</div>
                  <div className="text-[11px] font-medium text-slate-600">Strike Rate</div>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 backdrop-blur">
                  <div className="font-score text-2xl font-bold text-white leading-none">
                    {c.stats?.fours ?? 0}×4 • {c.stats?.sixes ?? 0}×6
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">Boundaries</div>
                </div>
              </div>
            </div>

            <div className="pt-4">
              <h3 className="font-score text-3xl font-extrabold tracking-tight text-[#F5F7FA]">{c.name}</h3>
              <p className="text-xs text-[#94A3B8]">{c.subtitle}</p>
            </div>
          </div>
          </TiltGlassCard>
        </button>
      ))}
    </div>
  );
}

export function PlayerImpactRadarChart({ batters }: { batters: BatterStats[] }) {
  const top = [...batters].sort((a, b) => b.runs - a.runs).slice(0, 3);
  const data = [
    { metric: 'Runs', ...(top[0] ? { [top[0].name]: top[0].runs } : {}), ...(top[1] ? { [top[1].name]: top[1].runs } : {}) },
    { metric: 'Strike Rate / 3', ...(top[0] ? { [top[0].name]: Math.round(top[0].strikeRate / 3) } : {}), ...(top[1] ? { [top[1].name]: Math.round(top[1].strikeRate / 3) } : {}) },
    { metric: 'Boundary Pts', ...(top[0] ? { [top[0].name]: top[0].fours * 4 + top[0].sixes * 6 } : {}), ...(top[1] ? { [top[1].name]: top[1].fours * 4 + top[1].sixes * 6 } : {}) },
    { metric: 'Balls Faced', ...(top[0] ? { [top[0].name]: top[0].balls } : {}), ...(top[1] ? { [top[1].name]: top[1].balls } : {}) },
    { metric: 'Impact Index', ...(top[0] ? { [top[0].name]: top[0].runs + top[0].sixes * 4 } : {}), ...(top[1] ? { [top[1].name]: top[1].runs + top[1].sixes * 4 } : {}) },
  ];

  return (
    <Card className="border-white/10 bg-[#111821]">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Flame className="h-4 w-4 text-[#B8F55B]" /> Multi-Axis Batter Impact Radar
        </CardTitle>
      </CardHeader>
      <CardContent className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={data}>
            <PolarGrid stroke="rgba(255,255,255,0.12)" />
            <PolarAngleAxis dataKey="metric" stroke="#94A3B8" fontSize={11} />
            <PolarRadiusAxis stroke="rgba(255,255,255,0.15)" fontSize={10} />
            <Tooltip contentStyle={{ backgroundColor: '#111821', borderRadius: 12, border: '1px solid rgba(255,255,255,0.1)' }} />
            {top[0] && <Radar name={top[0].name} dataKey={top[0].name} stroke="#B8F55B" fill="#B8F55B" fillOpacity={0.35} />}
            {top[1] && <Radar name={top[1].name} dataKey={top[1].name} stroke="#FFB547" fill="#FFB547" fillOpacity={0.28} />}
          </RadarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

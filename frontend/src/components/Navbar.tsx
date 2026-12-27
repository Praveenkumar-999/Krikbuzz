import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Brain,
  ChevronDown,
  Globe,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Palette,
  Radio,
  Shield,
  Sparkles,
  Trophy,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiRequest } from '@/services/api';
import { useApp, type EffectTheme } from '@/contexts/AppContext';
import { Button } from '@/components/ui/button';
import { CommandSearch } from '@/components/CommandSearch';
import { KrikbuzzLogo } from '@/components/KrikbuzzLogo';
import type { MatchCategory, MatchListItem } from '@/types/cricket';

const FX_THEMES: Array<{ id: EffectTheme; label: string; dot: string }> = [
  { id: 'cyber-stadium', label: 'Cyber Neon', dot: '#00e5ff' },
  { id: 'aurora-emerald', label: 'Emerald Pitch', dot: '#b8f55b' },
  { id: 'crimson-fire', label: 'Crimson Fire', dot: '#ff4d5e' },
  { id: 'solar-gold', label: 'Solar Gold', dot: '#ffb547' },
];

export function Navbar() {
  const { pathname } = useLocation();
  const {
    user,
    logout,
    t,
    uiLang,
    setUiLang,
    silentMode,
    setSilentMode,
    setAuthModalOpen,
    effectTheme,
    setEffectTheme,
  } = useApp();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [matchesDrawerOpen, setMatchesDrawerOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<MatchCategory>('INTERNATIONAL');
  const [swingKey, setSwingKey] = useState(0);

  const { data: matchesData } = useQuery({
    queryKey: ['matches'],
    queryFn: () => apiRequest<{ matches: MatchListItem[] }>('/api/matches'),
    enabled: matchesDrawerOpen,
  });

  useEffect(() => {
    setSwingKey((k) => k + 1);
    setMatchesDrawerOpen(false);
  }, [pathname]);

  // Lock background page scroll while the Matches dropdown drawer is open
  // so wheel/touch scrolling moves the matches list instead of the Home page behind it.
  useEffect(() => {
    if (!matchesDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevTouchAction = document.body.style.touchAction;
    document.body.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMatchesDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.touchAction = prevTouchAction;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [matchesDrawerOpen]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 44);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const cycleTheme = () => {
    const idx = FX_THEMES.findIndex((f) => f.id === effectTheme);
    setEffectTheme(FX_THEMES[(idx + 1) % FX_THEMES.length].id);
  };
  const currentTheme = FX_THEMES.find((f) => f.id === effectTheme) ?? FX_THEMES[0];

  // Streamlined Top Navbar: ONLY the primary core links + Matches down-bar
  const coreNavItems = [
    { to: '/match', label: t('navMatchCentre'), icon: Activity },
    { to: '/predictor', label: t('navPredictor'), icon: Trophy },
    { to: '/stadium', label: t('navStadium'), icon: MessageSquare },
    { to: '/voice', label: t('navVoice'), icon: Mic },
  ];

  const allCategorized = (matchesData?.matches ?? []).filter((m) => m.category === activeCat);
  const liveCategorized = allCategorized.filter(
    (m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK'
  );
  const otherCategorized = allCategorized.filter(
    (m) => m.status !== 'LIVE' && m.status !== 'INNINGS_BREAK'
  );

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-40 transition-all duration-300',
          scrolled ? 'py-3' : 'py-4'
        )}
      >
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
          {/* Left: KRIKBUZZ Logo + Animated Batsman Swinging a Six */}
          <Link
            to="/"
            className={cn(
              'group flex items-center gap-2.5 rounded-full px-2.5 py-1 transition-all duration-300',
              scrolled && 'bg-[#111821]/85 backdrop-blur-xl border border-white/15 shadow-lg'
            )}
            aria-label="KRIKBUZZ LIVE Home"
          >
            <div className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-[#151F29] border border-[#B8F55B]/45 shadow-[0_0_20px_rgba(184,245,91,0.22)]">
              {/* Animated Batsman in Navbar swinging on route change */}
              <motion.svg
                key={swingKey}
                viewBox="0 0 36 36"
                className="h-7 w-7"
                initial={silentMode ? false : { rotate: -28 }}
                animate={{ rotate: [0, 32, 0] }}
                transition={{ duration: 0.7 }}
              >
                <circle cx="15" cy="9" r="3.2" fill="#F5F7FA" />
                <path d="M14 13 L13 24 M13 17 L21 14" stroke="#B8F55B" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M21 14 L29 6" stroke="#FFB547" strokeWidth="3" strokeLinecap="round" />
                <circle cx="29" cy="6" r="2.2" fill="#e5182f" />
              </motion.svg>
            </div>
            <div className="flex flex-col leading-none">
              <div className="flex items-center gap-1.5">
                <KrikbuzzLogo variant="nav" swingKey={swingKey} silentMode={silentMode} />
                <span className="hidden sm:inline font-score text-sm font-extrabold text-[#B8F55B]">
                  LIVE
                </span>
              </div>
              <span className="hidden sm:block text-[9px] text-[#94A3B8]">Every Ball. Every Insight.</span>
            </div>
          </Link>

          {/* Center: Streamlined Morphing White Pill Navbar + Matches Dropdown Trigger */}
          <motion.nav
            layout={!silentMode}
            aria-label="Primary Navigation"
            className={cn(
              'hidden lg:flex items-center transition-all duration-500 ease-out',
              scrolled
                ? 'gap-1 rounded-full border border-white/70 bg-white px-2.5 py-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.65)]'
                : 'gap-2 px-2 py-1'
            )}
          >
            <button
              type="button"
              onClick={() => setMatchesDrawerOpen((v) => !v)}
              className={cn(
                'flex items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors',
                matchesDrawerOpen
                  ? 'bg-[#B8F55B] text-[#090D12]'
                  : scrolled
                    ? 'text-[#08101F] hover:text-[#ff3d9a]'
                    : 'text-[#F5F7FA] hover:text-[#B8F55B]'
              )}
            >
              Matches
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', matchesDrawerOpen && 'rotate-180')} />
            </button>

            {coreNavItems.map((item) => {
              const active = pathname === item.to || (item.to === '/match' && pathname.startsWith('/match'));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'group relative rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                    active
                      ? scrolled
                        ? 'text-white'
                        : 'text-[#090D12]'
                      : scrolled
                        ? 'text-[#08101F] hover:text-[#ff3d9a]'
                        : 'text-[#F5F7FA]/90 hover:text-[#B8F55B]'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className={cn('absolute inset-0 rounded-full', scrolled ? 'bg-[#08101F]' : 'bg-[#B8F55B]')}
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">{item.label}</span>
                </Link>
              );
            })}

            {user?.role === 'ADMIN' && (
              <Link
                to="/admin"
                className={cn(
                  'relative rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  pathname === '/admin'
                    ? 'bg-[#FFB547] text-[#090D12]'
                    : scrolled
                      ? 'text-[#b45309] hover:bg-amber-100'
                      : 'text-[#FFB547] hover:bg-[#FFB547]/15'
                )}
              >
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5" /> Admin
                </span>
              </Link>
            )}
          </motion.nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2">
            <CommandSearch />

            <button
              type="button"
              onClick={cycleTheme}
              title={`Effect Colors: ${currentTheme.label}`}
              aria-label="Switch website effect colors"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#111821]/85 px-3 py-1.5 text-xs font-semibold text-[#F5F7FA] backdrop-blur hover:border-white/40"
            >
              <Palette className="h-3.5 w-3.5" style={{ color: currentTheme.dot }} />
              <span className="hidden xl:inline">{currentTheme.label}</span>
            </button>

            <button
              type="button"
              onClick={() => setUiLang(uiLang === 'en' ? 'te' : 'en')}
              aria-label="Toggle language"
              className="hidden md:inline-flex items-center rounded-full border border-white/10 bg-[#111821]/85 px-2.5 py-1.5 text-xs font-semibold text-[#F5F7FA]"
            >
              {uiLang === 'en' ? 'EN|తె' : 'తె|EN'}
            </button>

            <button
              type="button"
              onClick={() => setSilentMode(!silentMode)}
              aria-pressed={silentMode}
              title="Silent Stadium Mode"
              className={cn(
                'hidden xl:inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium',
                silentMode
                  ? 'border-[#FFB547]/50 bg-[#FFB547]/15 text-[#FFB547]'
                  : 'border-white/10 bg-[#111821]/85 text-[#94A3B8]'
              )}
            >
              <WifiOff className="h-3.5 w-3.5" />
            </button>

            {user ? (
              <div className="hidden sm:flex items-center gap-1 rounded-full border border-white/10 bg-[#111821]/90 pl-2 pr-1 py-1">
                <Link to="/profile" className="flex items-center gap-1.5 text-xs font-medium text-[#F5F7FA] hover:text-[#B8F55B]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#B8F55B]/20 text-[11px] font-bold text-[#B8F55B]">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="max-w-[80px] truncate">{user.name}</span>
                </Link>
                <button type="button" onClick={logout} aria-label="Sign out" className="rounded-full p-1 text-[#94A3B8] hover:text-white">
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => setAuthModalOpen(true)} className="hidden sm:inline-flex">
                <UserIcon className="h-3.5 w-3.5" />
                {t('signIn')}
              </Button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
              className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#111821]/90 text-[#F5F7FA]"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* EFFECTIVE DOWN SUB-NAVBAR: International | Leagues (IPL) | Domestic */}
        <AnimatePresence>
          {matchesDrawerOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                onClick={() => setMatchesDrawerOpen(false)}
                className="fixed inset-0 -z-10 bg-black/60 backdrop-blur-sm"
                aria-hidden="true"
              />
              <motion.div
                initial={silentMode ? false : { opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
                className="relative mx-auto mt-3 max-w-5xl px-4"
              >
                <div className="max-h-[calc(100vh-110px)] overflow-y-auto overscroll-contain touch-pan-y rounded-3xl border border-white/20 bg-[#071024]/98 p-5 backdrop-blur-2xl shadow-[0_24px_70px_rgba(0,0,0,0.9)]">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'INTERNATIONAL' as MatchCategory, label: 'International', icon: Globe },
                      { id: 'LEAGUE' as MatchCategory, label: 'Leagues (BBL/IPL)', icon: Trophy },
                      { id: 'DOMESTIC' as MatchCategory, label: 'Domestic', icon: Sparkles },
                      { id: 'WOMEN' as MatchCategory, label: 'Women & WPL', icon: Sparkles },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCat(cat.id)}
                        className={cn(
                          'flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition',
                          activeCat === cat.id
                            ? 'bg-[#B8F55B] text-[#090D12] shadow-[0_0_20px_rgba(184,245,91,0.35)]'
                            : 'bg-white/5 text-[#94A3B8] hover:text-white'
                        )}
                      >
                        <cat.icon className="h-3.5 w-3.5" />
                        {cat.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <Link to="/matches" className="font-bold text-[#B8F55B] hover:underline">
                      All Schedules &amp; Series →
                    </Link>
                    <Link to="/records" className="font-bold text-[#FFB547] hover:underline">
                      Records
                    </Link>
                    <Link to="/intelligence" className="text-[#7de2ff] hover:underline flex items-center gap-1">
                      <Brain className="h-3.5 w-3.5" /> AI Intelligence
                    </Link>
                    <Link to="/ask" className="text-[#B8F55B] hover:underline">Ask Match</Link>
                    <Link to="/analytics" className="text-[#FFB547] hover:underline flex items-center gap-1">
                      <BarChart3 className="h-3.5 w-3.5" /> Analytics
                    </Link>
                    <button
                      type="button"
                      onClick={() => setMatchesDrawerOpen(false)}
                      aria-label="Close matches menu"
                      className="rounded-full p-1 text-[#94A3B8] hover:bg-white/10"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <div className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#B8F55B]">
                      <Radio className="h-3 w-3 animate-pulse text-red-500" />
                      Live Now ({liveCategorized.length})
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {liveCategorized.map((m) => {
                        const inn = m.inningsSummary[m.inningsSummary.length - 1];
                        const isIntl = m.category === 'INTERNATIONAL';
                        const leagueImg = m.leagueBadge === 'IPL' ? '/crests/league-ipl.svg' : '/crests/league-ranji.svg';
                        return (
                          <Link
                            key={m.id}
                            to={`/match/${m.id}`}
                            onClick={() => setMatchesDrawerOpen(false)}
                            className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0c1630]/80 p-3.5 transition hover:border-[#B8F55B]/60 hover:bg-[#111f42]"
                          >
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-mono font-bold text-[#7de2ff]">{m.leagueBadge} • {m.series}</span>
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#e5182f] px-2 py-0.5 font-bold text-white">
                                <Radio className="h-2.5 w-2.5 animate-pulse" /> {m.status}
                              </span>
                            </div>

                            <div className="my-3 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <img
                                  src={m.teamALogo}
                                  alt={m.teamAShort}
                                  className={cn(
                                    'h-9 w-9 p-1 bg-[#030819]',
                                    isIntl ? 'rounded-full border-2 border-[#7de2ff]/60' : 'rounded-xl border border-white/15'
                                  )}
                                />
                                <span className="font-display text-sm font-bold">{m.teamAShort}</span>
                              </div>

                              {!isIntl ? (
                                <img
                                  src={leagueImg}
                                  alt={m.leagueBadge}
                                  className="h-7 w-7 rounded-lg border border-[#FFB547]/50"
                                />
                              ) : (
                                <span className="text-[10px] font-bold text-[#94A3B8]">VS</span>
                              )}

                              <div className="flex items-center gap-2">
                                <span className="font-display text-sm font-bold">{m.teamBShort}</span>
                                <img
                                  src={m.teamBLogo}
                                  alt={m.teamBShort}
                                  className={cn(
                                    'h-9 w-9 p-1 bg-[#030819]',
                                    isIntl ? 'rounded-full border-2 border-[#FFB547]/60' : 'rounded-xl border border-white/15'
                                  )}
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-between text-xs">
                              <span className="font-score text-xl font-extrabold text-[#ffe27a] tabular-nums">
                                {inn ? `${inn.runs}/${inn.wickets} (${inn.overs})` : '0/0'}
                              </span>
                              <span className="text-[11px] font-semibold text-[#B8F55B] group-hover:translate-x-0.5 transition">
                                Live Stream →
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                      {liveCategorized.length === 0 && (
                        <div className="sm:col-span-2 lg:col-span-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs text-[#94A3B8]">
                          No live matches currently streaming in this category.
                        </div>
                      )}
                    </div>
                  </div>

                  {otherCategorized.length > 0 && (
                    <div className="border-t border-white/10 pt-3">
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#94A3B8]">
                        Upcoming Schedule &amp; Past Results ({otherCategorized.length})
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {otherCategorized.map((m) => (
                          <Link
                            key={m.id}
                            to={`/match/${m.id}`}
                            onClick={() => setMatchesDrawerOpen(false)}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs transition hover:border-white/30 hover:bg-white/[0.07]"
                          >
                            <div>
                              <div className="font-semibold text-white">
                                {m.teamAShort} vs {m.teamBShort}
                              </div>
                              <div className="text-[10px] text-[#94A3B8]">{m.series}</div>
                            </div>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 text-[10px] font-bold',
                                m.status === 'COMPLETED'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-[#FFB547]/20 text-[#FFB547]'
                              )}
                            >
                              {m.status === 'COMPLETED' ? 'RESULT' : 'UPCOMING'}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="mx-4 mt-3 rounded-2xl border border-white/10 bg-[#111821]/95 p-4 backdrop-blur-xl lg:hidden shadow-2xl">
            <div className="grid grid-cols-2 gap-2">
              {[...coreNavItems, { to: '/intelligence', label: 'AI Insights', icon: Brain }, { to: '/ask', label: 'Ask Match', icon: Sparkles }, { to: '/analytics', label: 'Analytics', icon: BarChart3 }].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium',
                    pathname === item.to ? 'bg-[#B8F55B] text-[#090D12]' : 'bg-[#151F29] text-[#F5F7FA]'
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <button type="button" onClick={cycleTheme} className="rounded-full border border-white/10 bg-[#151F29] px-3 py-1.5 text-xs font-semibold">
                Color: {currentTheme.label}
              </button>
              {user ? (
                <Link to="/profile" onClick={() => setMobileOpen(false)} className="rounded-full bg-[#B8F55B]/15 px-3 py-1.5 text-xs font-semibold text-[#B8F55B]">
                  Profile ({user.name})
                </Link>
              ) : (
                <Button size="sm" onClick={() => { setMobileOpen(false); setAuthModalOpen(true); }}>
                  {t('signIn')}
                </Button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/10 bg-[#030819]/95 px-2 py-2 backdrop-blur-xl lg:hidden"
      >
        {[
          { to: '/match', label: 'Live', icon: Activity },
          { to: '/ask', label: 'Ask AI', icon: Sparkles },
          { to: '/voice', label: 'Voice', icon: Mic },
          { to: '/predictor', label: 'Predict', icon: Trophy },
          { to: '/stadium', label: 'Stadium', icon: MessageSquare },
        ].map((tab) => {
          const active = pathname === tab.to || (tab.to === '/match' && pathname.startsWith('/match'));
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium transition-colors',
                active ? 'text-[#B8F55B]' : 'text-[#94A3B8]'
              )}
            >
              <tab.icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}

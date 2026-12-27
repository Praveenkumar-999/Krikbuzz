import { useState } from 'react';
import { Bell, BookOpen, Mic, MicOff, RotateCcw, Send, ShieldCheck, Square, Volume2 } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useVoiceAssistant } from '@/hooks/useVoiceAssistant';
import { useActiveMatch } from '@/hooks/useActiveMatch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import type { VoiceLang } from '@/types/cricket';

const VOICE_LANGUAGES: Array<{ id: VoiceLang; label: string; native: string }> = [
  { id: 'auto', label: 'Auto Detect', native: 'Auto' },
  { id: 'te', label: 'Telugu', native: 'తెలుగు' },
  { id: 'en', label: 'English', native: 'English' },
  { id: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { id: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { id: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { id: 'hinglish', label: 'Hinglish', native: 'Hinglish' },
];

const SAMPLE_PROMPTS = [
  { label: 'నాకు ఇండియా మ్యాచ్ స్కోర్ చెప్పు.', lang: 'Telugu' },
  { label: 'India score entha?', lang: 'Tenglish' },
  { label: 'విరాట్ కోహ్లీ ఎన్ని పరుగులు చేశాడు?', lang: 'Telugu' },
  { label: 'Who took the last wicket?', lang: 'English' },
  { label: 'India ka score kitna hua hai?', lang: 'Hinglish' },
  { label: 'அடுத்த ஓவரில் யார் பந்து வீசுவார்?', lang: 'Tamil' },
  { label: 'ಇಂಡಿಯಾ ಎಷ್ಟು ರನ್ ಮಾಡಿದೆ?', lang: 'Kannada' },
];

const BEGINNER_CRICKET_TERMS = [
  {
    term: 'Over (ఓవర్)',
    simple: '6 మంచి బంతుల సమూహాన్ని ఒక ఓవర్ అంటారు. ప్రతి ఓవర్ తర్వాత బౌలర్ మారతారు.',
  },
  {
    term: 'Required Run Rate',
    simple: 'గెలవడానికి ప్రతి ఓవర్‌లో సగటున ఎన్ని పరుగులు చేయాలో తెలిపే సంఖ్య.',
  },
  {
    term: 'Wide / No-Ball',
    simple: 'బౌలర్ తప్పుగా వేసిన బంతి. బ్యాటింగ్ జట్టుకు ఉచితంగా 1 పరుగు వస్తుంది, మళ్లీ బంతి వేయాలి.',
  },
];

export function VoicePage() {
  const {
    voiceLanguage,
    setVoiceLanguage,
    grandparentMode,
    setGrandparentMode,
    voiceAlerts,
    setVoiceAlerts,
    silentMode,
  } = useApp();

  const [typedQuery, setTypedQuery] = useState('');
  const [showTerms, setShowTerms] = useState(false);

  const { matchId } = useActiveMatch();
  const {
    listening,
    speaking,
    loading,
    micPermission,
    transcript,
    reply,
    error,
    history,
    startListening,
    stopListening,
    stopSpeaking,
    repeatAnswer,
    submitVoiceQuery,
  } = useVoiceAssistant(matchId);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedQuery.trim()) return;
    const q = typedQuery;
    setTypedQuery('');
    await submitVoiceQuery(q);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 pt-24 pb-28 sm:px-6 sm:pt-28">
      {/* Header & Grandparent Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#151F29] p-6">
        <div>
          <Badge variant="default" className="mb-2">
            <Volume2 className="h-3.5 w-3.5" /> KRIKBUZZ VOICE • MULTILINGUAL COMPANION
          </Badge>
          <h1 className={grandparentMode ? 'font-display text-4xl font-bold sm:text-5xl' : 'font-display text-3xl font-bold sm:text-4xl'}>
            Speak Cricket in <span className="text-[#B8F55B]">Your Language</span>
          </h1>
          <p className={grandparentMode ? 'mt-2 text-lg text-[#F5F7FA]' : 'mt-1 text-sm text-[#94A3B8]'}>
            {grandparentMode
              ? 'సింపుల్ క్రికెట్ మోడ్ ఆన్‌లో ఉంది — పెద్ద అక్షరాలు మరియు సులభమైన వివరణలు.'
              : 'One-tap multilingual voice queries in Telugu, English, Hindi, Tamil, Kannada & Hinglish.'}
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-[#FFB547]/40 bg-[#090D12] px-4 py-3">
          <div>
            <div className="text-sm font-bold text-[#FFB547]">Simple Cricket Mode</div>
            <div className="text-xs text-[#94A3B8]">Grandparent Accessible View</div>
          </div>
          <Switch
            aria-label="Toggle Simple Cricket Mode"
            checked={grandparentMode}
            onCheckedChange={setGrandparentMode}
          />
        </div>
      </div>

      {/* Main Voice Studio */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7 border-[#B8F55B]/30 bg-gradient-to-b from-[#151F29] to-[#0f161f]">
          <CardContent className="flex flex-col items-center space-y-6 p-6 sm:p-8">
            {/* Language Selector */}
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Voice Language Selector">
              {VOICE_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setVoiceLanguage(lang.id)}
                  className={`rounded-full px-4 py-2 font-medium transition ${
                    grandparentMode ? 'text-base' : 'text-xs'
                  } ${
                    voiceLanguage === lang.id
                      ? 'bg-[#B8F55B] text-[#090D12] font-bold shadow-[0_0_20px_rgba(184,245,91,0.3)]'
                      : 'border border-white/15 bg-[#090D12] text-[#F5F7FA] hover:border-[#B8F55B]/50'
                  }`}
                >
                  {lang.native}
                </button>
              ))}
            </div>

            {/* Huge One-Tap Microphone Button */}
            <div className="relative flex flex-col items-center py-4">
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                aria-label={listening ? 'Stop microphone listening' : 'Tap microphone to speak'}
                className={`relative flex h-32 w-32 sm:h-36 sm:w-36 items-center justify-center rounded-full transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B8F55B] ${
                  listening
                    ? 'bg-red-500 text-white shadow-[0_0_60px_rgba(239,68,68,0.55)] scale-105'
                    : 'bg-[#B8F55B] text-[#090D12] shadow-[0_0_50px_rgba(184,245,91,0.4)] hover:scale-105'
                }`}
              >
                {listening && !silentMode && (
                  <>
                    <span className="absolute inset-0 rounded-full border-4 border-red-400 animate-pulse-ring" />
                    <span className="absolute -inset-3 rounded-full border-2 border-red-400/50 animate-pulse" />
                  </>
                )}
                {listening ? <MicOff className="h-14 w-14" /> : <Mic className="h-14 w-14" />}
              </button>

              <p className={`mt-4 font-display font-semibold ${grandparentMode ? 'text-2xl' : 'text-base'}`}>
                {listening
                  ? 'Listening... Speak now (Tap again to stop)'
                  : speaking
                    ? 'Speaking answer... Tap mic to interrupt!'
                    : 'Tap the microphone and ask anything'}
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
                <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#B8F55B]" />
                Mic activates only on tap • No audio saved • Permission: {micPermission}
              </p>
            </div>

            {/* Interrupt & Repeat Controls */}
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                variant="destructive"
                size={grandparentMode ? 'xl' : 'default'}
                onClick={stopSpeaking}
                disabled={!speaking}
              >
                <Square className="h-4 w-4" /> Stop Speaking
              </Button>
              <Button
                variant="secondary"
                size={grandparentMode ? 'xl' : 'default'}
                onClick={repeatAnswer}
                disabled={!reply}
              >
                <RotateCcw className="h-4 w-4" /> Repeat Answer
              </Button>
            </div>

            {/* Transcript & Answer Display */}
            {(transcript || loading || reply || error) && (
              <div className="w-full space-y-3 rounded-2xl border border-white/10 bg-[#090D12] p-5">
                {transcript && (
                  <div className={grandparentMode ? 'text-lg text-[#94A3B8]' : 'text-sm text-[#94A3B8]'}>
                    <strong className="text-[#F5F7FA]">You asked:</strong> “{transcript}”
                  </div>
                )}
                {loading && (
                  <div className="text-sm font-semibold text-[#B8F55B]">
                    Fetching verified match statistics...
                  </div>
                )}
                {reply && (
                  <div className="space-y-2 border-t border-white/10 pt-3">
                    <p
                      className={
                        grandparentMode
                          ? 'text-2xl sm:text-3xl font-bold leading-snug text-[#F5F7FA]'
                          : 'text-lg font-semibold leading-relaxed text-[#F5F7FA]'
                      }
                    >
                      {reply.answerText}
                    </p>
                    <div className="flex flex-wrap gap-2 text-xs text-[#94A3B8]">
                      <Badge variant="verified">DB Verified</Badge>
                      <span>Language: {reply.replyLanguage.toUpperCase()}</span>
                      <span>Tool: {reply.toolUsed}</span>
                    </div>
                  </div>
                )}
                {error && <p className="text-sm text-amber-400">{error}</p>}
              </div>
            )}

            {/* Keyboard Fallback Input */}
            <form onSubmit={handleManualSubmit} className="flex w-full gap-2">
              <Input
                value={typedQuery}
                onChange={(e) => setTypedQuery(e.target.value)}
                placeholder="Or type in Telugu, Hindi, English, Tamil, Kannada..."
                className={grandparentMode ? 'h-14 text-lg' : ''}
              />
              <Button type="submit" size={grandparentMode ? 'xl' : 'default'}>
                <Send className="h-4 w-4" /> Ask
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Right: Sample Prompts, Alerts & Beginner Guide */}
        <div className="space-y-6 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Tap to Test Multilingual Voice Prompts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {SAMPLE_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void submitVoiceQuery(item.label)}
                  className={`flex w-full items-center justify-between rounded-2xl border border-white/10 bg-[#090D12]/70 px-4 py-3 text-left transition hover:border-[#B8F55B]/60 ${
                    grandparentMode ? 'text-lg font-semibold' : 'text-sm'
                  }`}
                >
                  <span className="text-[#F5F7FA]">{item.label}</span>
                  <Badge variant="secondary">{item.lang}</Badge>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bell className="h-4 w-4 text-[#FFB547]" /> Spoken Notification Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span>Wicket Fallen Alerts</span>
                <Switch
                  checked={voiceAlerts.wickets}
                  onCheckedChange={(v) => setVoiceAlerts((p) => ({ ...p, wickets: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <span>Four & Six Celebrations</span>
                <Switch
                  checked={voiceAlerts.boundaries}
                  onCheckedChange={(v) => setVoiceAlerts((p) => ({ ...p, boundaries: v }))}
                />
              </div>
              <div className="flex items-center justify-between">
                <span>Fifty / Final Over Milestones</span>
                <Switch
                  checked={voiceAlerts.milestones}
                  onCheckedChange={(v) => setVoiceAlerts((p) => ({ ...p, milestones: v }))}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base">
                  <BookOpen className="h-4 w-4 text-[#B8F55B]" /> Beginner Cricket Terms
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={() => setShowTerms(!showTerms)}>
                  {showTerms ? 'Hide' : 'Show'}
                </Button>
              </div>
            </CardHeader>
            {(showTerms || grandparentMode) && (
              <CardContent className="space-y-2.5 text-sm">
                {BEGINNER_CRICKET_TERMS.map((item) => (
                  <div key={item.term} className="rounded-xl bg-[#090D12] p-3">
                    <div className="font-semibold text-[#B8F55B]">{item.term}</div>
                    <p className="mt-1 text-xs text-[#F5F7FA] leading-relaxed">{item.simple}</p>
                  </div>
                ))}
              </CardContent>
            )}
          </Card>

          {history.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Voice History</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {history.slice(1, 5).map((h, i) => (
                  <div key={i} className="rounded-xl bg-[#090D12] p-2.5">
                    <div className="text-[#94A3B8]">{h.transcript}</div>
                    <div className="mt-1 font-medium text-[#F5F7FA]">{h.answerText}</div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

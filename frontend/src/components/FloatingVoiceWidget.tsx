import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Mic, MicOff, RotateCcw, Send, Square, Volume2, X } from 'lucide-react';
import { useApp } from '@/contexts/AppContext';
import { useVoiceAssistant } from '@/hooks/useVoiceAssistant';
import { useActiveMatch } from '@/hooks/useActiveMatch';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { VoiceLang } from '@/types/cricket';

const LANG_OPTIONS: Array<{ value: VoiceLang; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'te', label: 'తెలుగు' },
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'ta', label: 'தமிழ்' },
  { value: 'kn', label: 'ಕನ್ನಡ' },
  { value: 'hinglish', label: 'Hinglish' },
];

export function FloatingVoiceWidget() {
  const { voiceLanguage, setVoiceLanguage, grandparentMode, setGrandparentMode, silentMode } = useApp();
  const [open, setOpen] = useState(false);
  const [textInput, setTextInput] = useState('');

  const { matchId } = useActiveMatch();
  const {
    listening,
    speaking,
    loading,
    transcript,
    reply,
    error,
    startListening,
    stopListening,
    stopSpeaking,
    repeatAnswer,
    submitVoiceQuery,
  } = useVoiceAssistant(matchId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const q = textInput;
    setTextInput('');
    await submitVoiceQuery(q);
  };

  return (
    <div className="fixed bottom-16 right-4 z-50 lg:bottom-6 lg:right-6">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={silentMode ? false : { opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            className="mb-3 w-[340px] sm:w-[375px] overflow-hidden rounded-3xl border border-white/15 bg-[#111821]/95 backdrop-blur-2xl shadow-[0_24px_80px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-center justify-between border-b border-white/10 bg-[#151F29] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#B8F55B] text-[#090D12]">
                  <Volume2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-display text-sm font-bold text-[#F5F7FA]">Krikbuzz Voice AI</p>
                  <p className="text-[11px] text-[#B8F55B]">Telugu • Hindi • English • 6 Langs</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  to="/voice"
                  onClick={() => setOpen(false)}
                  className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-[#F5F7FA] hover:bg-white/20"
                >
                  Full View
                </Link>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close voice dock"
                  className="rounded-full p-1 text-[#94A3B8] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 p-4">
              {/* Language pills + Grandparent toggle */}
              <div className="flex flex-wrap gap-1">
                {LANG_OPTIONS.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    onClick={() => setVoiceLanguage(l.value)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      voiceLanguage === l.value
                        ? 'bg-[#B8F55B] text-[#090D12] font-semibold'
                        : 'bg-[#151F29] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#090D12]/60 px-3 py-2">
                <span className="text-xs font-medium text-[#F5F7FA]">Simple Cricket Mode (Elders)</span>
                <button
                  type="button"
                  onClick={() => setGrandparentMode(!grandparentMode)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    grandparentMode ? 'bg-[#FFB547] text-[#090D12]' : 'bg-[#151F29] text-[#94A3B8]'
                  }`}
                >
                  {grandparentMode ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Quick tap mic & interrupt controls */}
              <div className="flex items-center justify-center gap-3 py-2">
                <button
                  type="button"
                  onClick={listening ? stopListening : startListening}
                  aria-label={listening ? 'Stop listening' : 'Tap to speak'}
                  className={`relative flex h-16 w-16 items-center justify-center rounded-full transition-all ${
                    listening
                      ? 'bg-red-500 text-white shadow-[0_0_30px_rgba(239,68,68,0.5)]'
                      : 'bg-[#B8F55B] text-[#090D12] shadow-[0_0_30px_rgba(184,245,91,0.35)] hover:scale-105'
                  }`}
                >
                  {listening && !silentMode && (
                    <span className="absolute inset-0 rounded-full border-2 border-red-400 animate-pulse-ring" />
                  )}
                  {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
                </button>

                {speaking && (
                  <Button variant="destructive" size="sm" onClick={stopSpeaking}>
                    <Square className="h-3.5 w-3.5" />
                    Stop
                  </Button>
                )}
                {reply && (
                  <Button variant="secondary" size="sm" onClick={repeatAnswer}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Repeat
                  </Button>
                )}
              </div>

              {transcript && (
                <div className="rounded-xl bg-[#090D12] px-3 py-2 text-xs text-[#94A3B8]">
                  <span className="font-semibold text-[#F5F7FA]">You:</span> {transcript}
                </div>
              )}

              {loading && (
                <div className="rounded-xl border border-[#B8F55B]/30 bg-[#B8F55B]/10 px-3 py-2 text-xs text-[#B8F55B]">
                  Checking live verified database...
                </div>
              )}

              {reply && (
                <div className="rounded-2xl border border-white/10 bg-[#151F29] p-3">
                  <p className={grandparentMode ? 'text-base font-semibold leading-relaxed text-[#F5F7FA]' : 'text-sm text-[#F5F7FA]'}>
                    {reply.answerText}
                  </p>
                  <p className="mt-1.5 text-[10px] text-[#94A3B8]">
                    Verified DB • {reply.replyLanguage.toUpperCase()} • {reply.toolUsed}
                  </p>
                </div>
              )}

              {error && <p className="text-xs text-amber-400">{error}</p>}

              <div className="flex flex-wrap gap-1.5">
                {['India score entha?', 'నాకు ఇండియా మ్యాచ్ స్కోర్ చెప్పు.', 'Who took the last wicket?'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void submitVoiceQuery(q)}
                    className="rounded-full border border-white/10 bg-[#090D12] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:border-[#B8F55B]/50 hover:text-[#F5F7FA]"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSend} className="flex gap-2">
                <Input
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Ask in Telugu, Hindi, English..."
                  className="h-9 text-xs"
                />
                <Button type="submit" size="icon" className="h-9 w-9 shrink-0" aria-label="Ask voice companion">
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Dock Button inspired by Nixtio bottom-right companion card */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="group flex items-center gap-3 rounded-2xl border border-white/15 bg-[#151F29]/95 p-2 pr-4 text-left backdrop-blur-xl shadow-[0_16px_45px_rgba(0,0,0,0.65)] transition hover:border-[#B8F55B]/60"
        aria-label="Open Krikbuzz Voice AI Companion"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#B8F55B] text-[#090D12] transition group-hover:scale-105">
          <Mic className="h-5 w-5" />
        </div>
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
            Multilingual AI
          </p>
          <p className="font-display text-sm font-bold text-[#F5F7FA]">
            Ask Krikbuzz <span className="text-[#B8F55B]">Voice</span>
          </p>
        </div>
      </button>
    </div>
  );
}

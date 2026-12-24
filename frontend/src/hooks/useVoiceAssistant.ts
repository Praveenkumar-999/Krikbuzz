import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/services/api';
import { useApp } from '@/contexts/AppContext';
import type { BallRecord, VoiceLang } from '@/types/cricket';

export interface VoiceReply {
  transcript: string;
  detectedLanguage: string;
  replyLanguage: string;
  answerText: string;
  grandparentMode: boolean;
  matchId: string;
  toolUsed: string;
  verifiedData: Record<string, unknown>;
  ttsLangCode: string;
  provider: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

const LANG_TO_BCP47: Record<VoiceLang, string> = {
  auto: 'en-IN',
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
  ta: 'ta-IN',
  kn: 'kn-IN',
  hinglish: 'hi-IN',
};

export function useVoiceAssistant(matchId = 'demo') {
  const { voiceLanguage, grandparentMode, radioSpeed } = useApp();
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [micPermission, setMicPermission] = useState<'prompt' | 'granted' | 'denied'>('prompt');
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState<VoiceReply | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<VoiceReply[]>([]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const timeoutRef = useRef<number | null>(null);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string, langCode = 'en-IN', rateOverride?: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode;
      utter.rate = rateOverride ?? (grandparentMode ? 0.92 : radioSpeed);
      utter.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const prefix = langCode.split('-')[0].toLowerCase();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
      if (matchedVoice) {
        utter.voice = matchedVoice;
      }

      utter.onstart = () => setSpeaking(true);
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    },
    [grandparentMode, radioSpeed]
  );

  const submitVoiceQuery = useCallback(
    async (textQuery: string, targetMatchId = matchId) => {
      const cleaned = textQuery.trim();
      if (!cleaned) return null;

      // Interrupt any active speech or in-flight request immediately
      stopSpeaking();
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setTranscript(cleaned);
      setError(null);
      setLoading(true);

      try {
        const res = await apiRequest<VoiceReply>('/api/voice/ask', {
          method: 'POST',
          signal: controller.signal,
          body: JSON.stringify({
            matchId: targetMatchId,
            transcript: cleaned,
            preferredLanguage: voiceLanguage,
            grandparentMode,
          }),
        });
        setReply(res);
        setHistory((prev) => [res, ...prev].slice(0, 12));
        speakText(res.answerText, res.ttsLangCode);
        return res;
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to process voice question');
        }
        return null;
      } finally {
        setLoading(false);
      }
    },
    [grandparentMode, matchId, speakText, stopSpeaking, voiceLanguage]
  );

  const stopListening = useCallback(() => {
    if (timeoutRef.current) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
    setListening(false);
  }, []);

  const startListening = useCallback(async () => {
    setError(null);
    // Interrupt current spoken answer immediately (Section 7: Interruptible Voice Assistant)
    stopSpeaking();

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
        .SpeechRecognition ??
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        recognitionRef.current = rec;
        rec.lang = LANG_TO_BCP47[voiceLanguage] ?? 'en-IN';
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.continuous = false;

        let finalText = '';
        setListening(true);
        setMicPermission('granted');

        rec.onresult = (ev) => {
          const lastIdx = ev.results.length - 1;
          const chunk = ev.results[lastIdx]?.[0]?.transcript ?? '';
          finalText = chunk;
          setTranscript(chunk);
        };

        rec.onerror = (ev) => {
          setListening(false);
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setMicPermission('denied');
            setError('Microphone permission was denied. Please enable mic access or type below.');
          } else if (ev.error !== 'aborted') {
            setError(`Voice capture error (${ev.error}). You can tap again or type your question.`);
          }
        };

        rec.onend = () => {
          setListening(false);
          if (timeoutRef.current) {
            window.clearTimeout(timeoutRef.current);
            timeoutRef.current = null;
          }
          if (finalText.trim()) {
            void submitVoiceQuery(finalText);
          }
        };

        rec.start();
        timeoutRef.current = window.setTimeout(() => {
          stopListening();
        }, 12000);
        return;
      } catch {
        // fall through to MediaRecorder upload or text fallback
      }
    }

    // Fallback to MediaRecorder -> /api/voice/transcribe if SpeechRecognition unavailable
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        setMicPermission('granted');
        const recorder = new MediaRecorder(stream);
        mediaRecorderRef.current = recorder;
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          const form = new FormData();
          form.append('audio', blob, 'query.webm');
          form.append('language', voiceLanguage);
          try {
            const stt = await apiRequest<{ transcript: string }>('/api/voice/transcribe', {
              method: 'POST',
              body: form,
            });
            if (stt.transcript) {
              await submitVoiceQuery(stt.transcript);
            } else {
              setError('Voice recognition service unavailable in this browser. Type your question below.');
            }
          } catch {
            setError('Could not transcribe audio. Please type your question below.');
          }
        };
        setListening(true);
        recorder.start();
        timeoutRef.current = window.setTimeout(() => stopListening(), 7000);
      } catch {
        setMicPermission('denied');
        setError('Microphone permission denied or unavailable. Use the quick question buttons or type below.');
      }
    } else {
      setError('Speech recognition is not supported in this browser. Use the quick voice prompts or text input.');
    }
  }, [stopListening, stopSpeaking, submitVoiceQuery, voiceLanguage]);

  const repeatAnswer = useCallback(() => {
    if (reply) {
      speakText(reply.answerText, reply.ttsLangCode);
    }
  }, [reply, speakText]);

  const announceLiveBall = useCallback(
    (ball: BallRecord, alerts: { wickets: boolean; boundaries: boolean; milestones: boolean }, radioOn: boolean) => {
      const shouldSpeak =
        radioOn ||
        (alerts.wickets && ball.wicket) ||
        (alerts.boundaries && (ball.runs === 4 || ball.runs === 6));
      if (!shouldSpeak) return;

      const ai = ball.aiCommentary;
      const lang = voiceLanguage === 'auto' ? 'en' : voiceLanguage;
      const text =
        lang === 'te' && ai?.textTe
          ? ai.textTe
          : (lang === 'hi' || lang === 'hinglish') && ai?.textHi
            ? ai.textHi
            : ai?.textEn ?? ball.commentary;

      const locale = lang === 'te' ? 'te-IN' : lang === 'hi' || lang === 'hinglish' ? 'hi-IN' : 'en-IN';
      speakText(text, locale, radioSpeed);
    },
    [radioSpeed, speakText, voiceLanguage]
  );

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    listening,
    speaking,
    loading,
    micPermission,
    transcript,
    setTranscript,
    reply,
    error,
    history,
    startListening,
    stopListening,
    stopSpeaking,
    repeatAnswer,
    submitVoiceQuery,
    announceLiveBall,
  };
}

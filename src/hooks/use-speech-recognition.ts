'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeechStatus = 'idle' | 'requesting' | 'listening' | 'processing' | 'error' | 'unsupported';

interface SpeechAlternativeLike { transcript: string }
interface SpeechResultLike { isFinal: boolean; 0: SpeechAlternativeLike; length: number }
interface SpeechEventLike {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResultLike };
}
interface SpeechErrorLike { error: string }
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: SpeechErrorLike) => void) | null;
  onend: (() => void) | null;
}
type SpeechCtor = new () => SpeechRecognitionLike;

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone blocked. Allow it in site settings, or type.',
  'service-not-allowed': 'Microphone blocked. Allow it in site settings, or type.',
  'audio-capture': 'No microphone found. Type your answer.',
  'no-speech': 'I heard nothing. Try again or type.',
  network: 'Voice service unreachable. Typing still works.',
};

export function useSpeechRecognition({ lang = 'en-US' }: { lang?: string } = {}) {
  const [supported, setSupported] = useState(false);
  const [status, setStatus] = useState<SpeechStatus>('idle');
  const [finalText, setFinalText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [needsTextFocus, setNeedsTextFocus] = useState(false);

  const ctorRef = useRef<SpeechCtor | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const statusRef = useRef<SpeechStatus>('idle');
  const baseRef = useRef('');
  const intentionalStopRef = useRef(false);

  const setStatusSafe = useCallback((next: SpeechStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const detach = useCallback((abort: boolean) => {
    const rec = recRef.current;
    recRef.current = null;
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      if (abort) rec.abort();
      else rec.stop();
    } catch {
      // Already stopped.
    }
  }, []);

  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (Ctor) {
      ctorRef.current = Ctor;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSupported(true);
    } else {
      statusRef.current = 'unsupported';
      setStatus('unsupported');
    }
    return () => {
      intentionalStopRef.current = true;
      detach(true);
      recRef.current = null;
    };
  }, [detach]);

  const start = useCallback(
    (baseText = '') => {
      const Ctor = ctorRef.current;
      if (!Ctor) return;
      if (statusRef.current === 'requesting' || statusRef.current === 'listening') return;
      intentionalStopRef.current = false;
      baseRef.current = baseText.trim() ? `${baseText.trim()} ` : '';
      setFinalText(baseRef.current);
      setInterimText('');
      setErrorMessage('');
      setNeedsTextFocus(false);
      detach(true);
      try {
        const rec = new Ctor();
        rec.lang = lang;
        rec.continuous = true;
        rec.interimResults = true;

        rec.onstart = () => {
          if (recRef.current !== rec) return;
          setStatusSafe('listening');
        };

        rec.onresult = (e) => {
          if (recRef.current !== rec) return;
          // Rebuild from the full list each time; appending causes duplicates on some mobile browsers.
          let final = '';
          let interim = '';
          for (let i = 0; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) final += r[0].transcript;
            else interim += r[0].transcript;
          }
          setFinalText(baseRef.current + final);
          setInterimText(interim);
          setStatusSafe('listening');
        };

        rec.onerror = (e) => {
          if (recRef.current !== rec) return;
          if (e.error === 'aborted') {
            if (statusRef.current !== 'error') setStatusSafe('idle');
            return;
          }
          const message = ERROR_MESSAGES[e.error] ?? 'Voice is not available right now. Type your answer instead.';
          setErrorMessage(message);
          if (e.error === 'no-speech') {
            setStatusSafe('idle');
          } else {
            setStatusSafe('error');
            setNeedsTextFocus(true);
          }
        };

        rec.onend = () => {
          if (recRef.current !== rec) return;
          recRef.current = null;
          if (statusRef.current === 'requesting' || statusRef.current === 'listening' || statusRef.current === 'processing') {
            setStatusSafe('idle');
          }
        };

        recRef.current = rec;
        setStatusSafe('requesting');
        rec.start();
      } catch {
        setErrorMessage('Voice is not available right now. Type your answer instead.');
        setStatusSafe('error');
        setNeedsTextFocus(true);
      }
    },
    [detach, lang, setStatusSafe],
  );

  const stop = useCallback(() => {
    const rec = recRef.current;
    if (!rec) return;
    if (statusRef.current !== 'listening' && statusRef.current !== 'requesting') return;
    intentionalStopRef.current = true;
    setStatusSafe('processing');
    try {
      rec.stop();
    } catch {
      detach(true);
      setStatusSafe('idle');
    }
  }, [detach, setStatusSafe]);

  const reset = useCallback(() => {
    intentionalStopRef.current = true;
    detach(true);
    baseRef.current = '';
    setFinalText('');
    setInterimText('');
    setErrorMessage('');
    setNeedsTextFocus(false);
    setStatusSafe(ctorRef.current ? 'idle' : 'unsupported');
  }, [detach, setStatusSafe]);

  return { supported, status, finalText, interimText, errorMessage, needsTextFocus, start, stop, reset };
}

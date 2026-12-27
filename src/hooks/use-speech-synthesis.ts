'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export function useSpeechSynthesis({ muted }: { muted: boolean }) {
  const [supported, setSupported] = useState(false);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const mutedRef = useRef(muted);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const pick = () => {
      const voices = synth.getVoices();
      voiceRef.current = voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
    };
    const timer = window.setTimeout(() => {
      setSupported(true);
    }, 0);
    pick();
    synth.addEventListener('voiceschanged', pick);
    return () => {
      window.clearTimeout(timer);
      synth.removeEventListener('voiceschanged', pick);
      synth.cancel();
    };
  }, []);

  const cancel = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // Synthesis is optional.
    }
  }, []);

  useEffect(() => {
    if (muted) cancel();
  }, [muted, cancel]);

  const speak = useCallback(
    (text: string) => {
      if (mutedRef.current || typeof window === 'undefined' || !('speechSynthesis' in window) || !text) return;
      try {
        const synth = window.speechSynthesis;
        synth.cancel();
        if (!voiceRef.current) {
          voiceRef.current = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('en')) ?? null;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.05;
        utterance.pitch = 1.4;
        if (voiceRef.current) utterance.voice = voiceRef.current;
        synth.speak(utterance);
      } catch {
        // Synthesis is optional.
      }
    },
    [],
  );

  return { supported, speak, cancel };
}

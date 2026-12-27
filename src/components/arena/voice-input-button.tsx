'use client';

import { useEffect, useRef } from 'react';
import { MicIcon, MicOffIcon } from '@/components/shared/icons';
import { useSpeechRecognition, type SpeechStatus } from '@/hooks/use-speech-recognition';
import { MAX_ANSWER_CHARS } from '@/lib/game/constants';

export interface VoiceStatusInfo {
  status: SpeechStatus;
  supported: boolean;
  errorMessage: string;
  needsFocus: boolean;
  requesting: boolean;
}

export function VoiceInputButton({
  disabled,
  draft,
  onTranscript,
  onStatus,
  onStart,
  onTruncated,
  onTranscriptSyncDone,
}: {
  disabled?: boolean;
  draft: string;
  onTranscript: (text: string) => void;
  onStatus: (info: VoiceStatusInfo) => void;
  onStart?: () => void;
  onTruncated?: () => void;
  onTranscriptSyncDone?: () => void;
}) {
  const { supported, status, finalText, interimText, errorMessage, needsTextFocus, start, stop } =
    useSpeechRecognition({ lang: 'en-US' });

  const draftRef = useRef(draft);
  const onTranscriptRef = useRef(onTranscript);
  const onStatusRef = useRef(onStatus);
  const onTruncatedRef = useRef(onTruncated);
  const onTranscriptSyncDoneRef = useRef(onTranscriptSyncDone);

  useEffect(() => {
    draftRef.current = draft;
    onTranscriptRef.current = onTranscript;
    onStatusRef.current = onStatus;
    onTruncatedRef.current = onTruncated;
    onTranscriptSyncDoneRef.current = onTranscriptSyncDone;
  }, [draft, onTranscript, onStatus, onTruncated, onTranscriptSyncDone]);

  useEffect(() => {
    onStatusRef.current({
      status,
      supported,
      errorMessage,
      needsFocus: needsTextFocus,
      requesting: status === 'requesting',
    });
  }, [status, supported, errorMessage, needsTextFocus]);

  useEffect(() => {
    if (status !== 'listening' && status !== 'processing') return;
    const combined = `${finalText}${interimText}`;
    if (!combined.trim()) return;
    if (combined.length > MAX_ANSWER_CHARS) {
      onTranscriptRef.current(combined.slice(0, MAX_ANSWER_CHARS));
      onTruncatedRef.current?.();
    } else {
      onTranscriptRef.current(combined);
    }
    onTranscriptSyncDoneRef.current?.();
  }, [finalText, interimText, status]);

  if (!supported) {
    return (
      <p className="tba-mic-copy-sub">
        Voice is not available in this browser. Type instead.
      </p>
    );
  }

  const listening = status === 'listening';
  const requesting = status === 'requesting';
  const live = listening || requesting;

  const label =
    status === 'listening'
      ? 'Stop'
      : status === 'requesting'
        ? 'Allow the microphone'
        : status === 'processing'
          ? 'Finishing'
          : status === 'error'
            ? 'Try mic again'
            : 'Speak';

  const hint =
    status === 'listening'
      ? 'Listening. Tap Stop when you finish.'
      : status === 'requesting'
        ? 'Allow the microphone in your browser.'
        : status === 'processing'
          ? 'Finishing the transcript.'
          : status === 'error'
            ? errorMessage
            : 'Tap to speak your answer. You can edit the text after.';

  return (
    <div className="tba-mic-cluster">
      <div className={`tba-mic-btn-wrap${listening ? ' is-live' : ''}`}>
        {listening && (
          <>
            <span className="tba-mic-ring" aria-hidden="true" />
            <span className="tba-mic-ring" aria-hidden="true" />
            <span className="tba-mic-ring" aria-hidden="true" />
          </>
        )}
        <button
          type="button"
          className={`tba-mic-btn${listening ? ' is-live' : ''}`}
          disabled={disabled || status === 'processing'}
          onClick={() => {
            if (live) {
              stop();
            } else {
              onStart?.();
              start(draftRef.current);
            }
          }}
          aria-label={label}
          aria-pressed={listening}
          title={label}
        >
          {listening ? <MicOffIcon size={26} /> : <MicIcon size={26} />}
        </button>
      </div>
      <div>
        <p className="tba-mic-copy-title">
          {listening ? 'Listening' : requesting ? 'Allow mic' : status === 'processing' ? 'Finishing' : 'Voice'}
        </p>
        <p className="tba-mic-copy-sub" aria-live="polite">
          {hint}
        </p>
      </div>
    </div>
  );
}

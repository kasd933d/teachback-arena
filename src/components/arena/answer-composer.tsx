'use client';

import { useEffect, useState } from 'react';
import { MAX_ANSWER_CHARS } from '@/lib/game/constants';
import { VoiceInputButton, type VoiceStatusInfo } from './voice-input-button';

export interface AnswerComposerProps {
  draft: string;
  onDraftChange: (draft: string) => void;
  onSubmit: (inputMode: 'voice' | 'text', allowFallback?: boolean) => void;
  disabled?: boolean;
  processing?: boolean;
  error?: { message: string; fallbackAllowed?: boolean } | null;
  failedAttempts?: number;
  onRetry?: () => void;
  online?: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onMicStart?: () => void;
  onVoiceRequesting?: (requesting: boolean) => void;
  roundKey: string;
  placeholder?: string;
}

export function AnswerComposer({
  draft,
  onDraftChange,
  onSubmit,
  disabled = false,
  processing = false,
  error = null,
  failedAttempts = 0,
  onRetry,
  online = true,
  textareaRef,
  onMicStart,
  onVoiceRequesting,
  roundKey,
  placeholder = 'Explain it to ZORB in your own words…',
}: AnswerComposerProps) {
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatusInfo | null>(null);
  const [usedVoice, setUsedVoice] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [showVoiceUnsupported, setShowVoiceUnsupported] = useState(false);

  useEffect(() => {
    // reset per round
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUsedVoice(false);
    setVoiceNote(null);
    onDraftChange('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundKey]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 170)}px`;
  }, [draft, textareaRef]);

  function submit(inputMode: 'voice' | 'text', allowFallback?: boolean) {
    if (draft.trim().length === 0) return;
    if (draft.length > MAX_ANSWER_CHARS) return;
    if (disabled || processing || !online) return;
    onSubmit(inputMode, allowFallback);
  }

  const overLimit = draft.length > MAX_ANSWER_CHARS;
  const empty = draft.trim().length === 0;
  const canSubmit = !empty && !overLimit && !disabled && !processing && online;

  return (
    <section className="tba-dock" aria-label="Your answer">
      <div className="tba-dock-inner">
        <div className="tba-dock-left">
          <VoiceInputButton
            disabled={disabled || processing}
            draft={draft}
            onTranscript={(text) => {
              const truncated = text.length >= MAX_ANSWER_CHARS;
              onDraftChange(text);
              setUsedVoice(true);
              if (truncated) {
                setVoiceNote('Transcript stopped at 1200 characters.');
              } else {
                setVoiceNote(null);
              }
            }}
            onStatus={(info) => {
              setVoiceStatus(info);
              setShowVoiceUnsupported(!info.supported);
              onVoiceRequesting?.(info.requesting);
            }}
            onStart={() => {
              onMicStart?.();
            }}
          />
          <p className="tba-mic-copy-sub">
            Your browser&apos;s speech service may process audio online. We never receive or store audio.
          </p>
          {showVoiceUnsupported && (
            <p className="tba-mic-copy-sub" role="note">
              Voice is not available in this browser. Type instead.
            </p>
          )}
          {voiceNote && (
            <p className="tba-mic-copy-sub" role="status" aria-live="polite">
              {voiceNote}
            </p>
          )}
        </div>

        <div className="tba-dock-right">
          <label className="tba-sr-only" htmlFor="answer-textarea">
            Your answer to ZORB
          </label>
          <textarea
            ref={textareaRef}
            id="answer-textarea"
            className="tba-answer-textarea"
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                submit(usedVoice ? 'voice' : 'text');
              }
            }}
            placeholder={placeholder}
            disabled={disabled || processing}
            maxLength={2000}
            aria-label="Your answer to ZORB"
            aria-describedby="answer-counter"
            rows={2}
          />
          {error && (
            <div className="tba-error-box" role="alert">
              <p className="tba-error-title">Answer could not be graded</p>
              <p className="tba-error-body">{error.message}</p>
              <div className="tba-error-actions">
                <button
                  type="button"
                  className="tba-secondary-btn"
                  onClick={onRetry}
                  disabled={processing}
                >
                  Try again
                </button>
                {failedAttempts >= 2 && error.fallbackAllowed && (
                  <button
                    type="button"
                    className="tba-secondary-btn"
                    onClick={() => submit(usedVoice ? 'voice' : 'text', true)}
                    disabled={processing}
                  >
                    Use practice scoring
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="tba-dock-status">
            <div className="tba-dock-meta">
              <span
                id="answer-counter"
                className={`tba-char-count${overLimit ? ' is-over' : ''}`}
                aria-live="polite"
              >
                {draft.length}/1200
              </span>
              {voiceStatus && voiceStatus.status === 'listening' && (
                <span className="tba-mic-copy-sub" aria-live="polite">
                  Listening…
                </span>
              )}
              {voiceStatus && voiceStatus.status === 'processing' && (
                <span className="tba-mic-copy-sub" aria-live="polite">
                  Finishing…
                </span>
              )}
              {voiceStatus?.errorMessage && voiceStatus.status === 'error' && (
                <span className="tba-mic-copy-sub" role="alert">
                  {voiceStatus.errorMessage}
                </span>
              )}
              {voiceStatus?.needsFocus && (
                <span className="tba-mic-copy-sub">
                  Type your answer in the text box.
                </span>
              )}
            </div>
            <div className="tba-dock-actions">
              <span className="tba-dock-hint">Ctrl+Enter to submit</span>
              <button
                type="button"
                className="tba-secondary-btn"
                onClick={() => onDraftChange('')}
                disabled={draft.length === 0 || processing}
                aria-label="Clear answer"
              >
                Clear
              </button>
              <button
                type="button"
                className="tba-send-btn"
                disabled={!canSubmit}
                onClick={() => submit(usedVoice ? 'voice' : 'text')}
                aria-busy={processing}
              >
                {processing ? (
                  <>
                    <span className="tba-spinner" aria-hidden="true" />
                    Grading
                  </>
                ) : (
                  <>
                    Teach ZORB <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

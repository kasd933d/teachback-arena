'use client';

import { VolumeOffIcon, VolumeOnIcon } from '@/components/shared/icons';

export function ZorbSpeechBubble({
  text,
  thinking = false,
  muted,
  onToggleMute,
  speakerLabel = 'ZORB',
}: {
  text: string;
  thinking?: boolean;
  muted: boolean;
  onToggleMute: () => void;
  speakerLabel?: string;
}) {
  return (
    <div className="tba-bubble-shell">
      <div className="tba-bubble">
        <div className="tba-bubble-shadow" aria-hidden="true" />
        <div className="tba-bubble-top">
          <span className="tba-bubble-tag">{speakerLabel}</span>
          <button
            type="button"
            className="tba-speak-btn"
            onClick={onToggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute ZORB voice' : 'Mute ZORB voice'}
            title={muted ? 'ZORB voice is off' : 'ZORB voice is on'}
          >
            {muted ? <VolumeOffIcon size={16} /> : <VolumeOnIcon size={16} />}
            {muted ? 'Voice off' : 'Voice on'}
          </button>
        </div>
        <p className="tba-bubble-quote" aria-live="polite" aria-atomic="true">
          {thinking ? (
            <>
              ZORB is thinking
              <span className="tba-thinking-dots" aria-hidden="true"><i /><i /><i /></span>
            </>
          ) : (
            `“${text}”`
          )}
        </p>
      </div>
    </div>
  );
}

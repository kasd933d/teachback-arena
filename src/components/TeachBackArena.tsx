'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRightIcon, InfoIcon, VolumeOffIcon, VolumeOnIcon, XIcon } from '@/components/shared/icons';
import { CosmicBackdrop } from '@/components/shared/cosmic-backdrop';
import { MissionSelect } from '@/components/mission-select';
import { ArenaLayout } from '@/components/arena/arena-layout';
import { BattleHud } from '@/components/arena/battle-hud';
import { ZorbCharacter, EMOTION_META } from '@/components/arena/zorb-character';
import { ZorbSpeechBubble } from '@/components/arena/zorb-speech-bubble';
import { RoundChallenge } from '@/components/arena/round-challenge';
import { AnswerComposer } from '@/components/arena/answer-composer';
import { BattleFeedback } from '@/components/arena/battle-feedback';
import { OutcomeOverlay } from '@/components/arena/outcome-overlay';
import { ReportView } from '@/components/results/report-view';
import { useLocalProgress } from '@/hooks/use-local-progress';
import { MotionConfig } from 'motion/react';
import { useBattle } from '@/hooks/use-battle';
import { useRoundTimer } from '@/hooks/use-round-timer';
import { useSpeechSynthesis } from '@/hooks/use-speech-synthesis';
import type { PublicMission } from '@/lib/game/game-state';
import { battleXp, meterValue } from '@/lib/game/game-state';
import type { FinalReport } from '@/lib/schemas/report';
import type { ZorbEmotion } from '@/lib/schemas/evaluation';

type View = 'landing' | 'select' | 'battle' | 'results';

export default function TeachBackArena() {
  const {
    loaded,
    profile,
    progress,
    muted,
    setMuted,
    recordBattleStart,
    recordRound,
    recordBattle,
    reset: resetProgress,
  } = useLocalProgress();
  const { speak, cancel } = useSpeechSynthesis({ muted });
  const battle = useBattle();
  const state = battle.state;

  const [view, setView] = useState<View>('landing');
  const [missions, setMissions] = useState<PublicMission[]>([]);
  const [selectedMission, setSelectedMission] = useState<PublicMission | null>(null);
  const [report, setReport] = useState<FinalReport | null>(null);
  const [finalEmotion, setFinalEmotion] = useState<ZorbEmotion>('defeated');
  const [showOutcome, setShowOutcome] = useState(false);
  const [outcome, setOutcome] = useState<'victory' | 'defeat'>('victory');
  const [outcomeStart, setOutcomeStart] = useState<ZorbEmotion>('confused');
  const [leaveConfirm, setLeaveConfirm] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [micRequesting, setMicRequesting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [online, setOnline] = useState(true);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recordedBattleRef = useRef<string | null>(null);
  const lastRoundCountRef = useRef(0);
  const lastSpeechKeyRef = useRef<string | null>(null);
  const lastInputModeRef = useRef<'voice' | 'text'>('text');

  useEffect(() => {
    fetch('/api/missions')
      .then((r) => r.json())
      .then((data: PublicMission[]) => setMissions(data))
      .catch(() => setMissions([]));
  }, []);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const roundKey = `${state.battleId ?? 'none'}-${state.roundNumber}`;
  const timerRunning = view === 'battle' && state.status === 'active' && !micRequesting && !showOutcome;
  const timer = useRoundTimer({ roundKey, seconds: 60, running: timerRunning });

  // record completed rounds for progress metrics
  useEffect(() => {
    if (state.rounds.length > lastRoundCountRef.current) {
      const newest = state.rounds[state.rounds.length - 1];
      recordRound(newest.inputMode);
      lastRoundCountRef.current = state.rounds.length;
    }
  }, [state.rounds, recordRound]);

  // record battle on completion
  useEffect(() => {
    if (state.status !== 'completed' || !state.battleId || !state.mission) return;
    if (recordedBattleRef.current === state.battleId) return;
    const last = state.rounds[state.rounds.length - 1];
    if (!last?.response.finalReport) return;
    const fr = last.response.finalReport;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReport(fr);
    setFinalEmotion(last.response.emotion);
    const provisional = state.rounds.some((r) => r.response.source === 'fallback');
    const summary = {
      battleId: state.battleId,
      missionId: state.mission.id,
      overallScore: fr.overallScore,
      outcome: fr.outcome,
      xp: battleXp(state),
      provisional,
      completedAt: new Date().toISOString(),
    };
    recordBattle(summary, battleXp(state), state.rounds.reduce((t, r) => t + r.elapsedSeconds, 0));
    recordedBattleRef.current = state.battleId;
  }, [state, state.status, state.battleId, state.mission, state.rounds, recordBattle]);

  // speak intro line on battle start
  useEffect(() => {
    if (view !== 'battle' || !state.mission) return;
    if (state.status === 'active' && state.rounds.length === 0) {
      const key = `intro-${state.battleId}`;
      if (lastSpeechKeyRef.current !== key) {
        lastSpeechKeyRef.current = key;
        speak(state.mission.introLine);
      }
    }
  }, [view, state.status, state.rounds.length, state.mission, state.battleId, speak]);

  // speak latest committed round reply
  useEffect(() => {
    if (view !== 'battle') return;
    const last = state.rounds[state.rounds.length - 1];
    if (!last) return;
    const key = `round-${state.battleId}-${last.roundNumber}`;
    if (lastSpeechKeyRef.current === key) return;
    lastSpeechKeyRef.current = key;
    speak(last.response.zorbReply);
  }, [view, state.rounds, state.battleId, speak]);

  // speak practice pending reply
  useEffect(() => {
    if (view !== 'battle' || !state.pending) return;
    const key = `pending-${state.battleId}-${state.pending.roundNumber}`;
    if (lastSpeechKeyRef.current === key) return;
    lastSpeechKeyRef.current = key;
    speak(state.pending.response.zorbReply);
  }, [view, state.pending, state.battleId, speak]);

  useEffect(() => {
    if (muted) cancel();
  }, [muted, cancel]);

  useEffect(() => {
    if (toast) {
      const t = window.setTimeout(() => setToast(null), 2400);
      return () => window.clearTimeout(t);
    }
  }, [toast]);

  const handleSubmitAnswer = useCallback(
    (inputMode: 'voice' | 'text', allowFallback = false) => {
      lastInputModeRef.current = inputMode;
      battle.submit({
        inputMode,
        elapsedSeconds: timer.elapsedSeconds,
        overtime: timer.overtime,
        allowFallback,
      });
    },
    [battle, timer.elapsedSeconds, timer.overtime],
  );

  const handlePickMission = useCallback(
    (mission: PublicMission) => {
      setSelectedMission(mission);
      recordBattleStart(mission.id);
      battle.start(mission);
      setReport(null);
      setView('battle');
      setLeaveConfirm(false);
      recordedBattleRef.current = null;
      lastRoundCountRef.current = 0;
      lastSpeechKeyRef.current = null;
    },
    [battle, recordBattleStart],
  );

  const handleNext = useCallback(() => {
    if (state.roundNumber >= 3) {
      const prevEmotion =
        state.rounds.length >= 2 ? state.rounds[state.rounds.length - 2].response.emotion : 'confused';
      setOutcomeStart(prevEmotion);
      if (report?.outcome) setOutcome(report.outcome);
      else setOutcome('victory');
      setShowOutcome(true);
    } else {
      battle.nextRound();
    }
  }, [state.roundNumber, state.rounds, report, battle]);

  const handleOutcomeDone = useCallback(() => {
    setShowOutcome(false);
    setView('results');
  }, []);

  const handleLeave = useCallback(() => {
    cancel();
    battle.abandon();
    setView('select');
    setLeaveConfirm(false);
    setSelectedMission(null);
  }, [battle, cancel]);

  const handleResetProgress = useCallback(() => {
    resetProgress();
    battle.reset();
    setView('landing');
    setReport(null);
    recordedBattleRef.current = null;
    lastRoundCountRef.current = 0;
    lastSpeechKeyRef.current = null;
  }, [resetProgress, battle]);

  const handleNewMission = useCallback(() => {
    battle.reset();
    setReport(null);
    recordedBattleRef.current = null;
    lastRoundCountRef.current = 0;
    lastSpeechKeyRef.current = null;
    setView('select');
  }, [battle]);

  const handleShare = useCallback(async () => {
    if (!report) return;
    const text = `TeachBack Arena — ${selectedMission?.title ?? ''}: ${report.overallScore}/100 (${report.outcome}). ${report.learningSummary}`;
    try {
      await navigator.clipboard.writeText(text);
      setToast('Copied to clipboard.');
    } catch {
      setToast('Could not copy.');
    }
  }, [report, selectedMission]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="tba-root">
      <CosmicBackdrop />

      {view !== 'landing' && (
        <div className="tba-shell">
          <div className="tba-topbar">
            <button
              type="button"
              className="tba-brand"
              onClick={() => {
                if (view === 'battle') setLeaveConfirm(true);
                else setView('landing');
              }}
            >
              <span className="tba-brand-mark">TB</span>
              <span>
                <span className="tba-brand-name">TeachBack Arena</span>
                <span className="tba-brand-sub">Voice-first battles</span>
              </span>
            </button>
            <div className="tba-nav-actions">
              <button
                type="button"
                className="tba-icon-btn"
                onClick={() => setMuted(!muted)}
                aria-pressed={muted}
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <VolumeOffIcon size={16} /> : <VolumeOnIcon size={16} />}
                <span className="tba-nav-label">{muted ? 'Muted' : 'Sound'}</span>
              </button>
              <button
                type="button"
                className="tba-icon-btn"
                onClick={() => setShowHelp(true)}
                aria-label="How to play"
              >
                <InfoIcon size={16} />
              </button>
              {view === 'battle' && (
                <button
                  type="button"
                  className="tba-danger-btn"
                  onClick={() => setLeaveConfirm(true)}
                >
                  Leave battle
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {view === 'battle' && leaveConfirm && (
        <div className="tba-shell">
          <div className="tba-leave-confirm">
            <span>Leave this battle? Progress for this battle is lost.</span>
            <button type="button" className="tba-danger-btn" onClick={handleLeave}>
              Leave
            </button>
            <button type="button" className="tba-secondary-btn" onClick={() => setLeaveConfirm(false)}>
              Stay
            </button>
          </div>
        </div>
      )}

      {view === 'battle' && !online && (
        <div className="tba-shell">
          <div className="tba-offline-banner">You appear to be offline. Answers cannot be graded.</div>
        </div>
      )}

      {view === 'landing' && (
        <div className="tba-shell">
          <div className="tba-intro-wrap">
            <div className="tba-landing-zorb-stage">
              <ZorbCharacter emotion="confused" understanding={0} />
            </div>
            <div className="tba-intro-panel tba-panel tba-corners">
              <span className="tba-kicker">TeachBack Arena</span>
              <h1 className="tba-holo-title">
                Teach the monster. <span className="arena-word">Defeat</span> the misconception.
              </h1>
              <p className="tba-subtitle">“I believe an API is a type of fruit. Prove me wrong!”</p>
              <p className="tba-lede">
                Voice-first battles against ZORB, a confused alien learner. Explain, correct, apply — in
                three rounds.
              </p>
              <div className="tba-cta-row">
                <button
                  type="button"
                  className="tba-enter-btn"
                  onClick={() => setView('select')}
                >
                  <span>Enter arena</span>
                  <span className="cta-icon-box">
                    <ArrowRightIcon size={20} />
                  </span>
                </button>
                <button
                  type="button"
                  className="tba-outline-btn"
                  onClick={() => setShowHelp(true)}
                >
                  How to play
                </button>
              </div>
              <ol className="tba-steps">
                <li className="tba-step">
                  <span className="tba-step-num">1</span> Explain the concept in your own words.
                </li>
                <li className="tba-step">
                  <span className="tba-step-num">2</span> Correct ZORB’s misconception.
                </li>
                <li className="tba-step">
                  <span className="tba-step-num">3</span> Apply it to a real example.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {view === 'select' && (
        <div className="tba-shell">
          <MissionSelect
            missions={missions}
            bestScores={progress.bestScores}
            totalXp={profile.totalXp}
            onPick={handlePickMission}
            onResetProgress={handleResetProgress}
            storageUnavailable={!loaded}
          />
        </div>
      )}

      {view === 'battle' && state.mission && (
        <div className="tba-arena-main tba-shell">
          <ArenaLayout
            hud={
              <BattleHud
                missionTitle={state.mission.title}
                roundNumber={state.roundNumber}
                roundsCompleted={state.rounds.length}
                xp={battleXp(state)}
                understanding={meterValue(state)}
                comboMultiplier={state.combo.comboMultiplier}
                currentCombo={state.combo.currentCombo}
                remaining={timer.remaining}
                overtime={timer.overtime}
                warning={timer.remaining <= 10 && !timer.overtime}
              />
            }
            zorbStage={
              <>
                <div className="tba-zorb-box">
                  <ZorbCharacter
                    emotion={state.emotion}
                    understanding={meterValue(state)}
                    thinking={state.status === 'processing'}
                    speaking={false}
                  />
                </div>
                <div className="tba-pedestal" />
                <div className="tba-specimen-tag">
                  {EMOTION_META[state.emotion].label} · {EMOTION_META[state.emotion].caption}
                </div>
              </>
            }
            bubble={
              <ZorbSpeechBubble
                text={
                  state.pending
                    ? state.pending.response.zorbReply
                    : state.rounds.length > 0
                      ? state.rounds[state.rounds.length - 1].response.zorbReply
                      : state.mission.introLine
                }
                thinking={state.status === 'processing'}
                muted={muted}
                onToggleMute={() => setMuted(!muted)}
              />
            }
            challenge={
              state.pending || state.rounds.length >= state.roundNumber ? null : (
                <RoundChallenge
                  roundNumber={state.roundNumber}
                  title={state.mission.rounds[state.roundNumber - 1].title}
                  challengePrompt={state.mission.rounds[state.roundNumber - 1].challengePrompt}
                  timeLimitSeconds={state.mission.rounds[state.roundNumber - 1].timeLimitSeconds}
                />
              )
            }
            main={
              state.pending ? (
                <BattleFeedback
                  round={
                    state.rounds[state.rounds.length - 1] ?? {
                      roundNumber: state.roundNumber,
                      inputMode: 'text',
                      answer: '',
                      response: state.pending.response,
                      xp: 0,
                      overtime: false,
                      elapsedSeconds: 0,
                    }
                  }
                  pending
                  practice={state.pending}
                  isLastRound={state.roundNumber === 3}
                  onNext={handleNext}
                  onAcceptPending={battle.acceptPending}
                  onRetryPending={() =>
                    battle.retryPendingWithAi({
                      inputMode: lastInputModeRef.current,
                      elapsedSeconds: timer.elapsedSeconds,
                      overtime: timer.overtime,
                      allowFallback: false,
                    })
                  }
                />
              ) : state.rounds.length >= state.roundNumber ? (
                <BattleFeedback
                  round={state.rounds[state.roundNumber - 1]}
                  isLastRound={state.roundNumber === 3}
                  onNext={handleNext}
                  onAcceptPending={battle.acceptPending}
                  onRetryPending={() => {}}
                />
              ) : (
                <AnswerComposer
                  draft={state.draft}
                  onDraftChange={battle.setDraft}
                  onSubmit={handleSubmitAnswer}
                  disabled={state.status !== 'active' && state.status !== 'error'}
                  processing={state.status === 'processing'}
                  error={state.error ? { message: state.error.message, fallbackAllowed: state.error.fallbackAllowed } : null}
                  failedAttempts={state.failedAttempts}
                  onRetry={() => handleSubmitAnswer(lastInputModeRef.current)}
                  online={online}
                  textareaRef={textareaRef}
                  onMicStart={cancel}
                  onVoiceRequesting={setMicRequesting}
                  roundKey={roundKey}
                />
              )
            }
            roundKey={roundKey}
          />
        </div>
      )}

      {view === 'results' && report && (
        <div className="tba-results-wrap">
          <ReportView
            report={report}
            missionTitle={selectedMission?.title ?? ''}
            totalXp={profile.totalXp}
            onNewMission={handleNewMission}
            onShare={handleShare}
          />
        </div>
      )}

      {showOutcome && (
        <OutcomeOverlay
          outcome={outcome}
          startEmotion={outcomeStart}
          finalEmotion={finalEmotion}
          onDone={handleOutcomeDone}
        />
      )}

      {showHelp && (
        <div className="tba-modal-backdrop" onClick={() => setShowHelp(false)}>
          <div className="tba-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tba-modal-head">
              <div>
                <span className="tba-kicker">How to play</span>
                <h2 className="tba-modal-title">Teach ZORB in three rounds</h2>
              </div>
              <button
                type="button"
                className="tba-close-btn"
                onClick={() => setShowHelp(false)}
                aria-label="Close"
              >
                <XIcon size={18} />
              </button>
            </div>
            <ol className="tba-steps-list">
              <li className="tba-step-item">
                <span className="tba-step-num">1</span>
                <div>
                  <h3>Explain</h3>
                  <p>Describe the concept in your own words, with an everyday comparison.</p>
                </div>
              </li>
              <li className="tba-step-item">
                <span className="tba-step-num">2</span>
                <div>
                  <h3>Correct</h3>
                  <p>ZORB states a misconception. Explain why it is wrong.</p>
                </div>
              </li>
              <li className="tba-step-item">
                <span className="tba-step-num">3</span>
                <div>
                  <h3>Apply</h3>
                  <p>Walk through a real example end to end.</p>
                </div>
              </li>
            </ol>
            <p className="tba-modal-note">
              Voice is optional. Tap the mic, speak, then edit the text. Your browser may process audio
              online; we never store it.
            </p>
          </div>
        </div>
      )}

      {toast && (
        <div className="tba-toast-region">
          <div className="tba-toast">{toast}</div>
        </div>
      )}
      </div>
    </MotionConfig>
  );
}

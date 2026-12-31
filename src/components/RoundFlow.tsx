import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Home,
  Play,
  Repeat,
  Rewind,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import {
  audioPlayer,
  createClipFromBlob,
  startMicRecording,
  type RecordingController,
} from '../audio';
import {
  MAX_AUDIO_SECONDS,
  type AudioClip,
  type PlayDirection,
  type PlaybackRate,
} from '../types';
import {
  AppShell,
  DeckScreen,
  RecordPad,
  TactileButton,
  TopBar,
  WaveformCanvas,
  formatDuration,
  formatTime,
} from './ui';

type RoundStep = 'pass' | 'challenge' | 'reveal';
type RevealPair = 'compare' | 'bonus';
type ActiveTrack =
  | 'challenge-rev'
  | 'attempt-norm'
  | 'attempt-rev'
  | 'orig-norm'
  | 'orig-rev'
  | null;

interface RoundFlowProps {
  challenge: AudioClip;
  modeBadge: string;
  newRoundLabel?: string;
  secretLabel?: string;
  onBackHome: () => void;
  onNewRound: () => void;
}

export function RoundFlow({
  challenge,
  modeBadge,
  newRoundLabel = 'Nova rodada',
  secretLabel,
  onBackHome,
  onNewRound,
}: RoundFlowProps) {
  const [step, setStep] = useState<RoundStep>('pass');
  const [attempt, setAttempt] = useState<AudioClip | null>(null);
  const [rate, setRate] = useState<PlaybackRate>(1);
  const [listenCount, setListenCount] = useState(0);

  // Estado de gravação da tentativa (Pessoa 2)
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Estado de reprodução
  const [activeTrack, setActiveTrack] = useState<ActiveTrack>(null);
  const [progress, setProgress] = useState(0);

  // Estado da revelação
  const [revealPair, setRevealPair] = useState<RevealPair>('compare');
  const [sequencePlaying, setSequencePlaying] = useState(false);
  const [showSecret, setShowSecret] = useState(false);

  const controllerRef = useRef<RecordingController | null>(null);
  const isStoppingRef = useRef(false);
  const seqTokenRef = useRef(0);
  const seqTimerRef = useRef<number | null>(null);

  const stopAllAudio = () => {
    seqTokenRef.current += 1;
    if (seqTimerRef.current !== null) {
      window.clearTimeout(seqTimerRef.current);
      seqTimerRef.current = null;
    }
    audioPlayer.stop();
    setSequencePlaying(false);
    setActiveTrack(null);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      seqTokenRef.current += 1;
      if (seqTimerRef.current !== null) {
        window.clearTimeout(seqTimerRef.current);
      }
      controllerRef.current?.cancel();
      audioPlayer.stop();
    };
  }, []);

  const playTrack = (track: Exclude<ActiveTrack, null>, buffer: AudioBuffer) => {
    if (activeTrack === track && !sequencePlaying) {
      stopAllAudio();
      return;
    }
    stopAllAudio();
    if (track === 'challenge-rev') {
      setListenCount((prev) => prev + 1);
    }
    setActiveTrack(track);
    setProgress(0);
    void audioPlayer.play(buffer, rate, {
      onProgress: (p) => setProgress(p),
      onEnd: () => {
        setActiveTrack(null);
        setProgress(0);
      },
    });
  };

  const finishRecording = async () => {
    const controller = controllerRef.current;
    if (!controller || isStoppingRef.current) return;
    isStoppingRef.current = true;
    controllerRef.current = null;
    setIsRecording(false);
    setIsProcessing(true);

    try {
      const blob = await controller.stop();
      const clip = await createClipFromBlob(blob);
      setAttempt(clip);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não deu para processar a gravação.'
      );
      setElapsed(0);
      setLiveLevels([]);
    } finally {
      isStoppingRef.current = false;
      setIsProcessing(false);
    }
  };

  const handleToggleRecord = async () => {
    if (isProcessing) return;
    if (isRecording) {
      await finishRecording();
      return;
    }

    stopAllAudio();
    setError(null);
    setElapsed(0);
    setLiveLevels([]);

    try {
      const controller = await startMicRecording({
        onLevel: (levels) => setLiveLevels(levels),
        onTime: (secs) => setElapsed(secs),
        onAutoStop: () => {
          void finishRecording();
        },
      });
      controllerRef.current = controller;
      setIsRecording(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao abrir o microfone.');
    }
  };

  const handleRetakeAttempt = () => {
    stopAllAudio();
    setAttempt(null);
    setElapsed(0);
    setLiveLevels([]);
    setError(null);
  };

  const handleGoReveal = () => {
    if (!attempt) return;
    stopAllAudio();
    setRevealPair('compare');
    setStep('reveal');
  };

  const getRevealTracks = () => {
    if (!attempt) return null;
    if (revealPair === 'compare') {
      return {
        first: {
          id: 'orig-norm' as const,
          label: 'Original · Normal',
          tone: 'normal' as const,
          buffer: challenge.buffer,
          peaks: challenge.peaks,
          mirrored: false,
          duration: challenge.duration,
        },
        second: {
          id: 'attempt-rev' as const,
          label: 'Imitação · Reverso',
          tone: 'reverse' as const,
          buffer: attempt.reverseBuffer,
          peaks: attempt.peaks,
          mirrored: true,
          duration: attempt.duration,
        },
      };
    }

    return {
      first: {
        id: 'orig-rev' as const,
        label: 'Original · Reverso',
        tone: 'reverse' as const,
        buffer: challenge.reverseBuffer,
        peaks: challenge.peaks,
        mirrored: true,
        duration: challenge.duration,
      },
      second: {
        id: 'attempt-norm' as const,
        label: 'Imitação · Normal',
        tone: 'normal' as const,
        buffer: attempt.buffer,
        peaks: attempt.peaks,
        mirrored: false,
        duration: attempt.duration,
      },
    };
  };

  const handlePlaySequence = () => {
    const pair = getRevealTracks();
    if (!pair) return;
    if (sequencePlaying) {
      stopAllAudio();
      return;
    }

    stopAllAudio();
    const token = ++seqTokenRef.current;
    setSequencePlaying(true);

    const runSecond = () => {
      if (seqTokenRef.current !== token) return;
      setActiveTrack(pair.second.id);
      setProgress(0);
      void audioPlayer.play(pair.second.buffer, rate, {
        onProgress: (p) => {
          if (seqTokenRef.current === token) setProgress(p);
        },
        onEnd: () => {
          if (seqTokenRef.current !== token) return;
          setActiveTrack(null);
          setProgress(0);
          setSequencePlaying(false);
        },
      });
    };

    setActiveTrack(pair.first.id);
    setProgress(0);
    void audioPlayer.play(pair.first.buffer, rate, {
      onProgress: (p) => {
        if (seqTokenRef.current === token) setProgress(p);
      },
      onEnd: () => {
        if (seqTokenRef.current !== token) return;
        setActiveTrack(null);
        setProgress(0);
        seqTimerRef.current = window.setTimeout(runSecond, 420);
      },
    });
  };

  const renderRateSwitch = () => (
    <div className="seg-switch" role="group" aria-label="Velocidade">
      <button
        type="button"
        className={`seg-btn ${rate === 1 ? 'is-active' : ''}`}
        onClick={() => {
          stopAllAudio();
          setRate(1);
        }}
      >
        1×
      </button>
      <button
        type="button"
        className={`seg-btn ${rate === 0.75 ? 'is-active' : ''}`}
        onClick={() => {
          stopAllAudio();
          setRate(0.75);
        }}
      >
        0.75×
      </button>
    </div>
  );

  // ========= TELA 1: ESCUDO ANTI-SPOILER =========
  if (step === 'pass') {
    return (
      <AppShell>
        <TopBar
          label={`${modeBadge} · Passar`}
          dotTone="reverse"
          onBack={() => {
            stopAllAudio();
            onBackHome();
          }}
        />
        <section className="stage">
          <div className="panel panel-highlight-cyan center-stack">
            <div className="shield-orb">
              <EyeOff size={38} strokeWidth={2.2} />
            </div>
            <span className="badge-chip cyan">Áudio protegido</span>
            <h1 className="stage-title">Passe o celular!</h1>
            <p className="stage-subtitle" style={{ maxWidth: 260 }}>
              O áudio normal ficou trancado. Quem vai adivinhar toca no botão
              abaixo quando estiver pronto.
            </p>
          </div>
        </section>
        <div className="dock">
          <TactileButton
            variant="reverse"
            size="lg"
            fullWidth
            onClick={() => setStep('challenge')}
          >
            <Rewind size={20} strokeWidth={2.5} />
            Estou pronto — ouvir reverso
          </TactileButton>
        </div>
      </AppShell>
    );
  }

  // ========= TELA 2: DESAFIO (PESSOA 2) =========
  if (step === 'challenge') {
    const challengePlaying = activeTrack === 'challenge-rev';
    const attNormPlaying = activeTrack === 'attempt-norm';
    const attRevPlaying = activeTrack === 'attempt-rev';
    const attDirection: PlayDirection | null = attNormPlaying
      ? 'normal'
      : attRevPlaying
      ? 'reverse'
      : null;

    return (
      <AppShell>
        <TopBar
          label={`${modeBadge} · Desafio`}
          dotTone="reverse"
          onBack={() => {
            stopAllAudio();
            controllerRef.current?.cancel();
            onBackHome();
          }}
          rightSlot={
            listenCount > 0 ? (
              <span className="badge-chip cyan" title="Vezes que ouviu">
                {listenCount}×
              </span>
            ) : null
          }
        />

        <section className="stage">
          {/* Card do desafio (SÓ reverso liberado) */}
          <div className="panel panel-highlight-cyan" style={{ gap: 8, padding: 12 }}>
            <div
              className="row-inline"
              style={{ justifyContent: 'space-between' }}
            >
              <span className="eyebrow" style={{ color: 'var(--cyan)' }}>
                1. Desafio invertido
              </span>
              {renderRateSwitch()}
            </div>

            <DeckScreen
              statusLabel={challengePlaying ? 'Reproduzindo' : 'Reverso'}
              ledState="reverse"
              rightLabel={formatDuration(challenge.duration)}
              waveMode={challengePlaying ? 'playing' : 'ready'}
              tone="reverse"
              peaks={challenge.peaks}
              mirrored
              progress={challengePlaying ? progress : 0}
              waveHeight={42}
            />

            <TactileButton
              variant="reverse"
              size="md"
              fullWidth
              active={challengePlaying}
              onClick={() => playTrack('challenge-rev', challenge.reverseBuffer)}
            >
              {challengePlaying ? (
                <>
                  <Square size={16} fill="currentColor" strokeWidth={0} />
                  Parar reverso
                </>
              ) : (
                <>
                  <Rewind size={18} strokeWidth={2.5} />
                  Ouvir reverso
                </>
              )}
            </TactileButton>
          </div>

          {/* Card da tentativa (Pessoa 2) */}
          <div className="panel panel-stretch" style={{ padding: 12 }}>
            <div
              className="row-inline"
              style={{ justifyContent: 'space-between' }}
            >
              <span className="eyebrow">2. Sua imitação</span>
              <span className="mono-timer">
                máx. {MAX_AUDIO_SECONDS}s
              </span>
            </div>

            {error ? (
              <div className="error-pill">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            ) : null}

            {!attempt ? (
              <div className="center-stack" style={{ gap: 8 }}>
                <RecordPad
                  isRecording={isRecording}
                  elapsed={elapsed}
                  disabled={isProcessing}
                  size={88}
                  onClick={() => void handleToggleRecord()}
                />
                <div className="big-timer" style={{ fontSize: 20 }}>
                  {formatTime(elapsed)} <span>/ {formatTime(MAX_AUDIO_SECONDS)}</span>
                </div>
                <div style={{ width: '100%', maxWidth: 260 }}>
                  <WaveformCanvas
                    mode={isRecording ? 'recording' : 'idle'}
                    tone="normal"
                    liveLevels={liveLevels}
                    height={26}
                  />
                </div>
                <p className="stage-subtitle" style={{ fontSize: 12 }}>
                  {isProcessing
                    ? 'Invertendo sua voz…'
                    : isRecording
                    ? 'Toque no quadrado para parar'
                    : 'Imite exatamente o som invertido'}
                </p>
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  flex: 1,
                  justifyContent: 'center',
                }}
              >
                <DeckScreen
                  statusLabel={
                    attDirection === 'normal'
                      ? 'Sua voz · Normal'
                      : attDirection === 'reverse'
                      ? 'Sua voz · Reverso'
                      : 'Imitação pronta'
                  }
                  ledState={
                    attDirection === 'reverse'
                      ? 'reverse'
                      : attDirection === 'normal'
                      ? 'normal'
                      : 'idle'
                  }
                  rightLabel={formatDuration(attempt.duration)}
                  waveMode={attDirection ? 'playing' : 'ready'}
                  tone={attDirection === 'reverse' ? 'reverse' : 'normal'}
                  peaks={attempt.peaks}
                  mirrored={attDirection === 'reverse'}
                  progress={attDirection ? progress : 0}
                  waveHeight={46}
                />

                <div className="row-2">
                  <TactileButton
                    variant="normal"
                    size="sm"
                    active={attNormPlaying}
                    onClick={() => playTrack('attempt-norm', attempt.buffer)}
                  >
                    {attNormPlaying ? (
                      <Square size={13} fill="currentColor" strokeWidth={0} />
                    ) : (
                      <Volume2 size={15} strokeWidth={2.4} />
                    )}
                    Normal
                  </TactileButton>
                  <TactileButton
                    variant="reverse"
                    size="sm"
                    active={attRevPlaying}
                    onClick={() =>
                      playTrack('attempt-rev', attempt.reverseBuffer)
                    }
                  >
                    {attRevPlaying ? (
                      <Square size={13} fill="currentColor" strokeWidth={0} />
                    ) : (
                      <Rewind size={15} strokeWidth={2.4} />
                    )}
                    Reverso
                  </TactileButton>
                </div>

                <TactileButton
                  variant="neutral"
                  size="sm"
                  fullWidth
                  onClick={handleRetakeAttempt}
                >
                  <RotateCcw size={14} strokeWidth={2.4} />
                  Regravar tentativa
                </TactileButton>
              </div>
            )}
          </div>
        </section>

        <div className="dock">
          <TactileButton
            variant="reveal"
            size="lg"
            fullWidth
            disabled={!attempt || isRecording || isProcessing}
            onClick={handleGoReveal}
          >
            <Play size={18} fill="currentColor" strokeWidth={0} />
            Revelar e comparar
          </TactileButton>
        </div>
      </AppShell>
    );
  }

  // ========= TELA 3: REVELAÇÃO =========
  const pair = getRevealTracks();
  const firstActive = pair ? activeTrack === pair.first.id : false;
  const secondActive = pair ? activeTrack === pair.second.id : false;

  return (
    <AppShell>
      <TopBar
        label="Revelação"
        dotTone="reveal"
        onBack={() => {
          stopAllAudio();
          onBackHome();
        }}
      />

      <section className="stage" style={{ gap: 10 }}>
        <div
          className="row-inline"
          style={{ justifyContent: 'space-between', alignItems: 'center' }}
        >
          <div>
            <div className="eyebrow" style={{ color: 'var(--amber)' }}>
              Hora da verdade
            </div>
            <h1 className="stage-title" style={{ fontSize: 22 }}>
              {revealPair === 'compare' ? 'Ficou parecido?' : 'Áudios trocados'}
            </h1>
          </div>
          {renderRateSwitch()}
        </div>

        {secretLabel ? (
          <div
            className="panel"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '9px 12px',
            }}
          >
            <span style={{ fontSize: 13.5, fontWeight: 700 }}>
              {showSecret ? secretLabel : '••••••••••••'}
            </span>
            <button
              type="button"
              className="badge-chip amber"
              onClick={() => setShowSecret((prev) => !prev)}
            >
              {showSecret ? <EyeOff size={12} /> : <Eye size={12} />}
              {showSecret ? 'Ocultar' : 'Ver frase'}
            </button>
          </div>
        ) : null}

        <div className="seg-switch" style={{ width: '100%' }}>
          <button
            type="button"
            className={`seg-btn ${revealPair === 'compare' ? 'is-active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              stopAllAudio();
              setRevealPair('compare');
            }}
          >
            Original × Reverso
          </button>
          <button
            type="button"
            className={`seg-btn ${revealPair === 'bonus' ? 'is-active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              stopAllAudio();
              setRevealPair('bonus');
            }}
          >
            Bônus
          </button>
        </div>

        {pair ? (
          <div
            style={{
              flex: '1 1 auto',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <div
              className={`panel ${
                pair.first.tone === 'normal'
                  ? 'panel-highlight-coral'
                  : 'panel-highlight-cyan'
              }`}
              style={{ padding: 12, gap: 8 }}
            >
              <DeckScreen
                statusLabel={pair.first.label}
                ledState={pair.first.tone}
                rightLabel={formatDuration(pair.first.duration)}
                waveMode={firstActive ? 'playing' : 'ready'}
                tone={pair.first.tone}
                peaks={pair.first.peaks}
                mirrored={pair.first.mirrored}
                progress={firstActive ? progress : 0}
                waveHeight={42}
              />
              <TactileButton
                variant={pair.first.tone}
                size="sm"
                fullWidth
                active={firstActive}
                onClick={() => playTrack(pair.first.id, pair.first.buffer)}
              >
                {firstActive ? (
                  <>
                    <Square size={13} fill="currentColor" strokeWidth={0} />
                    Parar
                  </>
                ) : (
                  <>
                    <Play size={14} fill="currentColor" strokeWidth={0} />
                    Ouvir {pair.first.label}
                  </>
                )}
              </TactileButton>
            </div>

            <div
              className={`panel ${
                pair.second.tone === 'normal'
                  ? 'panel-highlight-coral'
                  : 'panel-highlight-cyan'
              }`}
              style={{ padding: 12, gap: 8 }}
            >
              <DeckScreen
                statusLabel={pair.second.label}
                ledState={pair.second.tone}
                rightLabel={formatDuration(pair.second.duration)}
                waveMode={secondActive ? 'playing' : 'ready'}
                tone={pair.second.tone}
                peaks={pair.second.peaks}
                mirrored={pair.second.mirrored}
                progress={secondActive ? progress : 0}
                waveHeight={42}
              />
              <TactileButton
                variant={pair.second.tone}
                size="sm"
                fullWidth
                active={secondActive}
                onClick={() => playTrack(pair.second.id, pair.second.buffer)}
              >
                {secondActive ? (
                  <>
                    <Square size={13} fill="currentColor" strokeWidth={0} />
                    Parar
                  </>
                ) : (
                  <>
                    <Play size={14} fill="currentColor" strokeWidth={0} />
                    Ouvir {pair.second.label}
                  </>
                )}
              </TactileButton>
            </div>

            <TactileButton
              variant="reveal"
              size="md"
              fullWidth
              active={sequencePlaying}
              onClick={handlePlaySequence}
            >
              {sequencePlaying ? (
                <>
                  <Square size={15} fill="currentColor" strokeWidth={0} />
                  Parar sequência
                </>
              ) : (
                <>
                  <Repeat size={17} strokeWidth={2.4} />
                  Ouvir os dois em sequência
                </>
              )}
            </TactileButton>
          </div>
        ) : null}
      </section>

      <div className="dock">
        <div className="row-inline">
          <TactileButton
            variant="neutral"
            size="lg"
            style={{ width: 60, flexShrink: 0 }}
            onClick={() => {
              stopAllAudio();
              onBackHome();
            }}
            aria-label="Voltar ao início"
          >
            <Home size={20} strokeWidth={2.3} />
          </TactileButton>
          <TactileButton
            variant="reverse"
            size="lg"
            fullWidth
            onClick={() => {
              stopAllAudio();
              onNewRound();
            }}
          >
            <RotateCcw size={18} strokeWidth={2.5} />
            {newRoundLabel}
          </TactileButton>
        </div>
      </div>
    </AppShell>
  );
}

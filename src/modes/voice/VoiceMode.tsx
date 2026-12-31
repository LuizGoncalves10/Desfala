import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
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
} from '../../audio';
import { RoundFlow } from '../../components/RoundFlow';
import {
  AppShell,
  DeckScreen,
  RecordPad,
  TactileButton,
  TopBar,
  formatDuration,
  formatTime,
} from '../../components/ui';
import {
  MAX_AUDIO_SECONDS,
  type AudioClip,
  type PlayDirection,
  type PlaybackRate,
} from '../../types';

type VoiceStep = 'record' | 'review' | 'round';

export function VoiceMode({ onBackHome }: { onBackHome: () => void }) {
  const [step, setStep] = useState<VoiceStep>('record');
  const [clip, setClip] = useState<AudioClip | null>(null);
  const [roundKey, setRoundKey] = useState(0);

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>([]);
  const [hitLimit, setHitLimit] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [playingSide, setPlayingSide] = useState<PlayDirection | null>(null);
  const [progress, setProgress] = useState(0);
  const [rate, setRate] = useState<PlaybackRate>(1);

  const controllerRef = useRef<RecordingController | null>(null);
  const isStoppingRef = useRef(false);

  const stopPlayback = () => {
    audioPlayer.stop();
    setPlayingSide(null);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      controllerRef.current?.cancel();
      audioPlayer.stop();
    };
  }, []);

  const finishRecording = async (fromAutoStop: boolean) => {
    const controller = controllerRef.current;
    if (!controller || isStoppingRef.current) return;
    isStoppingRef.current = true;
    controllerRef.current = null;
    setIsRecording(false);
    setIsProcessing(true);

    try {
      const blob = await controller.stop();
      const recorded = await createClipFromBlob(blob);
      setClip(recorded);
      setHitLimit(fromAutoStop);
      setError(null);
      setStep('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao processar o áudio.');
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
      await finishRecording(false);
      return;
    }

    stopPlayback();
    setError(null);
    setHitLimit(false);
    setElapsed(0);
    setLiveLevels([]);

    try {
      const controller = await startMicRecording({
        onLevel: (levels) => setLiveLevels(levels),
        onTime: (secs) => setElapsed(secs),
        onAutoStop: () => {
          void finishRecording(true);
        },
      });
      controllerRef.current = controller;
      setIsRecording(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao acessar o microfone.');
    }
  };

  const handlePreview = (side: PlayDirection) => {
    if (!clip) return;
    if (playingSide === side) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingSide(side);
    setProgress(0);
    const target = side === 'normal' ? clip.buffer : clip.reverseBuffer;
    void audioPlayer.play(target, rate, {
      onProgress: (p) => setProgress(p),
      onEnd: () => {
        setPlayingSide(null);
        setProgress(0);
      },
    });
  };

  const handleRerecord = () => {
    stopPlayback();
    setClip(null);
    setHitLimit(false);
    setElapsed(0);
    setLiveLevels([]);
    setError(null);
    setStep('record');
  };

  const handleNewRound = () => {
    stopPlayback();
    setClip(null);
    setHitLimit(false);
    setElapsed(0);
    setLiveLevels([]);
    setError(null);
    setRate(1);
    setRoundKey((k) => k + 1);
    setStep('record');
  };

  if (step === 'round' && clip) {
    return (
      <RoundFlow
        key={roundKey}
        challenge={clip}
        modeBadge="Voz"
        newRoundLabel="Gravar novo áudio"
        onBackHome={onBackHome}
        onNewRound={handleNewRound}
      />
    );
  }

  return (
    <AppShell>
      <TopBar
        label={step === 'review' ? 'Voz · Conferir' : 'Voz · Gravar'}
        dotTone="normal"
        onBack={() => {
          stopPlayback();
          controllerRef.current?.cancel();
          onBackHome();
        }}
      />

      <section className="stage">
        {step === 'record' ? (
          <>
            <div style={{ textAlign: 'center', padding: '2px 6px' }}>
              <div className="eyebrow" style={{ color: '#ff7a61', marginBottom: 4 }}>
                Pessoa 1
              </div>
              <h1 className="stage-title">Grave a frase secreta</h1>
              <p className="stage-subtitle" style={{ marginTop: 4 }}>
                Se afaste da galera para ninguém ouvir o áudio original.
              </p>
            </div>

            <DeckScreen
              statusLabel={
                isProcessing
                  ? 'Invertendo…'
                  : isRecording
                  ? 'Gravando'
                  : 'Microfone pronto'
              }
              ledState={isRecording ? 'rec' : 'idle'}
              rightLabel={`MÁX ${MAX_AUDIO_SECONDS}S`}
              waveMode={isRecording ? 'recording' : 'idle'}
              tone="normal"
              liveLevels={liveLevels}
              waveHeight={72}
            />

            {error ? (
              <div className="error-pill">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            ) : null}

            <div className="center-stack">
              <RecordPad
                isRecording={isRecording}
                elapsed={elapsed}
                disabled={isProcessing}
                size={118}
                onClick={() => void handleToggleRecord()}
              />

              <div className="big-timer">
                {formatTime(elapsed)} <span>/ {formatTime(MAX_AUDIO_SECONDS)}</span>
              </div>

              <p className="stage-subtitle" style={{ fontSize: 12.5 }}>
                {isProcessing
                  ? 'Preparando o áudio invertido…'
                  : isRecording
                  ? 'Toque no quadrado para finalizar'
                  : 'Toque no botão vermelho para gravar'}
              </p>
            </div>
          </>
        ) : clip ? (
          <>
            <div
              className="row-inline"
              style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
            >
              <div>
                <div className="eyebrow" style={{ color: 'var(--cyan)', marginBottom: 4 }}>
                  Conferência
                </div>
                <h1 className="stage-title">Ficou bom?</h1>
              </div>

              <div className="seg-switch" role="group" aria-label="Velocidade">
                <button
                  type="button"
                  className={`seg-btn ${rate === 1 ? 'is-active' : ''}`}
                  onClick={() => {
                    stopPlayback();
                    setRate(1);
                  }}
                >
                  1×
                </button>
                <button
                  type="button"
                  className={`seg-btn ${rate === 0.75 ? 'is-active' : ''}`}
                  onClick={() => {
                    stopPlayback();
                    setRate(0.75);
                  }}
                >
                  0.75×
                </button>
              </div>
            </div>

            <div className="panel panel-stretch">
              <DeckScreen
                statusLabel={
                  playingSide === 'normal'
                    ? 'Ouvindo · Normal'
                    : playingSide === 'reverse'
                    ? 'Ouvindo · Reverso'
                    : 'Áudio capturado'
                }
                ledState={
                  playingSide === 'reverse'
                    ? 'reverse'
                    : playingSide === 'normal'
                    ? 'normal'
                    : 'idle'
                }
                rightLabel={formatDuration(clip.duration)}
                waveMode={playingSide ? 'playing' : 'ready'}
                tone={playingSide === 'reverse' ? 'reverse' : 'normal'}
                peaks={clip.peaks}
                mirrored={playingSide === 'reverse'}
                progress={playingSide ? progress : 0}
                waveHeight={84}
              />

              {hitLimit ? (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <span className="badge-chip amber">
                    Limite de {MAX_AUDIO_SECONDS}s atingido
                  </span>
                </div>
              ) : null}

              <div className="row-2">
                <TactileButton
                  variant="normal"
                  size="lg"
                  active={playingSide === 'normal'}
                  onClick={() => handlePreview('normal')}
                >
                  {playingSide === 'normal' ? (
                    <Square size={16} fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Volume2 size={18} strokeWidth={2.4} />
                  )}
                  Normal
                </TactileButton>

                <TactileButton
                  variant="reverse"
                  size="lg"
                  active={playingSide === 'reverse'}
                  onClick={() => handlePreview('reverse')}
                >
                  {playingSide === 'reverse' ? (
                    <Square size={16} fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Rewind size={19} strokeWidth={2.4} />
                  )}
                  Reverso
                </TactileButton>
              </div>

              <TactileButton
                variant="neutral"
                size="md"
                fullWidth
                onClick={handleRerecord}
              >
                <RotateCcw size={16} strokeWidth={2.4} />
                Regravar
              </TactileButton>
            </div>
          </>
        ) : null}
      </section>

      {step === 'review' && clip ? (
        <div className="dock">
          <TactileButton
            variant="reverse"
            size="lg"
            fullWidth
            onClick={() => {
              stopPlayback();
              setStep('round');
            }}
          >
            Finalizar e passar
            <ArrowRight size={20} strokeWidth={2.5} />
          </TactileButton>
        </div>
      ) : null}
    </AppShell>
  );
}

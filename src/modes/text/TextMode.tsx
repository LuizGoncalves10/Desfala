import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Pencil,
  Rewind,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { audioPlayer, loadAudioClip } from '../../audio';
import { RoundFlow } from '../../components/RoundFlow';
import {
  AppShell,
  DeckScreen,
  TactileButton,
  TopBar,
  formatDuration,
} from '../../components/ui';
import {
  MAX_TEXT_LENGTH,
  type AudioClip,
  type PlayDirection,
  type PlaybackRate,
} from '../../types';

type TextStep = 'write' | 'review' | 'round';

export function TextMode({ onBackHome }: { onBackHome: () => void }) {
  const [step, setStep] = useState<TextStep>('write');
  const [draft, setDraft] = useState('');
  const [generatedText, setGeneratedText] = useState('');
  const [clip, setClip] = useState<AudioClip | null>(null);
  const [roundKey, setRoundKey] = useState(0);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTextInReview, setShowTextInReview] = useState(true);

  const [playingSide, setPlayingSide] = useState<PlayDirection | null>(null);
  const [progress, setProgress] = useState(0);
  const [rate, setRate] = useState<PlaybackRate>(1);

  const reqTokenRef = useRef(0);

  const trimmed = draft.trim();
  const charPct = Math.min(100, (draft.length / MAX_TEXT_LENGTH) * 100);

  const stopPlayback = () => {
    audioPlayer.stop();
    setPlayingSide(null);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      reqTokenRef.current += 1;
      audioPlayer.stop();
    };
  }, []);

  const handleGenerate = async (e?: FormEvent) => {
    e?.preventDefault();
    if (isLoading) return;

    if (!trimmed) {
      setError('Digite uma palavra ou frase curta primeiro.');
      return;
    }

    stopPlayback();
    setError(null);

    // Reaproveita o áudio já gerado se o texto não mudou
    if (clip && trimmed === generatedText) {
      setStep('review');
      return;
    }

    const token = ++reqTokenRef.current;
    setIsLoading(true);

    try {
      const url = `/api/tts?text=${encodeURIComponent(trimmed)}`;
      const loaded = await loadAudioClip(
        url,
        'Não foi possível gerar a voz agora. Verifique sua conexão e tente novamente.'
      );
      if (token !== reqTokenRef.current) return;
      setClip(loaded);
      setGeneratedText(trimmed);
      setShowTextInReview(true);
      setStep('review');
    } catch (err) {
      if (token !== reqTokenRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o áudio agora.'
      );
    } finally {
      if (token === reqTokenRef.current) {
        setIsLoading(false);
      }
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

  const handleEdit = () => {
    stopPlayback();
    setError(null);
    setStep('write');
  };

  const handleNewRound = () => {
    stopPlayback();
    reqTokenRef.current += 1;
    setDraft('');
    setGeneratedText('');
    setClip(null);
    setError(null);
    setRate(1);
    setShowTextInReview(true);
    setRoundKey((k) => k + 1);
    setStep('write');
  };

  if (step === 'round' && clip) {
    return (
      <RoundFlow
        key={roundKey}
        challenge={clip}
        modeBadge="Digitar"
        secretLabel={generatedText}
        newRoundLabel="Digitar nova frase"
        onBackHome={onBackHome}
        onNewRound={handleNewRound}
      />
    );
  }

  return (
    <AppShell>
      <TopBar
        label={step === 'review' ? 'Digitar · Conferir' : 'Digitar · Frase'}
        dotTone="normal"
        onBack={() => {
          reqTokenRef.current += 1;
          stopPlayback();
          onBackHome();
        }}
      />

      <section className="stage">
        {step === 'write' ? (
          <form
            onSubmit={(e) => void handleGenerate(e)}
            style={{
              flex: '1 1 auto',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ textAlign: 'center', padding: '2px 6px' }}>
              <div
                className="eyebrow"
                style={{ color: '#ff7a61', marginBottom: 4 }}
              >
                Pessoa 1
              </div>
              <h1 className="stage-title">Digite a frase secreta</h1>
              <p className="stage-subtitle" style={{ marginTop: 4 }}>
                Esconda a tela — o app transforma o texto em áudio invertido.
              </p>
            </div>

            <div className="panel panel-highlight-coral" style={{ gap: 12 }}>
              <div
                className="row-inline"
                style={{ justifyContent: 'space-between' }}
              >
                <span className="eyebrow">Sua frase</span>
                <span
                  className="mono-timer"
                  style={{
                    color:
                      draft.length >= MAX_TEXT_LENGTH
                        ? 'var(--amber)'
                        : 'var(--text-muted)',
                  }}
                >
                  {draft.length} / {MAX_TEXT_LENGTH}
                </span>
              </div>

              <div className="text-deck-wrap">
                <input
                  type="text"
                  className="text-deck-input"
                  value={draft}
                  maxLength={MAX_TEXT_LENGTH}
                  placeholder="Ex.: Olá, tudo bem?"
                  autoComplete="off"
                  autoCorrect="off"
                  enterKeyHint="go"
                  disabled={isLoading}
                  onChange={(e) => {
                    setDraft(e.target.value.slice(0, MAX_TEXT_LENGTH));
                    if (error) setError(null);
                  }}
                />
                {draft.length > 0 && !isLoading ? (
                  <button
                    type="button"
                    className="clear-input-btn"
                    onClick={() => {
                      setDraft('');
                      setError(null);
                    }}
                    aria-label="Limpar texto"
                  >
                    <X size={14} strokeWidth={2.6} />
                  </button>
                ) : null}
              </div>

              <div className="char-meter">
                <div
                  className={`char-meter-fill ${
                    draft.length >= MAX_TEXT_LENGTH ? 'is-full' : ''
                  }`}
                  style={{ width: `${charPct}%` }}
                />
              </div>

              <p className="stage-subtitle" style={{ fontSize: 12 }}>
                Dica: palavras curtas ou nomes conhecidos ficam ainda mais
                engraçados ao contrário.
              </p>
            </div>

            {error ? (
              <div className="error-pill">
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{error}</span>
              </div>
            ) : null}

            <div style={{ marginTop: 'auto' }}>
              <TactileButton
                type="submit"
                variant="normal"
                size="lg"
                fullWidth
                disabled={!trimmed || isLoading}
              >
                {isLoading ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Gerando voz…
                  </>
                ) : (
                  <>
                    <Send size={18} strokeWidth={2.4} />
                    Gerar áudio
                  </>
                )}
              </TactileButton>
            </div>
          </form>
        ) : clip ? (
          <>
            <div
              className="row-inline"
              style={{
                justifyContent: 'space-between',
                alignItems: 'flex-start',
              }}
            >
              <div>
                <div
                  className="eyebrow"
                  style={{ color: 'var(--cyan)', marginBottom: 4 }}
                >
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
              <div className="secret-word-box">
                <span
                  className={`secret-word-text ${
                    showTextInReview ? '' : 'is-hidden'
                  }`}
                >
                  {showTextInReview ? generatedText : '••••••••••'}
                </span>
                <button
                  type="button"
                  className="badge-chip coral"
                  style={{ flexShrink: 0 }}
                  onClick={() => setShowTextInReview((prev) => !prev)}
                >
                  {showTextInReview ? <EyeOff size={12} /> : <Eye size={12} />}
                  {showTextInReview ? 'Ocultar' : 'Ver'}
                </button>
              </div>

              <DeckScreen
                statusLabel={
                  playingSide === 'normal'
                    ? 'Ouvindo · Normal'
                    : playingSide === 'reverse'
                    ? 'Ouvindo · Reverso'
                    : 'Voz gerada'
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
                waveHeight={72}
              />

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
                onClick={handleEdit}
              >
                <Pencil size={16} strokeWidth={2.3} />
                Editar frase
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

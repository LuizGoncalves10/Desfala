import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Rewind,
  Shuffle,
  Square,
  Volume2,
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
  type AudioClip,
  type PlayDirection,
  type PlaybackRate,
} from '../../types';
import { ThemeSelect } from './ThemeSelect';
import { type ThemeDefinition, type ThemeItem } from './themes';

type ThemeStep = 'select' | 'preview' | 'round';

export function ThemesMode({ onBackHome }: { onBackHome: () => void }) {
  const [step, setStep] = useState<ThemeStep>('select');
  const [theme, setTheme] = useState<ThemeDefinition | null>(null);
  const [item, setItem] = useState<ThemeItem | null>(null);
  const [clip, setClip] = useState<AudioClip | null>(null);
  const [roundKey, setRoundKey] = useState(0);

  const [usedByTheme, setUsedByTheme] = useState<Record<string, string[]>>({});
  const [remainingCount, setRemainingCount] = useState(0);
  const [restartedPool, setRestartedPool] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);

  const [playingSide, setPlayingSide] = useState<PlayDirection | null>(null);
  const [progress, setProgress] = useState(0);
  const [rate, setRate] = useState<PlaybackRate>(1);

  const loadTokenRef = useRef(0);

  const stopPlayback = () => {
    audioPlayer.stop();
    setPlayingSide(null);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      loadTokenRef.current += 1;
      audioPlayer.stop();
    };
  }, []);

  const pickNextItem = useCallback(
    (targetTheme: ThemeDefinition, currentUsedMap: Record<string, string[]>) => {
      const used = currentUsedMap[targetTheme.id] ?? [];
      let pool = targetTheme.items.filter((it) => !used.includes(it.id));
      let restarted = false;

      if (pool.length === 0) {
        pool = targetTheme.items;
        restarted = true;
      }

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const nextUsed = restarted ? [chosen.id] : [...used, chosen.id];

      return {
        chosen,
        nextUsed,
        remainingAfter: targetTheme.items.length - nextUsed.length,
        restarted,
      };
    },
    []
  );

  const loadRoundForTheme = useCallback(
    async (targetTheme: ThemeDefinition, baseUsedMap: Record<string, string[]>) => {
      stopPlayback();
      const token = ++loadTokenRef.current;

      const { chosen, nextUsed, remainingAfter, restarted } = pickNextItem(
        targetTheme,
        baseUsedMap
      );

      setTheme(targetTheme);
      setItem(chosen);
      setClip(null);
      setRevealed(false);
      setError(null);
      setRestartedPool(restarted);
      setRemainingCount(remainingAfter);
      setUsedByTheme((prev) => ({ ...prev, [targetTheme.id]: nextUsed }));
      setIsLoading(true);
      setStep('preview');

      try {
        const loaded = await loadAudioClip(
          chosen.audio,
          `Áudio ainda não gerado (${targetTheme.id}/${chosen.id}.mp3). Rode: python scripts/gerar-audios.py --theme ${targetTheme.id}`
        );
        if (token !== loadTokenRef.current) return;
        setClip(loaded);
      } catch (err) {
        if (token !== loadTokenRef.current) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Erro ao carregar o áudio desse tema.'
        );
      } finally {
        if (token === loadTokenRef.current) {
          setIsLoading(false);
        }
      }
    },
    [pickNextItem]
  );

  const handleSelectTheme = (chosenTheme: ThemeDefinition) => {
    void loadRoundForTheme(chosenTheme, usedByTheme);
  };

  const handleDrawAnother = () => {
    if (!theme || isLoading) return;
    void loadRoundForTheme(theme, usedByTheme);
  };

  const handlePreview = (side: PlayDirection) => {
    if (!clip) return;
    if (side === 'normal' && !revealed) return;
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

  const handleNewRound = () => {
    if (!theme) {
      setStep('select');
      return;
    }
    setRate(1);
    setRoundKey((k) => k + 1);
    void loadRoundForTheme(theme, usedByTheme);
  };

  if (step === 'select' || !theme) {
    return (
      <ThemeSelect
        onBack={() => {
          loadTokenRef.current += 1;
          stopPlayback();
          onBackHome();
        }}
        onSelect={handleSelectTheme}
      />
    );
  }

  if (step === 'round' && clip && item) {
    return (
      <RoundFlow
        key={roundKey}
        challenge={clip}
        modeBadge={theme.name}
        secretLabel={item.label}
        newRoundLabel="Próxima rodada"
        onBackHome={onBackHome}
        onNewRound={handleNewRound}
      />
    );
  }

  return (
    <AppShell>
      <TopBar
        label={`${theme.name} · Sorteio`}
        dotTone="reveal"
        onBack={() => {
          loadTokenRef.current += 1;
          stopPlayback();
          setStep('select');
        }}
        rightSlot={
          <span className="badge-chip amber" title="Restam sem repetir">
            {remainingCount + 1}/{theme.items.length}
          </span>
        }
      />

      <section className="stage">
        <div
          className="row-inline"
          style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
        >
          <div>
            <div
              className="eyebrow"
              style={{ color: 'var(--amber)', marginBottom: 4 }}
            >
              {theme.fullName}
            </div>
            <h1 className="stage-title">Desafio sorteado</h1>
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
            <span className={`secret-word-text ${revealed ? '' : 'is-hidden'}`}>
              {revealed && item ? item.label : '••••••••••••'}
            </span>
            <button
              type="button"
              className="badge-chip amber"
              style={{ flexShrink: 0 }}
              onClick={() => {
                if (revealed && playingSide === 'normal') stopPlayback();
                setRevealed((prev) => !prev);
              }}
            >
              {revealed ? <EyeOff size={12} /> : <Eye size={12} />}
              {revealed ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>

          {restartedPool ? (
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <span className="badge-chip cyan">
                Lista completa — sorteio reiniciado
              </span>
            </div>
          ) : null}

          {error ? (
            <div className="error-pill">
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          ) : null}

          <DeckScreen
            statusLabel={
              isLoading
                ? 'Carregando…'
                : playingSide === 'normal'
                ? 'Ouvindo · Normal'
                : playingSide === 'reverse'
                ? 'Ouvindo · Reverso'
                : clip
                ? 'Pronto para desafiar'
                : 'Indisponível'
            }
            ledState={
              isLoading
                ? 'reveal'
                : playingSide === 'reverse'
                ? 'reverse'
                : playingSide === 'normal'
                ? 'normal'
                : 'idle'
            }
            rightLabel={clip ? formatDuration(clip.duration) : 'MP3'}
            waveMode={playingSide ? 'playing' : clip ? 'ready' : 'idle'}
            tone={playingSide === 'reverse' ? 'reverse' : revealed ? 'normal' : 'reverse'}
            peaks={clip?.peaks}
            mirrored={playingSide === 'reverse' || !revealed}
            progress={playingSide ? progress : 0}
            waveHeight={72}
          />

          <div className="row-2">
            <TactileButton
              variant="normal"
              size="lg"
              disabled={!clip || !revealed || isLoading}
              active={playingSide === 'normal'}
              onClick={() => handlePreview('normal')}
              title={
                revealed
                  ? 'Ouvir normal'
                  : 'Toque em Mostrar para liberar o normal'
              }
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
              disabled={!clip || isLoading}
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
            disabled={isLoading}
            onClick={handleDrawAnother}
          >
            <Shuffle size={16} strokeWidth={2.4} />
            Sortear outro
          </TactileButton>
        </div>
      </section>

      <div className="dock">
        <TactileButton
          variant="reverse"
          size="lg"
          fullWidth
          disabled={!clip || isLoading}
          onClick={() => {
            stopPlayback();
            setStep('round');
          }}
        >
          {isLoading ? (
            <>
              <span className="spinner" aria-hidden="true" />
              Carregando…
            </>
          ) : (
            <>
              Começar desafio
              <ArrowRight size={20} strokeWidth={2.5} />
            </>
          )}
        </TactileButton>
      </div>
    </AppShell>
  );
}

import { useState } from 'react';
import {
  HelpCircle,
  Keyboard,
  Layers,
  Mic,
  Play,
  Rewind,
  X,
} from 'lucide-react';
import { AppShell, TactileButton } from './components/ui';
import { TextMode } from './modes/text/TextMode';
import { ThemesMode } from './modes/themes/ThemesMode';
import { VoiceMode } from './modes/voice/VoiceMode';
import {
  MAX_AUDIO_SECONDS,
  MAX_TEXT_LENGTH,
  type GameMode,
} from './types';

function DesfalaMark() {
  return (
    <svg width="38" height="38" viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <rect x="4" y="15" width="4" height="10" rx="2" fill="#FF4D2E" />
      <rect x="11" y="9" width="4" height="22" rx="2" fill="#FF4D2E" />
      <path
        d="M27.5 11.5L19 20L27.5 28.5"
        stroke="#00E5B0"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M35 11.5L26.5 20L35 28.5"
        stroke="#00E5B0"
        strokeWidth="3.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.65"
      />
    </svg>
  );
}

export default function App() {
  const [mode, setMode] = useState<GameMode>('home');
  const [showHelp, setShowHelp] = useState(false);

  if (mode === 'voice') {
    return <VoiceMode onBackHome={() => setMode('home')} />;
  }
  if (mode === 'text') {
    return <TextMode onBackHome={() => setMode('home')} />;
  }
  if (mode === 'themes') {
    return <ThemesMode onBackHome={() => setMode('home')} />;
  }

  return (
    <AppShell>
      <header className="top-bar">
        <span className="top-pill">
          <span className="top-dot" />
          v1 · local
        </span>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setShowHelp(true)}
          aria-label="Como jogar"
        >
          <HelpCircle size={19} strokeWidth={2.3} />
        </button>
      </header>

      <section className="stage">
        <div className="home-hero">
          <div className="logo-badge">
            <DesfalaMark />
          </div>
          <h1 className="hero-wordmark">
            Des<span className="accent">fala</span>
          </h1>
          <p className="hero-tagline">
            Fale. Inverta. Ria da tentativa de quem ouvir ao contrário.
          </p>
        </div>

        <div className="mode-stack">
          <button
            type="button"
            className="mode-hero-card"
            onClick={() => setMode('voice')}
          >
            <span className="mode-hero-icon">
              <Mic size={26} strokeWidth={2.4} />
            </span>
            <span className="mode-hero-body">
              <span className="mode-hero-title">Gravar Voz</span>
              <span className="mode-hero-desc">
                Modo clássico · até {MAX_AUDIO_SECONDS}s
              </span>
            </span>
            <span className="play-chip">
              <Play size={11} fill="currentColor" strokeWidth={0} />
              JOGAR
            </span>
          </button>

          <div className="mode-grid-2">
            <button
              type="button"
              className="mode-mini-card"
              onClick={() => setMode('text')}
            >
              <div className="mode-mini-top">
                <span className="mode-mini-icon">
                  <Keyboard size={17} strokeWidth={2.2} />
                </span>
                <span className="soon-badge">Em breve</span>
              </div>
              <div>
                <div className="mode-mini-title">Digitar</div>
                <div className="mode-mini-desc">Até {MAX_TEXT_LENGTH} letras</div>
              </div>
            </button>

            <button
              type="button"
              className="mode-mini-card"
              onClick={() => setMode('themes')}
            >
              <div className="mode-mini-top">
                <span className="mode-mini-icon">
                  <Layers size={17} strokeWidth={2.2} />
                </span>
                <span className="soon-badge">Em breve</span>
              </div>
              <div>
                <div className="mode-mini-title">Temas</div>
                <div className="mode-mini-desc">Listas prontas</div>
              </div>
            </button>
          </div>
        </div>
      </section>

      <footer className="dock">
        <div className="spec-strip">
          <span>Máx {MAX_AUDIO_SECONDS}s</span>
          <span className="spec-sep" />
          <span>100% no celular</span>
          <span className="spec-sep" />
          <span>Sem cadastro</span>
        </div>
      </footer>

      {showHelp ? (
        <div
          className="modal-backdrop"
          onClick={() => setShowHelp(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Como jogar"
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div
              className="row-inline"
              style={{ justifyContent: 'space-between' }}
            >
              <div className="row-inline">
                <Rewind size={18} color="var(--cyan)" />
                <strong
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 18,
                  }}
                >
                  Como jogar
                </strong>
              </div>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 34, height: 34 }}
                onClick={() => setShowHelp(false)}
                aria-label="Fechar"
              >
                <X size={16} />
              </button>
            </div>

            <div className="step-item">
              <span
                className="step-num"
                style={{ background: 'rgba(255,77,46,0.18)', color: '#ff7a61' }}
              >
                1
              </span>
              <span className="stage-subtitle">
                <strong>Grave e confira:</strong> a primeira pessoa se afasta,
                grava até {MAX_AUDIO_SECONDS}s e passa o celular.
              </span>
            </div>

            <div className="step-item">
              <span
                className="step-num"
                style={{ background: 'rgba(0,229,176,0.16)', color: 'var(--cyan)' }}
              >
                2
              </span>
              <span className="stage-subtitle">
                <strong>Desfale:</strong> quem recebe ouve só o reverso (pode
                usar 0.75×) e tenta imitar o som.
              </span>
            </div>

            <div className="step-item">
              <span
                className="step-num"
                style={{ background: 'rgba(255,184,0,0.16)', color: 'var(--amber)' }}
              >
                3
              </span>
              <span className="stage-subtitle">
                <strong>Compare:</strong> na revelação, ouça o original normal
                ao lado da imitação revertida.
              </span>
            </div>

            <TactileButton
              variant="reverse"
              size="md"
              fullWidth
              onClick={() => setShowHelp(false)}
            >
              Entendi — bora jogar
            </TactileButton>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}

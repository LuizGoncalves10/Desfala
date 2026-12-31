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
import { THEMES, TOTAL_THEME_ITEMS } from './modes/themes/themes';
import {
  MAX_AUDIO_SECONDS,
  MAX_TEXT_LENGTH,
  type GameMode,
} from './types';

type HelpTab = 'voice' | 'text' | 'themes';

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
  const [helpTab, setHelpTab] = useState<HelpTab>('voice');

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
      <header className="top-bar" style={{ justifyContent: 'flex-end' }}>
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
              className="mode-mini-card is-ready-coral"
              onClick={() => setMode('text')}
            >
              <div className="mode-mini-top">
                <span className="mode-mini-icon coral">
                  <Keyboard size={17} strokeWidth={2.3} />
                </span>
                <span className="badge-chip coral">Texto</span>
              </div>
              <div>
                <div className="mode-mini-title">Digitar</div>
                <div className="mode-mini-desc">Até {MAX_TEXT_LENGTH} letras</div>
              </div>
            </button>

            <button
              type="button"
              className="mode-mini-card is-ready-amber"
              onClick={() => setMode('themes')}
            >
              <div className="mode-mini-top">
                <span className="mode-mini-icon amber">
                  <Layers size={17} strokeWidth={2.3} />
                </span>
                <span className="badge-chip amber">{THEMES.length} listas</span>
              </div>
              <div>
                <div className="mode-mini-title">Temas</div>
                <div className="mode-mini-desc">{TOTAL_THEME_ITEMS} palavras</div>
              </div>
            </button>
          </div>
        </div>
      </section>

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

            <div className="seg-switch" style={{ width: '100%' }}>
              <button
                type="button"
                className={`seg-btn ${helpTab === 'voice' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setHelpTab('voice')}
              >
                Voz
              </button>
              <button
                type="button"
                className={`seg-btn ${helpTab === 'text' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setHelpTab('text')}
              >
                Digitar
              </button>
              <button
                type="button"
                className={`seg-btn ${helpTab === 'themes' ? 'is-active' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setHelpTab('themes')}
              >
                Temas
              </button>
            </div>

            {helpTab === 'voice' ? (
              <>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(255,77,46,0.18)',
                      color: '#ff7a61',
                    }}
                  >
                    1
                  </span>
                  <span className="stage-subtitle">
                    <strong>Grave e confira:</strong> a primeira pessoa se
                    afasta, grava até {MAX_AUDIO_SECONDS}s e já entrega o
                    celular na tela do desafio.
                  </span>
                </div>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(0,229,176,0.16)',
                      color: 'var(--cyan)',
                    }}
                  >
                    2
                  </span>
                  <span className="stage-subtitle">
                    <strong>Desfale:</strong> quem recebe ouve o reverso quantas
                    vezes quiser (1× ou 0.75×) e grava a imitação.
                  </span>
                </div>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(255,184,0,0.16)',
                      color: 'var(--amber)',
                    }}
                  >
                    3
                  </span>
                  <span className="stage-subtitle">
                    <strong>Confira:</strong> nas abas <strong>Original</strong>{' '}
                    e <strong>Imitação</strong>, ouça cada lado em normal e
                    reverso e decida quem levou a rodada.
                  </span>
                </div>
              </>
            ) : helpTab === 'text' ? (
              <>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(255,77,46,0.18)',
                      color: '#ff7a61',
                    }}
                  >
                    1
                  </span>
                  <span className="stage-subtitle">
                    <strong>Digite sem ninguém ver:</strong> escreva uma frase
                    ou palavra de até {MAX_TEXT_LENGTH} caracteres — o app gera
                    a voz automaticamente.
                  </span>
                </div>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(0,229,176,0.16)',
                      color: 'var(--cyan)',
                    }}
                  >
                    2
                  </span>
                  <span className="stage-subtitle">
                    <strong>Passe no desafio:</strong> quem vai jogar ouve só o
                    reverso e grava a imitação exatamente como no modo voz.
                  </span>
                </div>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(255,184,0,0.16)',
                      color: 'var(--amber)',
                    }}
                  >
                    3
                  </span>
                  <span className="stage-subtitle">
                    <strong>Revele a frase:</strong> na tela final, toque em{' '}
                    <strong>Ver frase</strong> e compare{' '}
                    <strong>Original</strong> e <strong>Imitação</strong>.
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(255,184,0,0.16)',
                      color: 'var(--amber)',
                    }}
                  >
                    1
                  </span>
                  <span className="stage-subtitle">
                    <strong>Escolha um tema:</strong> são {THEMES.length} listas
                    com {TOTAL_THEME_ITEMS} nomes prontos (sem repetir até
                    acabar a lista).
                  </span>
                </div>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(0,229,176,0.16)',
                      color: 'var(--cyan)',
                    }}
                  >
                    2
                  </span>
                  <span className="stage-subtitle">
                    <strong>Jogue no escuro:</strong> a palavra fica oculta até
                    alguém tocar em <strong>Mostrar</strong> — ideal até para
                    todo mundo adivinhar junto.
                  </span>
                </div>
                <div className="step-item">
                  <span
                    className="step-num"
                    style={{
                      background: 'rgba(255,77,46,0.18)',
                      color: '#ff7a61',
                    }}
                  >
                    3
                  </span>
                  <span className="stage-subtitle">
                    <strong>Compare e siga:</strong> revele a resposta, ouça os
                    dois lados e toque em <strong>Próxima rodada</strong> para
                    sortear outro nome do mesmo tema.
                  </span>
                </div>
              </>
            )}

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

import {
  useEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from 'react';
import { ArrowLeft, Mic, Square } from 'lucide-react';
import { MAX_AUDIO_SECONDS, WAVEFORM_BARS, type Tone } from '../types';

export function formatTime(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(seconds: number): string {
  if (seconds < 10) return `${seconds.toFixed(1)}s`;
  return `${Math.round(seconds)}s`;
}

export function AppShell({ children }: { children: ReactNode }) {
  return <main className="app-shell">{children}</main>;
}

interface TopBarProps {
  label: string;
  dotTone?: Tone;
  onBack?: () => void;
  rightSlot?: ReactNode;
}

export function TopBar({
  label,
  dotTone = 'reverse',
  onBack,
  rightSlot,
}: TopBarProps) {
  const dotClass =
    dotTone === 'normal'
      ? 'top-dot coral'
      : dotTone === 'reveal'
      ? 'top-dot amber'
      : 'top-dot';

  return (
    <header className="top-bar">
      {onBack ? (
        <button
          type="button"
          className="icon-btn"
          onClick={onBack}
          aria-label="Voltar"
        >
          <ArrowLeft size={20} strokeWidth={2.4} />
        </button>
      ) : (
        <div style={{ width: 40 }} />
      )}

      <div className="top-bar-center">
        <span className="top-pill">
          <span className={dotClass} />
          {label}
        </span>
      </div>

      <div style={{ width: 40, display: 'flex', justifyContent: 'flex-end' }}>
        {rightSlot}
      </div>
    </header>
  );
}

interface TactileButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'normal' | 'reverse' | 'reveal' | 'neutral';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  active?: boolean;
  children: ReactNode;
}

export function TactileButton({
  variant = 'neutral',
  size = 'md',
  fullWidth = false,
  active = false,
  className = '',
  children,
  type = 'button',
  ...rest
}: TactileButtonProps) {
  const classes = [
    'tactile',
    `tactile-${variant}`,
    `tactile-${size}`,
    fullWidth ? 'tactile-full' : '',
    active ? 'tactile-active-ring' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}

interface WaveformCanvasProps {
  mode: 'idle' | 'recording' | 'ready' | 'playing';
  tone: Tone;
  peaks?: number[];
  liveLevels?: number[];
  progress?: number;
  mirrored?: boolean;
  height?: number;
}

function drawRoundedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fill();
}

export function WaveformCanvas({
  mode,
  tone,
  peaks,
  liveLevels,
  progress = 0,
  mirrored = false,
  height = 56,
}: WaveformCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const render = () => {
      const width = wrap.clientWidth;
      if (width <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const accent =
        tone === 'normal'
          ? '#FF4D2E'
          : tone === 'reveal'
          ? '#FFB800'
          : '#00E5B0';
      const dim = 'rgba(255, 255, 255, 0.14)';

      let data: number[];
      if (mode === 'recording' && liveLevels && liveLevels.length > 0) {
        data = liveLevels;
      } else if (peaks && peaks.length > 0) {
        data = mirrored ? [...peaks].reverse() : peaks;
      } else {
        data = Array.from({ length: WAVEFORM_BARS }, (_, i) => {
          const wave = Math.sin(i * 0.42) * 0.5 + 0.5;
          return 0.1 + wave * 0.12;
        });
      }

      const count = data.length;
      const gap = 3;
      const barWidth = Math.max(2, (width - gap * (count - 1)) / count);
      const centerY = height / 2;
      const maxBarH = height - 8;

      for (let i = 0; i < count; i++) {
        const value = Math.max(0.08, Math.min(1, data[i]));
        const barH = Math.max(4, value * maxBarH);
        const x = i * (barWidth + gap);
        const y = centerY - barH / 2;
        const barRatio = i / Math.max(1, count - 1);

        if (mode === 'idle') {
          ctx.fillStyle = dim;
        } else if (mode === 'recording') {
          ctx.fillStyle = i >= count - 3 ? '#FF8B75' : accent;
        } else if (mode === 'playing') {
          ctx.fillStyle = barRatio <= progress ? accent : 'rgba(255,255,255,0.22)';
        } else {
          ctx.fillStyle = accent;
          ctx.globalAlpha = 0.72;
        }

        drawRoundedBar(ctx, x, y, barWidth, barH, barWidth / 2);
        ctx.globalAlpha = 1;
      }

      if (mode === 'playing' && progress > 0 && progress < 1) {
        const playX = Math.max(1, Math.min(width - 1, progress * width));
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(playX - 1, 2, 2, height - 4);
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [mode, tone, peaks, liveLevels, progress, mirrored, height]);

  return (
    <div ref={wrapRef} className="waveform-box" style={{ height }}>
      <canvas ref={canvasRef} className="waveform-canvas" />
    </div>
  );
}

interface DeckScreenProps {
  statusLabel: string;
  ledState: 'idle' | 'rec' | 'normal' | 'reverse' | 'reveal';
  rightLabel?: string;
  waveMode: 'idle' | 'recording' | 'ready' | 'playing';
  tone: Tone;
  peaks?: number[];
  liveLevels?: number[];
  progress?: number;
  mirrored?: boolean;
  waveHeight?: number;
}

export function DeckScreen({
  statusLabel,
  ledState,
  rightLabel,
  waveMode,
  tone,
  peaks,
  liveLevels,
  progress,
  mirrored,
  waveHeight = 56,
}: DeckScreenProps) {
  return (
    <div className="deck-screen">
      <div className="deck-header">
        <span className="deck-status">
          <span className={`led ${ledState === 'idle' ? '' : ledState}`} />
          {statusLabel}
        </span>
        {rightLabel ? <span className="mono-timer">{rightLabel}</span> : null}
      </div>
      <WaveformCanvas
        mode={waveMode}
        tone={tone}
        peaks={peaks}
        liveLevels={liveLevels}
        progress={progress}
        mirrored={mirrored}
        height={waveHeight}
      />
    </div>
  );
}

interface RecordPadProps {
  isRecording: boolean;
  elapsed: number;
  disabled?: boolean;
  size?: number;
  onClick: () => void;
}

export function RecordPad({
  isRecording,
  elapsed,
  disabled = false,
  size = 112,
  onClick,
}: RecordPadProps) {
  const outer = size + 20;
  const stroke = 4;
  const radius = (outer - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, Math.max(0, elapsed / MAX_AUDIO_SECONDS));
  const dashOffset = circumference * (1 - pct);

  return (
    <div className="record-pad-wrap" style={{ width: outer, height: outer }}>
      {isRecording ? <div className="record-pulse" /> : null}
      <svg
        width={outer}
        height={outer}
        viewBox={`0 0 ${outer} ${outer}`}
        className="record-ring-svg"
        aria-hidden="true"
      >
        <circle
          cx={outer / 2}
          cy={outer / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={stroke}
        />
        <circle
          cx={outer / 2}
          cy={outer / 2}
          r={radius}
          fill="none"
          stroke={isRecording ? '#FF4D2E' : 'rgba(255,77,46,0.3)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={isRecording ? dashOffset : circumference}
        />
      </svg>

      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={`record-pad ${isRecording ? 'is-recording' : ''}`}
        style={{ width: size, height: size }}
        aria-label={isRecording ? 'Parar gravação' : 'Começar gravação'}
      >
        {isRecording ? (
          <Square size={Math.round(size * 0.3)} fill="#FFFFFF" strokeWidth={0} />
        ) : (
          <Mic size={Math.round(size * 0.36)} strokeWidth={2.4} />
        )}
      </button>
    </div>
  );
}

import {
  MAX_AUDIO_SECONDS,
  MIN_AUDIO_SECONDS,
  WAVEFORM_BARS,
  type AudioClip,
  type PlaybackRate,
} from './types';

type AudioContextConstructor = typeof AudioContext;

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!sharedCtx) {
    const Ctx: AudioContextConstructor | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: AudioContextConstructor })
        .webkitAudioContext;

    if (!Ctx) {
      throw new Error('Seu navegador não suporta processamento de áudio.');
    }
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

/** Obrigatório no Safari iOS: chamar dentro de um clique/toque do usuário. */
export async function unlockAudio(): Promise<AudioContext> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }
  try {
    const silent = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = silent;
    src.connect(ctx.destination);
    src.start(0);
  } catch {
    // Silencioso: apenas destrava a saída de áudio no iOS
  }
  return ctx;
}

function getSupportedMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

function decodeAudioDataSafe(
  ctx: AudioContext,
  data: ArrayBuffer
): Promise<AudioBuffer> {
  const copy = data.slice(0);
  return new Promise((resolve, reject) => {
    const maybePromise = ctx.decodeAudioData(
      copy,
      (decoded) => resolve(decoded),
      (err) => reject(err ?? new Error('Falha ao decodificar o áudio.'))
    );
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise.then(resolve).catch(reject);
    }
  });
}

function normalizeBuffer(ctx: AudioContext, source: AudioBuffer): AudioBuffer {
  let maxPeak = 0;
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const data = source.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const abs = Math.abs(data[i]);
      if (abs > maxPeak) maxPeak = abs;
    }
  }

  // Eleva suavemente áudios gravados mais longe sem distorcer
  if (maxPeak < 0.04 || maxPeak >= 0.88) {
    return source;
  }

  const gain = Math.min(2.6, 0.88 / maxPeak);
  const out = ctx.createBuffer(
    source.numberOfChannels,
    source.length,
    source.sampleRate
  );
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const src = source.getChannelData(ch);
    const dst = out.getChannelData(ch);
    for (let i = 0; i < src.length; i++) {
      dst[i] = Math.max(-1, Math.min(1, src[i] * gain));
    }
  }
  return out;
}

function reverseAudioBuffer(ctx: AudioContext, source: AudioBuffer): AudioBuffer {
  const reversed = ctx.createBuffer(
    source.numberOfChannels,
    source.length,
    source.sampleRate
  );
  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const src = source.getChannelData(ch);
    const dst = reversed.getChannelData(ch);
    const last = src.length - 1;
    for (let i = 0; i < src.length; i++) {
      dst[i] = src[last - i];
    }
  }
  return reversed;
}

function extractPeaks(buffer: AudioBuffer, bars = WAVEFORM_BARS): number[] {
  const channels = buffer.numberOfChannels;
  const totalSamples = buffer.length;
  const bucketSize = Math.max(1, Math.floor(totalSamples / bars));
  const raw: number[] = [];
  let maxVal = 0;

  for (let b = 0; b < bars; b++) {
    const start = b * bucketSize;
    const end =
      b === bars - 1 ? totalSamples : Math.min(totalSamples, start + bucketSize);
    let peak = 0;
    for (let ch = 0; ch < channels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = start; i < end; i++) {
        const abs = Math.abs(data[i]);
        if (abs > peak) peak = abs;
      }
    }
    raw.push(peak);
    if (peak > maxVal) maxVal = peak;
  }

  const normalizer = maxVal > 0.001 ? maxVal : 1;
  return raw.map((v) => Math.max(0.1, Math.min(1, v / normalizer)));
}

export async function createClipFromBlob(
  blob: Blob,
  minDuration = MIN_AUDIO_SECONDS
): Promise<AudioClip> {
  if (blob.size === 0) {
    throw new Error('O áudio saiu vazio. Tente novamente.');
  }

  const ctx = await unlockAudio();
  const rawBytes = await blob.arrayBuffer();
  const decoded = await decodeAudioDataSafe(ctx, rawBytes);

  if (decoded.duration < minDuration) {
    throw new Error('Áudio muito curto. Fale por pelo menos 1 segundo.');
  }

  const buffer = normalizeBuffer(ctx, decoded);
  const reverseBuffer = reverseAudioBuffer(ctx, buffer);
  const peaks = extractPeaks(buffer, WAVEFORM_BARS);

  return {
    buffer,
    reverseBuffer,
    duration: buffer.duration,
    peaks,
  };
}

/** Carrega MP3 de URL (/api/tts ou /audio/...) e devolve o clipe já invertido. */
export async function loadAudioClip(
  url: string,
  missingMessage = 'Áudio não encontrado.'
): Promise<AudioClip> {
  const response = await fetch(url);
  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();

  if (!response.ok) {
    if (contentType.includes('application/json')) {
      try {
        const payload = (await response.json()) as { error?: string };
        if (payload.error) throw new Error(payload.error);
      } catch (err) {
        if (err instanceof Error && err.message) throw err;
      }
    }
    throw new Error(missingMessage);
  }

  // Evita tentar decodificar index.html retornado pelo fallback SPA do Vite
  if (contentType.includes('text/html')) {
    throw new Error(missingMessage);
  }

  const blob = await response.blob();
  return createClipFromBlob(blob, 0.12);
}

export interface RecordingCallbacks {
  onLevel: (levels: number[]) => void;
  onTime: (elapsedSeconds: number) => void;
  onAutoStop: () => void;
}

export interface RecordingController {
  stop: () => Promise<Blob>;
  cancel: () => void;
}

export async function startMicRecording(
  callbacks: RecordingCallbacks
): Promise<RecordingController> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error(
      'Microfone indisponível aqui. No celular, abra o app via HTTPS (Vercel).'
    );
  }
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Seu navegador não suporta gravação de áudio.');
  }

  const ctx = await unlockAudio();
  let stream: MediaStream;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch {
    throw new Error(
      'Permissão do microfone negada. Libere o microfone e tente de novo.'
    );
  }

  const mimeType = getSupportedMimeType();
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  // Analyser só para o medidor visual (não conecta nos alto-falantes!)
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);

  const sampleData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  const levelHistory: number[] = Array(WAVEFORM_BARS).fill(0.08);

  let rafId = 0;
  let lastLevelTick = 0;
  let lastTimeTick = 0;
  let autoStopped = false;
  let cleaned = false;
  let stopPromise: Promise<Blob> | null = null;
  const startedAt = performance.now();

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    window.cancelAnimationFrame(rafId);
    try {
      source.disconnect();
      analyser.disconnect();
    } catch {
      // ignora se já desconectado
    }
    stream.getTracks().forEach((track) => track.stop());
  };

  const loop = (now: number) => {
    if (cleaned) return;
    const elapsed = (now - startedAt) / 1000;

    if (now - lastTimeTick >= 70) {
      lastTimeTick = now;
      callbacks.onTime(Math.min(MAX_AUDIO_SECONDS, elapsed));
    }

    if (now - lastLevelTick >= 55) {
      lastLevelTick = now;
      analyser.getByteTimeDomainData(sampleData);
      let sum = 0;
      for (let i = 0; i < sampleData.length; i++) {
        const centered = (sampleData[i] - 128) / 128;
        sum += centered * centered;
      }
      const rms = Math.sqrt(sum / sampleData.length);
      const bar = Math.max(0.08, Math.min(1, rms * 4.2));
      levelHistory.shift();
      levelHistory.push(bar);
      callbacks.onLevel([...levelHistory]);
    }

    if (elapsed >= MAX_AUDIO_SECONDS && !autoStopped) {
      autoStopped = true;
      callbacks.onTime(MAX_AUDIO_SECONDS);
      callbacks.onAutoStop();
      return;
    }

    rafId = window.requestAnimationFrame(loop);
  };

  // Sem timeslice: evita arquivos quebrados ao juntar MP4 no Safari iOS
  recorder.start();
  rafId = window.requestAnimationFrame(loop);

  return {
    stop: () => {
      if (stopPromise) return stopPromise;
      stopPromise = new Promise<Blob>((resolve, reject) => {
        if (recorder.state === 'inactive') {
          cleanup();
          resolve(
            new Blob(chunks, {
              type: recorder.mimeType || mimeType || 'audio/webm',
            })
          );
          return;
        }
        recorder.onstop = () => {
          cleanup();
          resolve(
            new Blob(chunks, {
              type: recorder.mimeType || mimeType || 'audio/webm',
            })
          );
        };
        recorder.onerror = () => {
          cleanup();
          reject(new Error('Erro ao finalizar a gravação.'));
        };
        recorder.stop();
      });
      return stopPromise;
    },
    cancel: () => {
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignora
        }
      }
      cleanup();
    },
  };
}

export interface PlayCallbacks {
  onProgress?: (progress: number) => void;
  onEnd?: () => void;
}

class AudioPlayer {
  private source: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private playToken = 0;

  async play(
    buffer: AudioBuffer,
    rate: PlaybackRate,
    callbacks: PlayCallbacks = {}
  ): Promise<void> {
    this.stop();
    const token = this.playToken;

    const ctx = await unlockAudio();
    if (token !== this.playToken) return;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    source.connect(ctx.destination);

    const startedAt = ctx.currentTime;
    const effectiveDuration = Math.max(0.05, buffer.duration / rate);
    this.source = source;

    const tick = () => {
      if (token !== this.playToken) return;
      const ratio = Math.min(
        1,
        (ctx.currentTime - startedAt) / effectiveDuration
      );
      callbacks.onProgress?.(ratio);
      if (ratio < 1) {
        this.rafId = window.requestAnimationFrame(tick);
      }
    };

    source.onended = () => {
      if (token !== this.playToken) return;
      this.clearFrame();
      this.source = null;
      callbacks.onProgress?.(0);
      callbacks.onEnd?.();
    };

    source.start(0);
    this.rafId = window.requestAnimationFrame(tick);
  }

  stop(): void {
    this.playToken += 1;
    this.clearFrame();
    if (this.source) {
      const active = this.source;
      this.source = null;
      active.onended = null;
      try {
        active.stop();
        active.disconnect();
      } catch {
        // ignora se já parou
      }
    }
  }

  private clearFrame(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}

export const audioPlayer = new AudioPlayer();

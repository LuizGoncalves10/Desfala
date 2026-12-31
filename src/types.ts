export const MAX_AUDIO_SECONDS = 20;
export const MIN_AUDIO_SECONDS = 0.5;
export const MAX_TEXT_LENGTH = 30;
export const WAVEFORM_BARS = 44;

export type GameMode = 'home' | 'voice' | 'text' | 'themes';

export type Tone = 'normal' | 'reverse' | 'reveal';

export type PlayDirection = 'normal' | 'reverse';

export type PlaybackRate = 1 | 0.75;

export interface AudioClip {
  buffer: AudioBuffer;
  reverseBuffer: AudioBuffer;
  duration: number;
  peaks: number[];
}

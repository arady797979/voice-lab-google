/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DocumentFormat = 'txt' | 'pdf' | 'docx' | 'md';

export interface DocumentMeta {
  name: string;
  size: number;
  format: DocumentFormat;
  wordCount: number;
}

export interface VoiceOption {
  name: string;
  lang: string;
  default: boolean;
  localService: boolean;
  voiceURI: string;
}

export interface ReaderSettings {
  voiceURI: string;
  rate: number;   // speed: 0.5 to 2.0
  pitch: number;  // pitch: 0.5 to 2.0
  volume: number; // volume: 0 to 1
}

export interface ReaderState {
  isPlaying: boolean;
  isPaused: boolean;
  currentParagraphIndex: number;
  currentWordIndex: number;
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  Volume2, 
  Gauge, 
  Music, 
  ChevronRight, 
  ChevronLeft,
  VolumeX,
  Languages,
  Download,
  Loader2,
  FileAudio
} from 'lucide-react';
import { ReaderSettings, ReaderState, VoiceOption } from '../types';

interface TtsControlsProps {
  settings: ReaderSettings;
  onSettingsChange: (settings: ReaderSettings) => void;
  state: ReaderState;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onNext: () => void;
  onPrev: () => void;
  hasContent: boolean;
  totalParagraphs?: number;
  onExportAudio: (voiceName: string) => void;
  isExporting: boolean;
  exportError: string | null;
}

export default function TtsControls({
  settings,
  onSettingsChange,
  state,
  onPlay,
  onPause,
  onStop,
  onNext,
  onPrev,
  hasContent,
  totalParagraphs = 0,
  onExportAudio,
  isExporting,
  exportError
}: TtsControlsProps) {
  const [voices, setVoices] = useState<VoiceOption[]>([]);
  const [langFilter, setLangFilter] = useState<string>('all');
  const [exportVoice, setExportVoice] = useState<string>('Kore');

  // Load voices and bind onvoiceschanged event (crucial for Chrome/Safari)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices().map(v => ({
        name: v.name,
        lang: v.lang,
        default: v.default,
        localService: v.localService,
        voiceURI: v.voiceURI
      }));
      setVoices(list);

      // Select default voice if none set
      if (list.length > 0 && !settings.voiceURI) {
        const def = list.find(v => v.default) || list[0];
        onSettingsChange({
          ...settings,
          voiceURI: def.voiceURI
        });
      }
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [settings, onSettingsChange]);

  // Unique languages for filtering
  const languages: string[] = Array.from(new Set(voices.map(v => v.lang.split('-')[0]))).sort() as string[];

  // Filtered voice list
  const filteredVoices = voices.filter(v => {
    if (langFilter === 'all') return true;
    return v.lang.startsWith(langFilter);
  });

  const updateSetting = <K extends keyof ReaderSettings>(key: K, value: ReaderSettings[K]) => {
    onSettingsChange({
      ...settings,
      [key]: value
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col gap-6">
      {/* Voice Core Controls */}
      <div className="flex flex-col gap-2">
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Languages className="w-3.5 h-3.5 text-indigo-400" />
          Reader Voice
        </label>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {/* Quick Language Filter */}
          <div className="sm:col-span-1">
            <select
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-slate-300 focus:outline-none focus:border-indigo-500"
            >
              <option value="all" className="bg-slate-900">All Languages</option>
              {languages.map(lang => (
                <option key={lang} value={lang} className="bg-slate-900">
                  {lang.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          {/* Voices Selection list */}
          <div className="sm:col-span-2">
            <select
              value={settings.voiceURI}
              onChange={(e) => updateSetting('voiceURI', e.target.value)}
              disabled={voices.length === 0}
              className="w-full text-sm bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-slate-300 focus:outline-none focus:border-indigo-500 disabled:opacity-60"
            >
              {voices.length === 0 ? (
                <option className="bg-slate-900">No system voices found...</option>
              ) : (
                filteredVoices.map(voice => (
                  <option key={voice.voiceURI} value={voice.voiceURI} className="bg-slate-900">
                    {voice.name} ({voice.lang})
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      </div>

      {/* Speed, Pitch, & Volume Options Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 border-t border-slate-800 pt-5">
        {/* Speed Option */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-indigo-400" />
              Speed
            </label>
            <span className="text-xs font-mono font-medium text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-md">
              {settings.rate}x
            </span>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.5"
            step="0.1"
            value={settings.rate}
            onChange={(e) => updateSetting('rate', parseFloat(e.target.value))}
            className="w-full h-1 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>0.5x</span>
            <span>Normal</span>
            <span>2.5x</span>
          </div>
        </div>

        {/* Pitch Option */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-indigo-400" />
              Pitch
            </label>
            <span className="text-xs font-mono font-medium text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-md">
              {settings.pitch}
            </span>
          </div>
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.1"
            value={settings.pitch}
            onChange={(e) => updateSetting('pitch', parseFloat(e.target.value))}
            className="w-full h-1 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-indigo-500"
          />
          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>Deep</span>
            <span>Standard</span>
            <span>High</span>
          </div>
        </div>

        {/* Volume Option */}
        <div className="flex flex-col gap-2">
          <div className="flex justify-between items-center">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-indigo-400" />
              Volume
            </label>
            <span className="text-xs font-mono font-medium text-indigo-400 bg-indigo-500/10 px-1.5 py-0.5 rounded-md">
              {Math.round(settings.volume * 100)}%
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => updateSetting('volume', settings.volume > 0 ? 0 : 0.8)}
              className="text-slate-400 hover:text-indigo-400 transition-colors"
            >
              {settings.volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.volume}
              onChange={(e) => updateSetting('volume', parseFloat(e.target.value))}
              className="grow w-full h-1 bg-slate-950 rounded-lg appearance-none cursor-pointer accent-indigo-500"
            />
          </div>
          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>Mute</span>
            <span>50%</span>
            <span>Max</span>
          </div>
        </div>
      </div>

      {/* Main Playback Deck Controls */}
      <div className="flex items-center justify-between border-t border-slate-800 pt-5 mt-2">
        <div className="flex items-center gap-2">
          <button
            onClick={onPrev}
            disabled={!hasContent || state.currentParagraphIndex <= 0}
            className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:bg-slate-800 hover:border-slate-700 text-slate-300 disabled:opacity-45 transition-all"
            title="Previous Paragraph"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          
          <span className="text-xs font-mono font-medium text-slate-400 py-1 px-2.5">
            {hasContent ? `${state.currentParagraphIndex + 1} / ${totalParagraphs}` : '0 / 0'}
          </span>

          <button
            onClick={onNext}
            disabled={!hasContent || state.currentParagraphIndex + 1 >= totalParagraphs}
            className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:bg-slate-800 hover:border-slate-700 text-slate-300 disabled:opacity-45 transition-all"
            title="Next Paragraph"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* Reset / Stop button */}
          <button
            onClick={onStop}
            disabled={!hasContent}
            className="flex items-center gap-1.5 py-2 px-3.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs font-semibold transition-all disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          {/* Core Master Action Button */}
          {state.isPlaying && !state.isPaused ? (
            <button
              onClick={onPause}
              disabled={!hasContent}
              className="flex items-center gap-2 bg-white text-slate-950 font-bold text-xs py-2 px-4 rounded-xl shadow-lg hover:bg-slate-200 transition-all cursor-pointer disabled:opacity-50"
            >
              <Pause className="w-3.5 h-3.5 fill-current" />
              Pause
            </button>
          ) : (
            <button
              onClick={onPlay}
              disabled={!hasContent}
              className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs py-2 px-4 rounded-xl shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {state.isPaused ? 'Resume' : 'Start'}
            </button>
          )}
        </div>
      </div>

      {/* Export sound section */}
      <div className="border-t border-slate-800 pt-5 mt-2 flex flex-col gap-4">
        <div>
          <h4 className="text-xs font-bold text-white flex items-center gap-1.5 uppercase tracking-wider">
            <FileAudio className="w-4 h-4 text-emerald-400" />
            Export High-Fidelity Sound
          </h4>
          <p className="text-[11px] text-slate-400 leading-normal font-medium mt-0.5">
            Download the current reading text as a premium high-quality, standalone audio file (.wav format).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          {/* Export Voice select option */}
          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Vocal Preset style (Google Gemini Audio)
            </label>
            <select
              value={exportVoice}
              onChange={(e) => setExportVoice(e.target.value)}
              className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg py-2.5 px-3 text-slate-300 focus:outline-none focus:border-indigo-500 cursor-pointer h-10 transition-colors"
            >
              <option value="Kore" className="bg-slate-900">Cheerful Female (Kore)</option>
              <option value="Zephyr" className="bg-slate-900">Warm Female (Zephyr)</option>
              <option value="Puck" className="bg-slate-900">Energetic Male (Puck)</option>
              <option value="Charon" className="bg-slate-900">Deep Male (Charon)</option>
              <option value="Fenrir" className="bg-slate-900">Rugged Male (Fenrir)</option>
            </select>
          </div>

          {/* Trigger Export Action */}
          <div className="sm:col-span-1">
            <button
              type="button"
              onClick={() => onExportAudio(exportVoice)}
              disabled={isExporting || !hasContent}
              className="w-full h-10 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-550 active:scale-98 rounded-lg shadow-md transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Synthesizing...</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export WAV</span>
                </>
              )}
            </button>
          </div>
        </div>

        {exportError && (
          <div className="text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/15 p-3 rounded-lg flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>{exportError}</span>
          </div>
        )}
      </div>
    </div>
  );
}

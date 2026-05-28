/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { 
  Languages, 
  Globe, 
  ChevronRight, 
  ArrowRightLeft, 
  Loader2, 
  Sparkles,
  Volume2,
  FileCheck,
  Copy,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { TRANSLATE_LANGUAGES } from '../utils/translator';

interface TranslationPanelProps {
  originalText: string;
  translatedText: string | null;
  translateTargetLang: string;
  setTranslateTargetLang: (lang: string) => void;
  activeTextMode: 'original' | 'translated';
  setActiveTextMode: (mode: 'original' | 'translated') => void;
  onTranslationCompleted: (translated: string, targetLang: string) => void;
  onClearTranslation: () => void;
}

export default function TranslationPanel({
  originalText,
  translatedText,
  translateTargetLang,
  setTranslateTargetLang,
  activeTextMode,
  setActiveTextMode,
  onTranslationCompleted,
  onClearTranslation
}: TranslationPanelProps) {
  const [translateSource, setTranslateSource] = useState<string>('en');
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [translationStatus, setTranslationStatus] = useState<string | null>(null);
  const [copiedOriginal, setCopiedOriginal] = useState<boolean>(false);
  const [copiedTranslated, setCopiedTranslated] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleTranslate = async () => {
    if (!originalText.trim()) {
      setErrorMsg("Please write, paste, record, or load text first before translating.");
      return;
    }

    setIsTranslating(true);
    setErrorMsg(null);
    setTranslationStatus("Connecting to Google Translation API...");

    try {
      const response = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: originalText,
          sourceLang: translateSource,
          targetLang: translateTargetLang,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Translation request failed with status code ${response.status}`);
      }

      const data = await response.json();
      if (!data.translatedText) {
        throw new Error("Google Translation API returned an empty output.");
      }

      onTranslationCompleted(data.translatedText, translateTargetLang);
      setTranslationStatus(null);
    } catch (err: any) {
      console.error("Translation failed:", err);
      setErrorMsg(err.message || "An unexpected error occurred during Google API translation.");
      setTranslationStatus(null);
    } finally {
      setIsTranslating(false);
    }
  };

  const copyToClipboard = async (text: string, original: boolean) => {
    try {
      await navigator.clipboard.writeText(text);
      if (original) {
        setCopiedOriginal(true);
        setTimeout(() => setCopiedOriginal(false), 2000);
      } else {
        setCopiedTranslated(true);
        setTimeout(() => setCopiedTranslated(false), 2000);
      }
    } catch (err) {
      console.warn("Clipboard access denied");
    }
  };

  const getLangName = (code: string) => {
    return TRANSLATE_LANGUAGES.find(l => l.code === code)?.name || code.toUpperCase();
  };

  const wordCountOriginal = originalText.trim().split(/\s+/).filter(Boolean).length;
  const wordCountTranslated = translatedText ? translatedText.trim().split(/\s+/).filter(Boolean).length : 0;

  return (
    <div id="translation-console-card" className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col gap-5">
      
      {/* Title Header */}
      <div className="flex justify-between items-start gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <span className="p-2 bg-indigo-600/10 border border-indigo-500/10 text-indigo-400 rounded-xl">
            <Languages className="w-5 h-5 animate-pulse" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              Google Translation API Center
            </h3>
            <p className="text-[11px] text-slate-400 leading-normal font-medium">
              Highly accurate, context-aware translations powered securely by Google Translation API.
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          <span className="text-[10px] select-none font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/15 flex items-center gap-1">
            <Globe className="w-3.5 h-3.5 animate-pulse" /> Powered by Google
          </span>
        </div>
      </div>

      {/* Translation Settings Dropdowns & Actions */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end bg-slate-950/40 p-4 rounded-xl border border-slate-850">
        
        {/* Source selector */}
        <div className="md:col-span-1 flex flex-col gap-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">From Language</label>
          <select
            value={translateSource}
            onChange={(e) => setTranslateSource(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded-lg p-2 focus:outline-none focus:border-indigo-500 h-9 transition-all cursor-pointer"
          >
            <option value="en">English (English)</option>
            <option value="es">Spanish (Español)</option>
            <option value="fr">French (Français)</option>
            <option value="de">German (Deutsch)</option>
            <option value="ja">Japanese (日本語)</option>
            <option value="zh">Chinese (简体中文)</option>
            <option value="it">Italian (Italiano)</option>
            <option value="pt">Portuguese (Português)</option>
          </select>
        </div>

        {/* Arrow swap decoration */}
        <div className="hidden md:flex justify-center items-center h-9">
          <ArrowRightLeft className="w-4 h-4 text-slate-600" />
        </div>

        {/* Target selector */}
        <div className="md:col-span-1 flex flex-col gap-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Translate To</label>
          <select
            value={translateTargetLang}
            onChange={(e) => setTranslateTargetLang(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-xs text-slate-300 rounded-lg p-2 focus:outline-none focus:border-indigo-500 h-9 transition-all cursor-pointer"
          >
            {TRANSLATE_LANGUAGES.filter(lang => lang.code !== translateSource).map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.nativeName})
              </option>
            ))}
          </select>
        </div>

        {/* Translate Action Trigger */}
        <div className="md:col-span-1">
          <button
            type="button"
            onClick={handleTranslate}
            disabled={isTranslating || !originalText.trim()}
            className="w-full h-9 px-4 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-550 active:scale-98 rounded-lg shadow-md transition-all disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {isTranslating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Translating...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Trigger Translate</span>
              </>
            )}
          </button>
        </div>

      </div>

      {/* Translation Status Loader */}
      {translationStatus && (
        <div className="flex items-center gap-2 text-xs text-indigo-400 bg-indigo-500/5 p-3 rounded-lg border border-indigo-500/10 animate-pulse">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
          <span>{translationStatus}</span>
        </div>
      )}

      {/* error state */}
      {errorMsg && (
        <div className="text-xs text-rose-400 bg-rose-500/10 p-3.5 rounded-lg border border-rose-500/15 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{errorMsg}</p>
        </div>
      )}

      {/* Active Speech Source selection / State control deck */}
      {originalText.trim() && (
        <div className="flex flex-col gap-3.5 bg-slate-950/60 p-4 border border-slate-850 rounded-xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-500 tracking-wider">
                Output Language Router
              </span>
              <p className="text-[11px] text-slate-400 font-medium">
                Choose the speech manuscript content version to read and visual highlight:
              </p>
            </div>
            
            {translatedText && (
              <button
                type="button"
                onClick={onClearTranslation}
                className="text-[10px] font-bold font-mono text-slate-500 hover:text-red-400 border border-slate-800/80 hover:border-red-500/20 bg-slate-950/40 px-2 py-1 rounded cursor-pointer transition-colors"
               >
                Clear Translation
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Mode 1: Original Language */}
            <button
              onClick={() => setActiveTextMode('original')}
              className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 cursor-pointer relative ${
                activeTextMode === 'original'
                  ? 'bg-indigo-600/15 border-indigo-500 shadow-md ring-1 ring-indigo-500/25'
                  : 'bg-slate-900/40 border-slate-850 hover:bg-slate-900 hover:border-slate-800'
              }`}
            >
              <div className="flex justify-between items-center w-full">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-450" />
                  Source: English
                </span>
                {activeTextMode === 'original' && (
                  <span className="text-[9px] uppercase font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/15 px-1.5 py-0.5 rounded">
                    Active Readout
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 line-clamp-2 h-7 leading-relaxed uppercase">
                {originalText.slice(0, 100) || "Empty workspace text..."}...
              </p>
              <div className="flex justify-between items-center border-t border-slate-800/50 pt-2 text-[10px] font-mono text-slate-500 font-semibold w-full mt-1">
                <span>{wordCountOriginal} Words</span>
                <span>Original manuscript</span>
              </div>
            </button>

            {/* Mode 2: Translated Language */}
            {translatedText ? (
              <button
                onClick={() => setActiveTextMode('translated')}
                className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2.5 cursor-pointer relative ${
                  activeTextMode === 'translated'
                    ? 'bg-indigo-600/15 border-indigo-500 shadow-md ring-1 ring-indigo-500/25'
                    : 'bg-slate-900/40 border-slate-850 hover:bg-slate-900 hover:border-slate-805'
                }`}
              >
                <div className="flex justify-between items-center w-full">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    Target: {getLangName(translateTargetLang)}
                  </span>
                  {activeTextMode === 'translated' && (
                    <span className="text-[9px] uppercase font-bold text-indigo-400 bg-indigo-500/10 border border-indigo-500/15 px-1.5 py-0.5 rounded">
                      Active Readout
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2 h-7 leading-relaxed">
                  {translatedText.slice(0, 110)}...
                </p>
                <div className="flex justify-between items-center border-t border-slate-800/50 pt-2 text-[10px] font-mono text-slate-500 font-semibold w-full mt-1">
                  <span>{wordCountTranslated} Words</span>
                  <span>Translated manuscript</span>
                </div>
              </button>
            ) : (
              <div className="flex flex-col items-center justify-center border border-dashed border-slate-850 rounded-xl p-4 text-center text-slate-600 h-full">
                <Globe className="w-5 h-5 text-slate-700 mb-1.5 text-slate-500" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">No Target Translation Done</span>
                <p className="text-[10px] text-slate-600 max-w-[210px] leading-tight mt-0.5">
                  Select a language on top & click translate to load parallel bilingual playback.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* The Translation Side-by-Side Comparison Workspace */}
      {translatedText && (
        <div id="translation-done-panel" className="flex flex-col gap-3 animate-in slide-in-from-bottom-2 duration-200 font-sans">
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
              <FileCheck className="w-3.5 h-3.5 text-indigo-400" />
              Bilingual Translation Bench
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              English <ChevronRight className="w-3 h-3 inline text-slate-600" /> {getLangName(translateTargetLang)}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Visual Screen 1: Original text */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center bg-slate-950/60 px-3 py-1.5 rounded-t-lg border border-slate-850 border-b-0 text-slate-400">
                <span className="text-[10px] font-bold uppercase">Original Draft (English)</span>
                <button
                  onClick={() => copyToClipboard(originalText, true)}
                  className="p-1 hover:text-white hover:bg-slate-900 rounded transition-all text-slate-500 cursor-pointer"
                  title="Copy Original Text"
                >
                  {copiedOriginal ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
              <div className="bg-slate-950 border border-slate-850 p-3 h-44 overflow-y-auto text-xs text-slate-400 rounded-b-lg font-sans leading-relaxed scrollbar-thin">
                {originalText}
              </div>
            </div>

            {/* Visual Screen 2: Translated text */}
            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between items-center bg-slate-950/60 px-3 py-1.5 rounded-t-lg border border-slate-850 border-b-0 text-slate-400">
                <span className="text-[10px] font-bold uppercase">{getLangName(translateTargetLang)} Translation</span>
                <button
                  onClick={() => copyToClipboard(translatedText, false)}
                  className="p-1 hover:text-white hover:bg-slate-900 rounded transition-all text-slate-500 cursor-pointer"
                  title="Copy Translated Text"
                >
                  {copiedTranslated ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                </button>
              </div>
              <div className="bg-slate-950 border border-slate-850 p-3 h-44 overflow-y-auto text-xs text-indigo-200 rounded-b-lg font-sans leading-relaxed scrollbar-thin">
                {translatedText}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

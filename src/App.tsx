/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { 
  Sparkles, 
  Volume2, 
  Mic, 
  BookOpen, 
  FileCheck, 
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import { cleanAndSplitParagraphs } from './utils/parser';
import { ReaderSettings, ReaderState, DocumentMeta } from './types';

// Import our custom sub-components
import DocumentConverter from './components/DocumentConverter';
import TtsControls from './components/TtsControls';
import ReaderPanel from './components/ReaderPanel';
import AudioVisualizer from './components/AudioVisualizer';
import TranslationPanel from './components/TranslationPanel';

const WELCOME_SAMPLE = `Welcome to the Voice & Text Reader applet! This is a high-performance, fully client-side reader and text-to-speech visualizer.

You can easily paste your text paragraphs in the "Text Paste" tab, or use the "Voice Capture" tab to transcribe your spoken voice on the fly!

Everything runs entirely inside your browser's sandboxed environment. Your spoken words and transcriptions never touch external cloud servers, guaranteeing absolute data safety and extreme processing speed.

Press "Start" in the control deck below to discover the fluid word karaoke highlighting in action, or click any paragraph in the manuscript on the right to jump reading positions directly.`;

export default function App() {
  // Data State
  const [rawText, setRawText] = useState<string>('');
  const [originalText, setOriginalText] = useState<string>('');
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  const [translateTargetLang, setTranslateTargetLang] = useState<string>('es');
  const [activeTextMode, setActiveTextMode] = useState<'original' | 'translated'>('original');

  const [paragraphs, setParagraphs] = useState<string[]>([]);
  const [originalMeta, setOriginalMeta] = useState<DocumentMeta | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Status & browser integration support indicators
  const [synthSupported, setSynthSupported] = useState<boolean>(false);
  const [recognitionSupported, setRecognitionSupported] = useState<boolean>(false);

  // Reader Settings State
  const [settings, setSettings] = useState<ReaderSettings>({
    voiceURI: '',
    rate: 1.0,
    pitch: 1.0,
    volume: 0.8
  });

  // Track utterance playback queue
  const [readerState, setReaderState] = useState<ReaderState>({
    isPlaying: false,
    isPaused: false,
    currentParagraphIndex: 0,
    currentWordIndex: -1
  });

  const [isExportingAudio, setIsExportingAudio] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Detect capability support on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSynthSupported('speechSynthesis' in window);
      setRecognitionSupported(
        'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
      );

      // We start empty as requested!
      setParagraphs([]);
      setOriginalMeta(null);
    }
  }, []);

  // Cleanup synthesis on component destruction
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Synchronize paragraphs dynamically based on active mode (original vs translated)
  useEffect(() => {
    const textToParse = activeTextMode === 'translated' && translatedText ? translatedText : originalText;
    const paras = cleanAndSplitParagraphs(textToParse);
    setParagraphs(paras);
  }, [originalText, translatedText, activeTextMode]);

  // Auto-switch vocal language rate when target culture changes
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const voices = window.speechSynthesis.getVoices();
    if (activeTextMode === 'translated' && translatedText) {
      const prefix = translateTargetLang.toLowerCase();
      const targetVoice = voices.find(v => v.lang.toLowerCase().startsWith(prefix));
      if (targetVoice) {
        setSettings(prev => ({
          ...prev,
          voiceURI: targetVoice.voiceURI
        }));
      }
    } else if (activeTextMode === 'original' && originalText) {
      const englishVoice = voices.find(v => v.lang.toLowerCase().startsWith('en')) || voices.find(v => v.default) || voices[0];
      if (englishVoice) {
        setSettings(prev => ({
          ...prev,
          voiceURI: englishVoice.voiceURI
        }));
      }
    }
  }, [activeTextMode, translateTargetLang, translatedText, originalText]);

  // Recalculability split paragraphs when text loaded
  const handleTextLoaded = (newParas: string[], newMeta: DocumentMeta, text: string) => {
    // Terminate existing reading first
    handleStopPlayback();

    setOriginalText(text);
    setOriginalMeta(newMeta);
    setRawText(text);
    setTranslatedText(null); // Clear previous translation
    setActiveTextMode('original');

    setReaderState({
      isPlaying: false,
      isPaused: false,
      currentParagraphIndex: 0,
      currentWordIndex: -1
    });
  };

  // Master paragraph audio speaker (The Core TTS Loop)
  const playParagraph = (index: number) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    // Halt current play queue
    window.speechSynthesis.cancel();

    if (index < 0 || index >= paragraphs.length) {
      // Completed last element
      setReaderState((prev) => ({
        ...prev,
        isPlaying: false,
        isPaused: false,
        currentParagraphIndex: 0,
        currentWordIndex: -1
      }));
      return;
    }

    const paragraphText = paragraphs[index];
    const utter = new SpeechSynthesisUtterance(paragraphText);

    // Dynamic preferences matching
    utter.rate = settings.rate;
    utter.pitch = settings.pitch;
    utter.volume = settings.volume;

    const chosenVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.voiceURI === settings.voiceURI);
    
    if (chosenVoice) {
      utter.voice = chosenVoice;
    }

    // Capture standard audio state milestones
    utter.onstart = () => {
      setReaderState((prev) => ({
        ...prev,
        isPlaying: true,
        isPaused: false,
        currentParagraphIndex: index,
        currentWordIndex: -1
      }));
    };

    utter.onend = () => {
      // Continue automatically onto next paragraph
      if (index + 1 < paragraphs.length) {
        playParagraph(index + 1);
      } else {
        setReaderState((prev) => ({
          ...prev,
          isPlaying: false,
          isPaused: false,
          currentParagraphIndex: 0,
          currentWordIndex: -1
        }));
      }
    };

    utter.onerror = (e) => {
      if (e.error !== 'interrupted') {
        console.warn('Speech synthesis utterance interrupted or stopped:', e.error);
        setReaderState((prev) => ({
          ...prev,
          isPlaying: false,
          isPaused: false
        }));
      }
    };

    // Words Karaoke highlighter
    utter.onboundary = (e) => {
      if (e.name === 'word') {
        const charPosition = e.charIndex;
        const previousSpeechChunk = paragraphText.substring(0, charPosition);
        // split by whitespace to count exactly how many words parsed so far
        const count = previousSpeechChunk.trim().split(/\s+/).filter(Boolean).length;
        
        setReaderState((prev) => ({
          ...prev,
          currentWordIndex: count
        }));
      }
    };

    utteranceRef.current = utter;
    window.speechSynthesis.speak(utter);
  };

  // Deck Actions Dispatchers
  const handlePlayPlayback = () => {
    if (paragraphs.length === 0) return;

    if (readerState.isPaused) {
      // If paused, trigger standard browser resume
      window.speechSynthesis.resume();
      setReaderState((prev) => ({ ...prev, isPaused: false }));
    } else {
      // Else, initiate standard fresh utterance speech
      playParagraph(readerState.currentParagraphIndex);
    }
  };

  const handlePausePlayback = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.pause();
    setReaderState((prev) => ({ ...prev, isPaused: true }));
  };

  const handleStopPlayback = () => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    setReaderState({
      isPlaying: false,
      isPaused: false,
      currentParagraphIndex: 0,
      currentWordIndex: -1
    });
  };

  const handleNextParagraph = () => {
    if (readerState.currentParagraphIndex + 1 < paragraphs.length) {
      playParagraph(readerState.currentParagraphIndex + 1);
    }
  };

  const handlePrevParagraph = () => {
    if (readerState.currentParagraphIndex > 0) {
      playParagraph(readerState.currentParagraphIndex - 1);
    }
  };

  const handleJumpToParagraph = (index: number) => {
    if (index >= 0 && index < paragraphs.length) {
      playParagraph(index);
    }
  };

  const handleExportAudio = async (voiceName: string) => {
    const textToExport = paragraphs.join("\n\n");
    if (!textToExport.trim()) {
      setExportError("Please write, paste, record, or load text first before audio export.");
      return;
    }

    setIsExportingAudio(true);
    setExportError(null);

    try {
      const response = await fetch('/api/export-audio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: textToExport,
          voiceName: voiceName
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `Audio export failed with status code ${response.status}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `voice_reader_${activeTextMode}_speech_preset_${voiceName.toLowerCase()}.wav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error("Failed to export audio file:", err);
      setExportError(err.message || "An unexpected error occurred during audio generation.");
    } finally {
      setIsExportingAudio(false);
    }
  };

  // Derived metadata computed dynamically based on active translation tracks
  const currentMeta = activeTextMode === 'translated' && translatedText ? {
    name: `Translation via ${translateTargetLang.toUpperCase()}`,
    size: translatedText.length,
    format: 'txt' as const,
    wordCount: translatedText.trim().split(/\s+/).filter(Boolean).length
  } : originalMeta;

  return (
    <div id="app-root-container" className="min-h-screen bg-[#050B14] text-slate-200 font-sans p-4 sm:p-6 md:p-8 flex flex-col justify-between">
      <div className="max-w-7xl mx-auto w-full flex flex-col gap-6">
        
        {/* Header Ribbon section */}
        <header id="app-header" className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-900/40 backdrop-blur-md border border-slate-800/80 rounded-2xl p-5 md:p-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-indigo-600 text-white rounded-xl shadow-lg shadow-indigo-500/25">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg md:text-xl font-bold tracking-tight text-white">
                  Voice & Text Reader
                </h1>
                <span className="text-[10px] bg-indigo-500/10 text-indigo-400 font-semibold px-2 py-0.5 rounded-full border border-indigo-500/20 flex items-center gap-1 uppercase tracking-wider">
                  <Sparkles className="w-2.5 h-2.5" />
                  Client-Side Ready
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium mt-1">
                Paste paragraphs or capture spoken voice inputs to generate instant vocal readouts.
              </p>
            </div>
          </div>

          {/* Core Hardware Integration Badging */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 border ${
              synthSupported 
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
            }`}>
              <Volume2 className="w-3.5 h-3.5" />
              Speech Synth: {synthSupported ? 'Active' : 'Missing'}
            </div>

            <div className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 border ${
              recognitionSupported 
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
            }`}>
              <Mic className="w-3.5 h-3.5" />
              Mic Capture: {recognitionSupported ? 'Ready' : 'Limited'}
            </div>
          </div>
        </header>

        {/* Global Warnings in case SpeechSynthesis is completely disabled or unsupported */}
        {!synthSupported && (
          <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 flex items-start gap-3 text-rose-400">
            <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
            <div>
              <h4 className="font-semibold text-sm">Speech Synthesis is Disabled or Unsupported</h4>
              <p className="text-xs mt-1 text-slate-400 leading-relaxed">
                Your browser or system lacks active text-to-speech engine components. Please confirm that your operating system voice packs are installed and that your browser permissions permit speech synthesis. Google Chrome and Microsoft Edge recommended.
              </p>
            </div>
          </div>
        )}

        {/* Outer Split-Layout Workspace */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* Left Column: Converting Deck and Controls */}
          <section id="input-control-section" className="lg:col-span-5 flex flex-col gap-6">
            
            {/* Visualizer Telemetry Screen */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl flex flex-col gap-3">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
                Audio Waves telemetry
              </span>
              
              <AudioVisualizer
                isActive={readerState.isPlaying && !readerState.isPaused}
                mode={readerState.isPlaying && !readerState.isPaused ? 'playing' : 'idle'}
                speed={settings.rate}
              />
            </div>

             {/* Document Loader/Mic panel */}
            <DocumentConverter
              onTextLoaded={handleTextLoaded}
              isLoading={isLoading}
              setIsLoading={setIsLoading}
              rawText={rawText}
              setRawText={setRawText}
            />

            {originalText.trim() && (
              <TranslationPanel
                originalText={originalText}
                translatedText={translatedText}
                translateTargetLang={translateTargetLang}
                setTranslateTargetLang={setTranslateTargetLang}
                activeTextMode={activeTextMode}
                setActiveTextMode={(mode) => {
                  handleStopPlayback();
                  setActiveTextMode(mode);
                }}
                onTranslationCompleted={(translated, targetLang) => {
                  handleStopPlayback();
                  setTranslatedText(translated);
                  setTranslateTargetLang(targetLang);
                  setActiveTextMode('translated');
                }}
                onClearTranslation={() => {
                  handleStopPlayback();
                  setTranslatedText(null);
                  setActiveTextMode('original');
                }}
              />
            )}

            {/* Vocal Customization Deck */}
            <TtsControls
              settings={settings}
              onSettingsChange={setSettings}
              state={readerState}
              onPlay={handlePlayPlayback}
              onPause={handlePausePlayback}
              onStop={handleStopPlayback}
              onNext={handleNextParagraph}
              onPrev={handlePrevParagraph}
              hasContent={paragraphs.length > 0}
              totalParagraphs={paragraphs.length}
              onExportAudio={handleExportAudio}
              isExporting={isExportingAudio}
              exportError={exportError}
            />
          </section>

          {/* Right Column: Active Interactive Reader Viewer */}
          <section id="manuscript-viewer-section" className="lg:col-span-7 h-full">
            <ReaderPanel
              paragraphs={paragraphs}
              meta={currentMeta}
              state={readerState}
              onJumpToParagraph={handleJumpToParagraph}
            />
          </section>
        </main>

        <footer className="text-center font-mono text-[10px] text-slate-500 py-6 border-t border-slate-800 mt-6 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p>© 2026 Voice & Text Reader • Pure JavaScript Sandboxed Audio Rendering</p>
          <div className="flex items-center gap-1 hover:underline cursor-help">
            <HelpCircle className="w-3.5 h-3.5 text-indigo-400" />
            <span>Requires browser vocal assets and output streams compatibility.</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

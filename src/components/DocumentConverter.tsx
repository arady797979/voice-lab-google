/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Upload,
  Mic, 
  MicOff, 
  Sparkles, 
  AlertCircle,
  ClipboardList,
  Loader2,
  Check,
  FileText,
  Trash2,
  Languages,
  Globe,
  Info,
  ExternalLink
} from 'lucide-react';
import { extractTextFromPDF, extractTextFromDocx, cleanAndSplitParagraphs } from '../utils/parser';
import { DocumentMeta, DocumentFormat } from '../types';

interface DocumentConverterProps {
  onTextLoaded: (paragraphs: string[], meta: DocumentMeta, rawText: string) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  rawText: string;
  setRawText: React.Dispatch<React.SetStateAction<string>>;
}

export default function DocumentConverter({
  onTextLoaded,
  isLoading,
  setIsLoading,
  rawText,
  setRawText
}: DocumentConverterProps) {
  const [inputTab, setInputTab] = useState<'paste' | 'mic' | 'upload'>('paste');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  // Mic/Speech-to-Text state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recognitionSupport, setRecognitionSupport] = useState<boolean>(false);
  const [interimTranscript, setInterimTranscript] = useState<string>('');
  
  const recognitionRef = useRef<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onTextLoadedRef = useRef(onTextLoaded);
  const rawTextRef = useRef<string>(rawText);
  const baseTextRef = useRef<string>('');

  useEffect(() => {
    onTextLoadedRef.current = onTextLoaded;
  }, [onTextLoaded]);

  useEffect(() => {
    rawTextRef.current = rawText;
  }, [rawText]);

  // Check speech recognition support
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setRecognitionSupport(true);
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = 'en-US';

      rec.onresult = (event: any) => {
        let sessionFinalText = '';
        let sessionInterimText = '';

        for (let i = 0; i < event.results.length; ++i) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          if (result.isFinal) {
            sessionFinalText += transcript + ' ';
          } else {
            sessionInterimText += transcript;
          }
        }

        const base = baseTextRef.current;
        const separator = base.length === 0 || base.endsWith(' ') || base.endsWith('\n') ? '' : ' ';
        
        // Show real-time text including interim transcription words instantly in the textarea
        const displayDraft = base + separator + sessionFinalText + sessionInterimText;
        setRawText(displayDraft);

        // Only commit fully finalized text sections to the TTS paragraph generator
        const voiceReadyText = base + separator + sessionFinalText;
        const paragraphs = cleanAndSplitParagraphs(voiceReadyText);
        const words = voiceReadyText.trim().split(/\s+/).filter(Boolean).length;
        
        const meta: DocumentMeta = {
          name: 'Spoken Voice Capturing',
          size: voiceReadyText.length,
          format: 'txt',
          wordCount: words
        };
        onTextLoadedRef.current(paragraphs, meta, voiceReadyText);

        setInterimTranscript(sessionInterimText);
      };

      rec.onend = () => {
        setIsRecording(false);
        setInterimTranscript('');
      };

      rec.onerror = (err: any) => {
        console.error('Speech recognition error:', err);
        if (err.error === 'no-speech') {
          // Gracefully ignore silences - do not stop the recording or throw a scary message
          return;
        }
        if (err.error === 'not-allowed') {
          setErrorMsg('Microphone access denied. Please grant microphone privileges in your browser.');
        } else {
          setErrorMsg(`Microphone capture error: ${err.error || 'unknown'}`);
        }
        setIsRecording(false);
      };

      recognitionRef.current = rec;
    }
  }, [setRawText]);

  // Document Processor logic
  const handleFileProcess = async (file: File) => {
    setIsLoading(true);
    setErrorMsg(null);
    setImportSuccess(null);

    const name = file.name;
    const size = file.size;
    const ext = name.split('.').pop()?.toLowerCase();
    
    let format: DocumentFormat = 'txt';
    if (ext === 'pdf') format = 'pdf';
    else if (ext === 'docx') format = 'docx';
    else if (ext === 'md') format = 'md';
    else if (ext !== 'txt') {
      setErrorMsg(`Unsupported file type (.${ext}). Please upload PDF, Microsoft Word (.docx), Markdown (.md), or Plain Text (.txt) files.`);
      setIsLoading(false);
      return;
    }

    try {
      let text = '';
      const arrayBuffer = await file.arrayBuffer();

      if (format === 'pdf') {
        text = await extractTextFromPDF(arrayBuffer);
      } else if (format === 'docx') {
        text = await extractTextFromDocx(arrayBuffer);
      } else {
        text = new TextDecoder().decode(arrayBuffer);
      }

      if (!text || text.trim().length === 0) {
        throw new Error('This document is empty or text could not be extracted.');
      }

      setRawText(text);
      const paragraphs = cleanAndSplitParagraphs(text);
      const words = text.trim().split(/\s+/).filter(Boolean).length;
      
      const meta: DocumentMeta = {
        name,
        size,
        format,
        wordCount: words
      };

      setImportSuccess(`Loaded "${name}" (${words} words) successfully!`);
      onTextLoaded(paragraphs, meta, text);
      
      // Auto-focus the editor tab so they can review/edit/sound-generate it!
      setTimeout(() => {
        setInputTab('paste');
      }, 1500);

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'An unexpected error occurred parsing this file.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileProcess(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleFileProcess(e.target.files[0]);
    }
  };

  // Live input changes dispatcher
  const handleManualTextChange = (text: string) => {
    setRawText(text);
    const paragraphs = cleanAndSplitParagraphs(text);
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    
    const meta: DocumentMeta = {
      name: 'Pasted Workspace Text',
      size: text.length,
      format: 'txt',
      wordCount: words
    };

    onTextLoaded(paragraphs, meta, text);
  };

  // Microphone toggle
  const toggleRecording = () => {
    if (!recognitionRef.current) return;

    if (isRecording) {
      recognitionRef.current.stop();
      setIsRecording(false);
    } else {
      setErrorMsg(null);
      baseTextRef.current = rawTextRef.current;
      setIsRecording(true);
      recognitionRef.current.start();
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col h-full min-h-[490px]">
      
      {/* 3-Way Navigation Tab header */}
      <div className="p-4 pb-0">
        <div className="flex space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800/80">
          <button
            onClick={() => { setInputTab('paste'); setErrorMsg(null); }}
            className={`flex-grow flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
              inputTab === 'paste'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Text Paste</span>
          </button>

          <button
            onClick={() => { setInputTab('mic'); setErrorMsg(null); }}
            className={`flex-grow flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
              inputTab === 'mic'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mic className="w-3.5 h-3.5 text-indigo-400" />
            <span>Voice Capture</span>
          </button>

          <button
            onClick={() => { setInputTab('upload'); setErrorMsg(null); }}
            className={`flex-grow flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
              inputTab === 'upload'
                ? 'bg-slate-800 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5 text-indigo-400" />
            <span>Upload File</span>
          </button>
        </div>
      </div>

      <div className="p-5 flex flex-col flex-grow justify-between gap-4">
        
        {/* Dynamic utility tool panel above the core workspace text field */}
        <div className="flex flex-col gap-3">
          
          {inputTab === 'paste' && (
            <div className="flex flex-col gap-3">
              <div className="flex justify-between items-center text-xs">
                <span className="font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5 text-indigo-400" />
                  Plain Text Paste Workspace
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const clipboardText = await navigator.clipboard.readText();
                        if (clipboardText) {
                          handleManualTextChange(clipboardText);
                        }
                      } catch (err) {
                        console.warn('Clipboard read denied by sandbox or browser permissions');
                      }
                    }}
                    className="font-semibold text-slate-300 hover:text-white px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-850 border border-slate-850 transition-all font-sans cursor-pointer"
                  >
                    Fetch Clipboard
                  </button>
                  {rawText && (
                    <button
                      type="button"
                      onClick={() => handleManualTextChange('')}
                      className="text-slate-500 hover:text-red-400 p-1 rounded hover:bg-red-500/10 transition-colors cursor-pointer"
                      title="Clear Text"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {inputTab === 'mic' && (
            <div className="bg-slate-950 border border-slate-800 px-4 py-3 rounded-xl flex flex-col items-center gap-2 text-center">
              {!recognitionSupport ? (
                <div className="flex flex-col items-center py-2">
                  <MicOff className="w-8 h-8 text-rose-500 mb-1" />
                  <p className="text-xs text-slate-400">
                    Speech Recognition is not fully supported in this browser. (Chrome/Edge/Safari recommended)
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center w-full gap-2.5">
                  <div className="flex items-center justify-between w-full">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Mic className="w-3.5 h-3.5 text-emerald-400" />
                      Live Dictation Mode
                    </span>
                    <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                      isRecording ? 'bg-red-500/20 text-red-400 animate-pulse' : 'bg-slate-900 text-slate-500'
                    }`}>
                      {isRecording ? 'Active Listening' : 'Mic Idle'}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 w-full">
                    <button
                      type="button"
                      onClick={toggleRecording}
                      className={`h-11 px-5 rounded-xl flex items-center justify-center gap-2 text-xs font-bold shadow-md transition-all ${
                        isRecording
                          ? 'bg-red-600 hover:bg-red-500 text-white animate-pulse'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <MicOff className="w-4 h-4" />
                          <span>Stop Dictating</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4" />
                          <span>Start Dictation</span>
                        </>
                      )}
                    </button>

                    <p className="text-[11px] text-slate-400 text-left flex-grow leading-tight">
                      Speak clearly into your microphone. Words will build and append cleanly into the text field below!
                    </p>
                  </div>

                  {/* Interim Real-time Transcription Word-box */}
                  {isRecording && (
                    <div className="w-full text-left bg-slate-900/60 border border-slate-800 px-3 py-1.5 rounded-lg text-xs italic text-slate-400 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-red-400 animate-ping shrink-0" />
                      <span>{interimTranscript || 'Waiting for spoken voice signals...'}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {inputTab === 'upload' && (
            <div
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border border-dashed rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-all ${
                dragActive
                  ? 'border-indigo-500 bg-indigo-500/5'
                  : 'border-slate-800 hover:border-slate-700 bg-slate-950/40 hover:bg-slate-950/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.docx,.pdf"
                onChange={handleFileChange}
                className="hidden"
              />
              
              {isLoading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                  <p className="text-xs font-medium text-slate-400 animate-pulse">
                    Extracting document text content...
                  </p>
                </div>
              ) : importSuccess ? (
                <div className="flex items-center gap-2 bg-emerald-500/5 border border-emerald-500/10 px-3.5 py-1.5 rounded-lg text-emerald-400 text-xs">
                  <Check className="w-4 h-4" />
                  <span>{importSuccess}</span>
                </div>
              ) : (
                <div className="text-center">
                  <p className="text-xs font-semibold text-slate-300">
                    Drag & drop files here, or <span className="text-indigo-400 hover:underline">browse files</span>
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Supports PDF, DOCX, Markdown (.md) or TXT
                  </p>
                </div>
              )}
            </div>
          )}
          
        </div>

        {/* The Core Synced Workspace Text Area (Always Visible for direct editing/viewing) */}
        <div className="flex-grow flex flex-col gap-1.5 mt-1">
          <div className="flex justify-between items-center px-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1">
              <FileText className="w-3 h-3 text-indigo-400" />
              Active Reader Text Field
            </label>
            <span className="text-[10px] font-mono text-slate-500">
              {rawText.trim().split(/\s+/).filter(Boolean).length} words • {rawText.length} chars
            </span>
          </div>

          <textarea
            value={rawText}
            onChange={(e) => handleManualTextChange(e.target.value)}
            placeholder="Write, paste text, dictation will print here live, or drop a manuscript file..."
            className="w-full flex-grow min-h-[220px] bg-slate-950 border border-slate-800/80 hover:border-slate-800 rounded-xl p-4 text-sm text-slate-300 placeholder:text-slate-700 focus:outline-none focus:border-indigo-500 resize-none font-sans leading-relaxed transition-colors scrollbar-thin"
          />
        </div>

        {/* Error / Feedback indicators */}
        {errorMsg && (
          <div className="bg-rose-500/10 border border-rose-500/20 p-3 rounded-xl flex items-start gap-2.5 text-rose-400 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p className="leading-snug">{errorMsg}</p>
          </div>
        )}
      </div>
    </div>
  );
}

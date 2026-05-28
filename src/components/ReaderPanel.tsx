/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect } from 'react';
import { 
  FileText, 
  Search, 
  Clock, 
  BookOpen, 
  Compass, 
  CheckCircle2, 
  Sparkles,
  BookmarkCheck
} from 'lucide-react';
import { DocumentMeta, ReaderState } from '../types';
import { estimateReadingTime } from '../utils/parser';

interface ReaderPanelProps {
  paragraphs: string[];
  meta: DocumentMeta | null;
  state: ReaderState;
  onJumpToParagraph: (index: number) => void;
}

export default function ReaderPanel({
  paragraphs,
  meta,
  state,
  onJumpToParagraph
}: ReaderPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const activeParagraphRef = useRef<HTMLDivElement | null>(null);

  // Smooth scroll to active reading paragraph
  useEffect(() => {
    if (activeParagraphRef.current && state.isPlaying) {
      activeParagraphRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [state.currentParagraphIndex, state.isPlaying]);

  const totalWords = meta?.wordCount || paragraphs.reduce((sum, p) => sum + p.split(/\s+/).filter(Boolean).length, 0);
  const readingTime = estimateReadingTime(totalWords);

  // Filter or highlight matching queries
  const renderParagraphText = (paragraph: string, paraIndex: boolean) => {
    const words = paragraph.split(/(\s+)/); // split and keep whitespace
    let normalizedWordCounter = 0;

    return words.map((chunk, itemIdx) => {
      // If it's pure whitespace, just return it
      if (/^\s+$/.test(chunk)) {
        return <span key={itemIdx}>{chunk}</span>;
      }

      // It is a real word
      const currentWordIdx = normalizedWordCounter;
      normalizedWordCounter++;

      const isWordActive = paraIndex && state.currentWordIndex === currentWordIdx && state.isPlaying;
      
      // Calculate search highlights
      const queryLower = searchQuery.toLowerCase();
      const isSearchMatch = queryLower && chunk.toLowerCase().includes(queryLower);

      return (
        <span
          key={itemIdx}
          className={`transition-all duration-150 inline-block px-0.5 rounded font-sans ${
            isWordActive
              ? 'bg-indigo-500/20 text-indigo-200 font-semibold ring-1 ring-indigo-500/30 font-semibold scale-[1.02] transform'
              : isSearchMatch
              ? 'bg-amber-500/10 text-amber-200 ring-1 ring-amber-500/20 font-medium'
              : 'text-slate-300'
          }`}
        >
          {chunk}
        </span>
      );
    });
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl flex flex-col h-full min-h-[500px]">
      {/* Header and statistics panel */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-slate-950 border border-slate-800 rounded-xl text-indigo-400">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-bold text-white">
                {meta ? meta.name : 'Manuscript Reader'}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5 font-medium">
                {paragraphs.length} Paragraphs loaded • Ready for speech
              </p>
            </div>
          </div>

          {/* Quick search input */}
          <div className="relative w-full sm:w-48">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search paragraphs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-slate-200 placeholder-slate-600 focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Read progress summary ribbon */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-slate-950 rounded-xl p-3 border border-slate-800/80 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-indigo-400" />
            <div>
              <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Length
              </span>
              <span className="text-xs font-semibold text-slate-300">
                ~{readingTime} min read
              </span>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl p-3 border border-slate-800/80 flex items-center gap-2.5">
            <FileText className="w-4 h-4 text-indigo-400" />
            <div>
              <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Words
              </span>
              <span className="text-xs font-semibold text-slate-300">
                {totalWords} words
              </span>
            </div>
          </div>

          <div className="bg-slate-950 rounded-xl p-3 border border-slate-800/80 flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-indigo-400" />
            <div>
              <span className="block text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                Status
              </span>
              <span className="text-xs font-semibold text-indigo-400">
                {state.isPlaying 
                  ? `${Math.round(((state.currentParagraphIndex) / paragraphs.length) * 100)}% done`
                  : 'Ready'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main active interactive reading scroll zone */}
      <div className="flex-grow overflow-y-auto max-h-[460px] custom-scrollbar pr-1 py-4 flex flex-col gap-4">
        {paragraphs.length === 0 ? (
          <div className="flex-grow flex flex-col items-center justify-center text-center p-8">
            <div className="w-14 h-14 bg-slate-950 border border-slate-800 rounded-full flex items-center justify-center text-indigo-400 mb-4 animate-pulse">
              <Compass className="w-7 h-7" />
            </div>
            <h4 className="text-sm font-semibold text-slate-300">
              No Content Loaded
            </h4>
            <p className="text-xs text-slate-500 max-w-xs leading-normal mt-1.5 animate-pulse">
              Paste paragraphs, or record direct speech to activate the screen text-to-speech player.
            </p>
          </div>
        ) : (
          paragraphs.map((para, idx) => {
            const isParaActive = idx === state.currentParagraphIndex;
            
            return (
              <div
                key={idx}
                ref={isParaActive ? activeParagraphRef : null}
                onClick={() => onJumpToParagraph(idx)}
                className={`group relative p-4 rounded-xl border cursor-pointer hover:border-slate-700/80 transition-all ${
                  isParaActive
                    ? 'border-indigo-600/60 bg-indigo-500/5 shadow-lg'
                    : 'border-slate-800/40 bg-slate-950/40 hover:bg-slate-950/60'
                }`}
              >
                {/* Paragraph side anchor/jump tag bar */}
                <div
                  className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-xl transition-all ${
                    isParaActive
                      ? 'bg-indigo-500'
                      : 'bg-transparent group-hover:bg-slate-750'
                  }`}
                />

                {/* Paragraph Content block with karaoke words styling */}
                <p className="text-sm leading-relaxed text-slate-300 select-text pl-1.5">
                  {renderParagraphText(para, isParaActive)}
                </p>

                {/* Miniature hover indicator tag */}
                <div className="absolute right-3 top-2 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5">
                  <span className="text-[10px] font-mono font-medium text-slate-500">
                    {isParaActive ? 'Spoken paragraph' : 'Click to jump player'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Progress slider bar at footer */}
      {paragraphs.length > 0 && (
        <div className="border-t border-slate-800 pt-4 flex flex-col gap-2">
          <div className="flex justify-between items-center text-xs font-mono text-slate-500">
            <span>Progress Indicator</span>
            <span className="font-semibold text-slate-300">
              {state.currentParagraphIndex + 1} / {paragraphs.length} paragraphs
            </span>
          </div>
          <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-850">
            <div
              className="bg-indigo-650 h-full transition-all duration-300"
              style={{
                width: `${((state.currentParagraphIndex + 1) / paragraphs.length) * 100}%`
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

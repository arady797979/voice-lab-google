/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import mammoth from 'mammoth';

// Dynmically load pdf.js from CDN to ensure clean Vite builds and bypass worker bundle issues
const loadPDFJS = (): Promise<any> => {
  return new Promise((resolve, reject) => {
    // If already loaded, return it
    if ((window as any).pdfjsLib) {
      resolve((window as any).pdfjsLib);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.min.js';
    script.async = true;
    script.onload = () => {
      const pdfjsLib = (window as any).pdfjsLib;
      // Set worker source URL
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
      resolve(pdfjsLib);
    };
    script.onerror = (err) => {
      reject(new Error('Failed to load PDF parsing engine from CDN. Please check your internet connection.'));
    };
    document.head.appendChild(script);
  });
};

/**
 * Parses a pdf file byte array and extracts text
 */
export async function extractTextFromPDF(arrayBuffer: ArrayBuffer): Promise<string> {
  const pdfjsLib = await loadPDFJS();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
  const pdf = await loadingTask.promise;
  
  let fullText = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item: any) => item.str)
      .join(' ');
    fullText += pageText + '\n\n';
  }
  
  return fullText.trim();
}

/**
 * Parses a docx file byte array and extracts text using mammoth
 */
export async function extractTextFromDocx(arrayBuffer: ArrayBuffer): Promise<string> {
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value.trim();
}

/**
 * Splits extracted text into clear, semantic paragraphs, cleaning up empty noise.
 */
export function cleanAndSplitParagraphs(text: string): string[] {
  if (!text) return [];
  return text
    .split(/\n\s*\n+/) // split by empty lines or double returns
    .map(p => p.replace(/\s+/g, ' ').trim()) // clean up internal duplicate spaces
    .filter(p => p.length > 0);
}

/**
 * Estimate visual characteristics like reading speed (usually ~200 WPM)
 */
export function estimateReadingTime(wordCount: number): number {
  const WPM = 180; // slightly slower for natural spoken feel
  return Math.ceil(wordCount / WPM);
}

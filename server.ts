import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API logs / health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // POST endpoint to handle Google Translation API calls via Gemini
  app.post("/api/translate", async (req, res) => {
    const { text, sourceLang, targetLang } = req.body;

    if (!text || !targetLang) {
      return res.status(400).json({ error: "Text and targetLang are required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ 
        error: "Google translation API Key is missing. Please configure GEMINI_API_KEY in the Settings > Secrets tab of AI Studio." 
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      const langMap: { [key: string]: string } = {
        es: 'Spanish',
        fr: 'French',
        de: 'German',
        ja: 'Japanese',
        zh: 'Chinese (Simplified)',
        it: 'Italian',
        pt: 'Portuguese',
        en: 'English'
      };

      const targetLanguageName = langMap[targetLang] || targetLang;
      const sourceLanguageName = langMap[sourceLang] || 'English';

      const prompt = `You are an expert translator. Translate the following text from ${sourceLanguageName} into ${targetLanguageName}.
Ensure that paragraphs, punctuation, formatting, lines, and names are preserved exactly.
Do not add any introductory or explanatory text (e.g. "Sure, here's the translation:"), do not add surrounding chat quotation marks or code block wrappers.
Output ONLY the raw translated text.

TEXT TO TRANSLATE:
${text}`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      const resultText = response.text || "";
      res.json({ translatedText: resultText.trim() });
    } catch (err: any) {
      console.error("Translation server error:", err);
      res.status(500).json({ error: err.message || "An error occurred during secure server-side translation." });
    }
  });

  // POST endpoint to convert Text-To-Speech using Google Gemini TTS API and export as standard WAV
  app.post("/api/export-audio", async (req, res) => {
    const { text, voiceName } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: "No text provided for audio export." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ 
        error: "Google translation/TTS API Key is missing. Please configure GEMINI_API_KEY in the Settings > Secrets tab of AI Studio to enable high fidelity audio file exporting." 
      });
    }

    // Limit text size to prevent model output truncation or long response wait times
    const cleanText = text.trim().slice(0, 3000);
    const selectedVoice = voiceName || "Kore";

    try {
      const ai = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });

      console.log(`Generating Google Gemini high-fidelity TTS audio for voice: ${selectedVoice}`);
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-tts-preview",
        contents: [{ parts: [{ text: cleanText }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts;
      let base64Audio = "";
      if (parts) {
        for (const part of parts) {
          if (part.inlineData?.data) {
            base64Audio = part.inlineData.data;
            break;
          }
        }
      }

      if (!base64Audio) {
        throw new Error("Google Gemini TTS synthesis did not yield any audio parts.");
      }

      const rawPcm = Buffer.from(base64Audio, "base64");
      
      // Wrap raw PCM 24000Hz mono 16-bit to compatible WAV format
      const wavHeader = Buffer.alloc(44);
      wavHeader.write("RIFF", 0);
      wavHeader.writeUInt32LE(36 + rawPcm.length, 4);
      wavHeader.write("WAVE", 8);
      wavHeader.write("fmt ", 12);
      wavHeader.writeUInt32LE(16, 16);
      wavHeader.writeUInt16LE(1, 20); // Audio format PCM
      wavHeader.writeUInt16LE(1, 22); // Mono (1 channel)
      wavHeader.writeUInt32LE(24000, 24); // Sample rate 24000Hz
      wavHeader.writeUInt32LE(24000 * 2, 28); // Byte rate
      wavHeader.writeUInt16LE(2, 32); // Block align
      wavHeader.writeUInt16LE(16, 34); // Bits per sample
      wavHeader.write("data", 36);
      wavHeader.writeUInt32LE(rawPcm.length, 40);

      const wavBuffer = Buffer.concat([wavHeader, rawPcm]);
      
      res.setHeader("Content-Type", "audio/wav");
      res.setHeader("Content-Disposition", `attachment; filename="voice_reader_speech.wav"`);
      res.send(wavBuffer);
    } catch (err: any) {
      console.error("Audio generation export error:", err);
      res.status(500).json({ error: err.message || "An error occurred during Google TTS audio generation." });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

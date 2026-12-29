import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "2mb" }));

// Shared Gemini client for text, chat, and structured JSON tasks
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta Gemini client for TTS / audio models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set(["Puck", "Charon", "Kore", "Fenrir", "Zephyr"]);

function extractApiError(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = anyErr?.message || "সার্ভারে একটি অপ্রত্যাশিত সমস্যা হয়েছে।";
  const status = anyErr?.status || anyErr?.statusCode || 500;

  if (rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("PERMISSION_DENIED") || status === 403) {
    return {
      status: 403,
      message: "API কী সঠিক নয় বা অনুমতি নেই। অনুগ্রহ করে Settings > Secrets প্যানেলে API কী পরীক্ষা করুন।",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message: "এই মুহূর্তে অনুরোধের সীমা সাময়িকভাবে পূর্ণ হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।",
    };
  }
  return { status: status >= 400 && status < 600 ? status : 500, message: rawMessage };
}

function getString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, app: "Smiling Kuro Studio" });
});

// Bangla Text-to-Speech (single-speaker and multi-speaker dialogue)
app.post("/api/tts", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "সার্ভারে GEMINI_API_KEY কনফিগার করা নেই।" });
      return;
    }

    const mode = req.body?.mode === "dialogue" ? "dialogue" : "single";
    const text = getString(req.body?.text, 12000);
    const voiceInput = getString(req.body?.voice, 40);
    const voice = ALLOWED_VOICES.has(voiceInput) ? voiceInput : "Kore";
    const style = getString(req.body?.style, 300) || "Natural, clear, expressive standard Bengali (Bangla) narration";
    const useFlashQuality = Boolean(req.body?.expressive);

    if (!text) {
      res.status(400).json({ error: "অনুগ্রহ করে বাংলা টেক্সট লিখুন।" });
      return;
    }

    if (mode === "dialogue") {
      const speakerAName = getString(req.body?.speakerA?.name, 40) || "রাফি";
      const speakerAVoiceRaw = getString(req.body?.speakerA?.voice, 40);
      const speakerAVoice = ALLOWED_VOICES.has(speakerAVoiceRaw) ? speakerAVoiceRaw : "Puck";
      const speakerAStyle = getString(req.body?.speakerA?.style, 200) || "Friendly, enthusiastic Bengali podcast host";

      const speakerBName = getString(req.body?.speakerB?.name, 40) || "নওশীন";
      const speakerBVoiceRaw = getString(req.body?.speakerB?.voice, 40);
      const speakerBVoice = ALLOWED_VOICES.has(speakerBVoiceRaw) ? speakerBVoiceRaw : "Kore";
      const speakerBStyle = getString(req.body?.speakerB?.style, 200) || "Warm, articulate Bengali co-host";

      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      const inputBlocks = lines.map((line, index) => {
        const colonIdx = line.indexOf(":");
        const banglaColonIdx = line.indexOf("ঃ");
        const splitIdx = colonIdx > 0 && colonIdx < 32 ? colonIdx : banglaColonIdx > 0 && banglaColonIdx < 32 ? banglaColonIdx : -1;

        let speaker = index % 2 === 0 ? speakerAName : speakerBName;
        let spokenText = line;
        if (splitIdx > 0) {
          const candidate = line.slice(0, splitIdx).trim();
          const rest = line.slice(splitIdx + 1).trim();
          if (rest) {
            spokenText = rest;
            if (candidate.toLowerCase() === speakerBName.toLowerCase()) {
              speaker = speakerBName;
            } else if (candidate.toLowerCase() === speakerAName.toLowerCase()) {
              speaker = speakerAName;
            }
          }
        }

        return {
          type: "text" as const,
          text: `${speaker}: ${spokenText}`,
          annotations: [
            {
              type: "speech_metadata" as const,
              speaker,
              style: speaker === speakerAName ? speakerAStyle : speakerBStyle,
            },
          ],
        };
      });

      if (inputBlocks.length === 0) {
        res.status(400).json({ error: "সংলাপের জন্য অন্তত একটি লাইন লিখুন।" });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.8-flash-tts",
        input: inputBlocks,
        response_format: { type: "audio" },
        generation_config: {
          speech_config: {
            speakers: [
              { speaker: speakerAName, voice: speakerAVoice },
              { speaker: speakerBName, voice: speakerBVoice },
            ],
          },
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "অডিও তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।" });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
        model: "gemini-3.8-flash-tts",
        mode: "dialogue",
      });
      return;
    }

    const modelName = useFlashQuality ? "gemini-3.8-flash-tts" : "gemini-3.8-flash-lite-tts";
    const fullStyle = `${style}. Speak accurately and naturally in Bengali (Bangla).`;

    let interaction;
    try {
      interaction = await audioAi.interactions.create({
        model: modelName,
        input: [
          {
            type: "text",
            text,
            annotations: [
              {
                type: "speech_metadata",
                style: fullStyle,
              },
            ],
          },
        ],
        response_format: { type: "audio" },
        generation_config: {
          speech_config: [
            {
              language: "bn-BD",
              voice,
            },
          ],
        },
        store: false,
      });
    } catch (innerErr: unknown) {
      const msg = innerErr instanceof Error ? innerErr.message : String(innerErr);
      if (msg.toLowerCase().includes("language") || msg.toLowerCase().includes("bn-bd")) {
        interaction = await audioAi.interactions.create({
          model: modelName,
          input: [
            {
              type: "text",
              text,
              annotations: [
                {
                  type: "speech_metadata",
                  style: fullStyle,
                },
              ],
            },
          ],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [
              {
                voice,
              },
            ],
          },
          store: false,
        });
      } else {
        throw innerErr;
      }
    }

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: "ভয়েস অডিও পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।" });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type || "audio/wav",
      model: modelName,
      mode: "single",
    });
  } catch (err) {
    console.error("TTS API error:", err);
    const { status, message } = extractApiError(err);
    res.status(status).json({ error: message });
  }
});

// Kuro AI Chatbot + Text-to-Animation Scene Planner
app.post("/api/chat", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({ error: "সার্ভারে GEMINI_API_KEY কনফিগার করা নেই।" });
      return;
    }

    const mode = req.body?.mode === "video-scenes" ? "video-scenes" : "assistant";

    if (mode === "video-scenes") {
      const prompt = getString(req.body?.prompt, 4000);
      if (!prompt) {
        res.status(400).json({ error: "দৃশ্য তৈরির জন্য একটি বিষয় বা স্ক্রিপ্ট লিখুন।" });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `নিচের বাংলা বিষয় বা স্ক্রিপ্টটিকে ৩ থেকে ৬টি আকর্ষণীয় ও সংক্ষিপ্ত অ্যানিমেশন ভিডিও দৃশ্যে (scene) ভাগ করো:\n\n${prompt}`,
        system_instruction:
          "You are a creative Bengali video director for Smiling Kuro Studio. Output strictly valid JSON matching the requested schema. Every heading and caption must be crisp, emotional, natural Bengali text suitable for kinetic typography animation.",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string", description: "Short Bengali title for the video." },
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    heading: { type: "string", description: "Short 2-5 word Bengali title for the scene." },
                    caption: { type: "string", description: "Natural 1-2 sentence Bengali narration caption." },
                    durationSec: { type: "integer", description: "Suggested duration in seconds between 3 and 10." },
                  },
                  required: ["heading", "caption", "durationSec"],
                },
              },
            },
            required: ["title", "scenes"],
          },
        },
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const raw = interaction.output_text?.trim() || "{}";
      const parsed = JSON.parse(raw);
      res.json({ result: parsed });
      return;
    }

    const rawMessages: unknown[] = Array.isArray(req.body?.messages) ? req.body.messages.slice(-14) : [];
    const safeMessages = rawMessages
      .filter(
        (m: unknown): m is { role?: unknown; text: string } =>
          typeof m === "object" && m !== null && typeof (m as { text?: unknown }).text === "string"
      )
      .map((m: { role?: unknown; text: string }) => ({
        role: m.role === "assistant" ? "assistant" : "user",
        text: getString(m.text, 4000),
      }))
      .filter((m: { role: string; text: string }) => m.text.length > 0);

    if (safeMessages.length === 0) {
      res.status(400).json({ error: "অনুগ্রহ করে একটি বার্তা লিখুন।" });
      return;
    }

    const inputSteps = safeMessages.map((msg: { role: string; text: string }) =>
      msg.role === "user"
        ? {
            type: "user_input" as const,
            content: [{ type: "text" as const, text: msg.text }],
          }
        : {
            type: "model_output" as const,
            content: [{ type: "text" as const, text: msg.text }],
          }
    );

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: inputSteps,
      system_instruction:
        "তুমি 'কুরো এআই' (Kuro AI), Smiling Kuro Studio-এর বন্ধুত্বপূর্ণ বাংলা সৃজনশীল সহকারী। তুমি ব্যবহারকারীদের বাংলা টেক্সট-টু-স্পিচ স্ক্রিপ্ট, গল্প, কবিতা, পডকাস্ট সংলাপ (রাফি: ... / নওশীন: ... ফরম্যাটে), সংবাদ পাঠ, ইউটিউব ভয়েসওভার ও অ্যানিমেশন ভিডিওর আইডিয়া লিখতে সাহায্য করো। সবসময় সহজ, শুদ্ধ, আন্তরিক ও সুন্দর বাংলায় উত্তর দাও। ব্যবহারকারী যখন কোনো স্ক্রিপ্ট বা গল্প চাইবে, তখন সরাসরি ভয়েসে পড়ার উপযোগী পরিষ্কার বাংলা টেক্সট লিখবে যেন তারা এক ক্লিকে ভয়েস বা ভিডিওতে পাঠাতে পারে। উত্তর সংক্ষিপ্ত ও কাজের রাখো।",
      generation_config: {
        thinking_level: "low",
      },
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      res.status(502).json({ error: "এআই থেকে কোনো উত্তর পাওয়া যায়নি।" });
      return;
    }

    res.json({ reply });
  } catch (err) {
    console.error("Chat API error:", err);
    const { status, message } = extractApiError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`Smiling Kuro Studio running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

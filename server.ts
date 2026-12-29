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
      const prompt = getString(req.body?.prompt, 6000);
      if (!prompt) {
        res.status(400).json({ error: "দৃশ্য তৈরির জন্য একটি বিষয় বা স্ক্রিপ্ট লিখুন।" });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: `নিচের বাংলা গল্প/নাটক/স্ক্রিপ্টটি প্রথম থেকে শেষ পর্যন্ত অত্যন্ত মনোযোগ দিয়ে পড়ো। বুঝে নাও কোথায় কোন ঘটনা ঘটছে, কোন লাইনটি পরিবেশ বা মঞ্চ-নির্দেশনা (stage direction) আর কোনটি চরিত্রের সংলাপ বা বর্ণনা (narration)। সেই অনুযায়ী শুরু থেকে শেষ পর্যন্ত একটি সম্পূর্ণ, জীবন্ত ও ধারাবাহিক ২ডি কার্টুন অ্যানিমেশন পরিকল্পনা JSON আকারে তৈরি করো:\n\n${prompt}`,
        system_instruction:
          "You are a master 2D cartoon animation director for Smiling Kuro Studio. Output strictly valid JSON matching the schema.\n" +
          "CORE RULES:\n" +
          "1) READ THE ENTIRE SCRIPT FIRST. Never break tiny stage directions like 'রাত।' or 'ফ্ল্যাটের দরজা।' into pointless 3-second filler scenes! Instead, absorb scene headers & stage directions (time, place, weather, actions, sound cues) into the RIGHT scene's environmentSpec, mood, props, cameraShot, and visualNote.\n" +
          "2) Build a tight, well-paced sequence of 3 to 9 meaningful animation scenes covering the entire script accurately from start to finish.\n" +
          "3) TRACK LOCATION PER SCENE: Do NOT stamp one location across the whole video! If scene 1 is at a flat/apartment doorway ('doorway'), scene 2 is inside the living room ('home'), scene 3 is a bedroom ('bedroom'), scene 4 is a kitchen ('kitchen'), scene 5 is a rainy street ('street'), and scene 6 is a hospital ('hospital') — set each scene's environment accurately to where THAT specific moment takes place.\n" +
          "4) Available environments: office, cafe, home, doorway, bedroom, kitchen, park, classroom, street, studio, village, beach, hospital, library.\n" +
          "5) For every scene set environmentSpec:\n" +
          "   - base: exact environment for THIS scene\n" +
          "   - label: short natural Bengali setting label (e.g. 'রাতের ফ্ল্যাটের দরজা', 'বৃষ্টির শহরের রাস্তা', 'বসার ঘর')\n" +
          "   - timeOfDay: 'day' | 'morning' | 'evening' | 'sunset' | 'night'\n" +
          "   - weather: 'clear' | 'rain' | 'cloudy'\n" +
          "   - mood: 'normal' | 'happy' | 'sad' | 'tense' | 'mystery' (match emotional tone of the moment!)\n" +
          "   - seating: 'seated' only when sitting around desk/table/sofa/bed/cafe/office/classroom/studio, 'standing' at doorway, street, park, village, beach, hospital corridor, walking or confronting.\n" +
          "   - wallColor: hex fitting the scene & timeOfDay; accentColor: hex fitting lights/mood\n" +
          "   - props: relevant items strictly from ['laptop', 'books', 'teacup', 'moon', 'stars', 'sun', 'cloud', 'rain', 'lamp', 'clock', 'plant', 'boat', 'river', 'mountain', 'umbrella', 'flowers', 'board', 'mic', 'bed', 'door', 'sofa', 'fan']\n" +
          "6) Extract EVERY distinct character mentioned in the script (up to 6) with exact Bengali names, gender, varied hairStyle, hasMustache, distinct flat-cel shirtColor hex, natural South Asian skinTone hex, and distinct fitting Gemini voice ('Charon', 'Puck', 'Kore', 'Fenrir', 'Zephyr').\n" +
          "7) SPEECH & NARRATION: For each scene:\n" +
          "   - speechType: 'dialogue' when a specific character speaks, or 'narration' when it describes atmosphere/action without a character speaking.\n" +
          "   - caption: concise natural Bengali line shown on screen (for dialogue include ONLY the spoken words or 'নাম: কথা', never raw bracketed stage directions).\n" +
          "   - spokenText: clean natural Bengali text ready to be spoken aloud by TTS (strip speaker name prefixes, colons, parentheses, asterisks, and raw stage directions so it sounds smooth and natural!).\n" +
          "   - cameraShot: 'wide' (establish location/group), 'medium' (conversation), or 'closeup' (emotional/dramatic line).\n" +
          "   - action: 'talking' | 'pointing' | 'happy' | 'surprised' | 'thinking' | 'worried' | 'sad'.\n" +
          "   - visualNote: brief Bengali note explaining what happens visually in this scene (1 short sentence).\n" +
          "   - speakerId: character id speaking (or '' for narration, though still list visible characters in presentCharacterIds).",
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: { type: "string", description: "Short Bengali title for the animation." },
              directorSummary: {
                type: "string",
                description: "1-2 short Bengali sentences summarizing how the script was understood and animated.",
              },
              defaultEnvironment: {
                type: "string",
                enum: [
                  "office",
                  "cafe",
                  "home",
                  "doorway",
                  "bedroom",
                  "kitchen",
                  "park",
                  "classroom",
                  "street",
                  "studio",
                  "village",
                  "beach",
                  "hospital",
                  "library",
                ],
              },
              characters: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    name: { type: "string" },
                    gender: { type: "string", enum: ["male", "female"] },
                    hairStyle: {
                      type: "string",
                      enum: ["swept", "curly", "bald", "short", "long", "bun"],
                    },
                    hasMustache: { type: "boolean" },
                    shirtColor: { type: "string" },
                    skinTone: { type: "string" },
                    voice: {
                      type: "string",
                      enum: ["Charon", "Puck", "Kore", "Fenrir", "Zephyr"],
                    },
                  },
                  required: ["id", "name", "gender", "hairStyle", "hasMustache", "shirtColor", "skinTone", "voice"],
                },
              },
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    heading: { type: "string" },
                    caption: { type: "string" },
                    spokenText: { type: "string" },
                    speechType: { type: "string", enum: ["dialogue", "narration"] },
                    cameraShot: { type: "string", enum: ["wide", "medium", "closeup"] },
                    visualNote: { type: "string" },
                    durationSec: { type: "integer" },
                    environment: {
                      type: "string",
                      enum: [
                        "office",
                        "cafe",
                        "home",
                        "doorway",
                        "bedroom",
                        "kitchen",
                        "park",
                        "classroom",
                        "street",
                        "studio",
                        "village",
                        "beach",
                        "hospital",
                        "library",
                      ],
                    },
                    environmentSpec: {
                      type: "object",
                      properties: {
                        base: {
                          type: "string",
                          enum: [
                            "office",
                            "cafe",
                            "home",
                            "doorway",
                            "bedroom",
                            "kitchen",
                            "park",
                            "classroom",
                            "street",
                            "studio",
                            "village",
                            "beach",
                            "hospital",
                            "library",
                          ],
                        },
                        label: { type: "string" },
                        timeOfDay: {
                          type: "string",
                          enum: ["day", "morning", "evening", "sunset", "night"],
                        },
                        weather: {
                          type: "string",
                          enum: ["clear", "rain", "cloudy"],
                        },
                        mood: {
                          type: "string",
                          enum: ["normal", "happy", "sad", "tense", "mystery"],
                        },
                        wallColor: { type: "string" },
                        accentColor: { type: "string" },
                        seating: {
                          type: "string",
                          enum: ["seated", "standing"],
                        },
                        props: {
                          type: "array",
                          items: { type: "string" },
                        },
                      },
                      required: [
                        "base",
                        "label",
                        "timeOfDay",
                        "weather",
                        "mood",
                        "wallColor",
                        "accentColor",
                        "seating",
                        "props",
                      ],
                    },
                    speakerId: { type: "string" },
                    action: {
                      type: "string",
                      enum: ["talking", "pointing", "happy", "surprised", "thinking", "worried", "sad"],
                    },
                    presentCharacterIds: {
                      type: "array",
                      items: { type: "string" },
                    },
                  },
                  required: [
                    "heading",
                    "caption",
                    "spokenText",
                    "speechType",
                    "cameraShot",
                    "visualNote",
                    "durationSec",
                    "environment",
                    "environmentSpec",
                    "speakerId",
                    "action",
                    "presentCharacterIds",
                  ],
                },
              },
            },
            required: ["title", "directorSummary", "defaultEnvironment", "characters", "scenes"],
          },
        },
        generation_config: {
          thinking_level: "medium",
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

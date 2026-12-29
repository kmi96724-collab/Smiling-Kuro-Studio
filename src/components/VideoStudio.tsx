import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  CheckCircle2,
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Volume2,
} from "lucide-react";
import {
  ASSETS,
  VOICE_PRESETS,
  type CartoonAction,
  type CartoonCharacter,
  type CartoonEnvironment,
  type CartoonEnvironmentSpec,
  type GeminiVoiceName,
  type VideoAnimationId,
  type VideoAspect,
  type VideoScene,
  type VideoThemeId,
} from "../types";
import {
  base64ToBlob,
  concatAudioBlobsToWav,
  downloadBlob,
  extractAudioEnvelope,
  formatDuration,
  makeId,
  sanitizeFilename,
  shareMediaFile,
} from "../lib/audio";
import {
  detectEnvironmentSpecFromText,
  drawCartoonFrame,
  getDefaultCartoonData,
} from "../lib/cartoonRenderer";

interface VideoStudioProps {
  scriptSeedText: string;
  attachedAudioUrl: string;
  attachedAudioBlob?: Blob | null;
  attachedAudioTitle: string;
  attachedAudioDuration: number;
  initialProject?: {
    title: string;
    aspect: VideoAspect;
    theme: VideoThemeId;
    animation: VideoAnimationId;
    scenes: VideoScene[];
    characters?: CartoonCharacter[];
  } | null;
  onSaveProject: (
    title: string,
    aspect: VideoAspect,
    theme: VideoThemeId,
    animation: VideoAnimationId,
    scenes: VideoScene[],
    characters: CartoonCharacter[]
  ) => void;
  onNotify: (msg: string, tone?: "info" | "success" | "error") => void;
}

const ASPECT_DIMS: Record<VideoAspect, { w: number; h: number; label: string }> = {
  "16:9": { w: 1280, h: 720, label: "ইউটিউব 16:9" },
  "9:16": { w: 720, h: 1280, label: "রিলস / শর্টস 9:16" },
  "1:1": { w: 960, h: 960, label: "স্কয়ার 1:1" },
};

const THEMES: Array<{ id: VideoThemeId; label: string }> = [
  { id: "cartoon", label: "২ডি কার্টুন" },
  { id: "aurora", label: "অরোরা" },
  { id: "starlight", label: "রাতের আকাশ" },
  { id: "wave", label: "ওয়েভ" },
  { id: "minimal", label: "মিনিমাল" },
];

const SHIRT_PALETTE = ["#8CB7E8", "#2E8B57", "#DCE3EA", "#6C768F", "#E07A5F", "#8A7DB8", "#E6B84C"];

function cleanSpokenLine(scene: VideoScene): string {
  const base = (scene.spokenText || scene.caption || "").trim();
  const stripped = base
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\*[^*]*\*/g, " ")
    .trim();
  const colonIdx = stripped.indexOf(":");
  const bColonIdx = stripped.indexOf("ঃ");
  const splitIdx =
    colonIdx > 0 && colonIdx < 28
      ? colonIdx
      : bColonIdx > 0 && bColonIdx < 28
      ? bColonIdx
      : -1;
  if (splitIdx > 0) {
    const rest = stripped.slice(splitIdx + 1).trim();
    if (rest) return rest;
  }
  return stripped;
}

function toBanglaDigits(num: number): string {
  const map = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return String(num).replace(/\d/g, (d) => map[Number(d)] || d);
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function getVoiceForScene(
  scene: VideoScene,
  characters: CartoonCharacter[]
): { voice: GeminiVoiceName; style: string } {
  if (scene.speechType === "narration") {
    return {
      voice: "Charon",
      style: "Deep, expressive, cinematic Bengali story narrator",
    };
  }
  const idx = Math.max(
    0,
    characters.findIndex((c) => c.id === scene.speakerId)
  );
  const ch = characters[idx] || characters[0];
  const fallbackVoice: GeminiVoiceName =
    ch?.gender === "female"
      ? idx % 2 === 0
        ? "Kore"
        : "Zephyr"
      : (["Puck", "Charon", "Fenrir"] as GeminiVoiceName[])[idx % 3];
  const voice = ch?.voice || fallbackVoice;
  const preset = VOICE_PRESETS.find((v) => v.voice === voice);
  const tone =
    scene.action === "happy"
      ? "warm and cheerful"
      : scene.action === "worried"
      ? "anxious, tense, slightly breathless"
      : scene.action === "sad"
      ? "soft, emotional, melancholic"
      : scene.action === "surprised"
      ? "curious and surprised"
      : scene.action === "pointing"
      ? "confident and assertive"
      : scene.action === "thinking"
      ? "thoughtful and calm"
      : "natural conversational";
  return {
    voice,
    style: `${preset?.defaultStyle || "Clear Bengali cartoon character voice"}. Tone: ${tone}`,
  };
}

export const VideoStudio: React.FC<VideoStudioProps> = ({
  scriptSeedText,
  attachedAudioUrl,
  attachedAudioBlob = null,
  attachedAudioTitle,
  attachedAudioDuration,
  initialProject,
  onSaveProject,
  onNotify,
}) => {
  const defaultCartoon = useMemo(() => getDefaultCartoonData(), []);

  const [title, setTitle] = useState(initialProject?.title || defaultCartoon.title);
  const [directorSummary, setDirectorSummary] = useState("");
  const [aspect, setAspect] = useState<VideoAspect>(initialProject?.aspect || "16:9");
  const [theme, setTheme] = useState<VideoThemeId>(initialProject?.theme || "cartoon");
  const [animation] = useState<VideoAnimationId>(initialProject?.animation || "fade-up");
  const [useAudioTrack, setUseAudioTrack] = useState(Boolean(attachedAudioUrl));

  const [characters, setCharacters] = useState<CartoonCharacter[]>(
    initialProject?.characters && initialProject.characters.length > 0
      ? initialProject.characters
      : defaultCartoon.characters
  );
  const [scenes, setScenes] = useState<VideoScene[]>(
    initialProject?.scenes && initialProject.scenes.length > 0
      ? initialProject.scenes
      : defaultCartoon.scenes
  );
  const [scriptText, setScriptText] = useState(scriptSeedText || "");

  // Unified AI directing + voice-sync status
  const [buildPhase, setBuildPhase] = useState<"idle" | "planning" | "voicing">("idle");
  const [buildStatusText, setBuildStatusText] = useState("");

  // Synced per-scene multi-voice master audio
  const [syncedAudioBlob, setSyncedAudioBlob] = useState<Blob | null>(null);
  const [syncedAudioUrl, setSyncedAudioUrl] = useState("");
  const [syncedAudioDuration, setSyncedAudioDuration] = useState(0);
  const [syncedEnvelope, setSyncedEnvelope] = useState<number[]>([]);
  const [preferSyncedAudio, setPreferSyncedAudio] = useState(true);

  // Decoded envelope & real duration for attached Voice Studio audio
  const [attachedEnvelope, setAttachedEnvelope] = useState<number[]>([]);
  const [attachedRealDuration, setAttachedRealDuration] = useState(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);
  const [exportedUrl, setExportedUrl] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const auroraImgRef = useRef<HTMLImageElement | null>(null);
  const starlightImgRef = useRef<HTMLImageElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const playStartWallRef = useRef(0);
  const playOffsetRef = useRef(0);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const loadImg = (src: string, target: React.MutableRefObject<HTMLImageElement | null>) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        target.current = img;
      };
      img.src = src;
    };
    loadImg(ASSETS.auroraBg, auroraImgRef);
    loadImg(ASSETS.starlightBg, starlightImgRef);
    loadImg(ASSETS.logo, logoImgRef);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!attachedAudioBlob) {
      setAttachedEnvelope([]);
      setAttachedRealDuration(0);
      return;
    }
    extractAudioEnvelope(attachedAudioBlob, 30)
      .then(({ duration, envelope }) => {
        if (!cancelled) {
          setAttachedRealDuration(duration);
          setAttachedEnvelope(envelope);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAttachedEnvelope([]);
          setAttachedRealDuration(attachedAudioDuration || 0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [attachedAudioBlob, attachedAudioDuration]);

  useEffect(() => {
    if (attachedAudioUrl && !syncedAudioUrl) {
      setUseAudioTrack(true);
      setPreferSyncedAudio(false);
    }
  }, [attachedAudioUrl, syncedAudioUrl]);

  useEffect(() => {
    if (initialProject) {
      setTitle(initialProject.title);
      setAspect(initialProject.aspect);
      setTheme(initialProject.theme);
      setScenes(initialProject.scenes);
      if (initialProject.characters && initialProject.characters.length > 0) {
        setCharacters(initialProject.characters);
      }
      setDirectorSummary("");
      setSyncedAudioBlob(null);
      setSyncedAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return "";
      });
      setSyncedAudioDuration(0);
      setSyncedEnvelope([]);
      setCurrentTime(0);
      setIsPlaying(false);
    }
  }, [initialProject]);

  useEffect(() => {
    return () => {
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
    };
  }, [exportedUrl]);

  useEffect(() => {
    return () => {
      if (syncedAudioUrl) URL.revokeObjectURL(syncedAudioUrl);
    };
  }, [syncedAudioUrl]);

  const hasSynced = Boolean(syncedAudioBlob && syncedAudioUrl && syncedAudioDuration > 0.2);
  const hasAttached = Boolean(attachedAudioUrl && (attachedAudioBlob || attachedAudioDuration > 0));
  const usingSynced = useAudioTrack && hasSynced && (preferSyncedAudio || !hasAttached);
  const usingAttached = useAudioTrack && !usingSynced && hasAttached;

  const activeAudioUrl = usingSynced ? syncedAudioUrl : usingAttached ? attachedAudioUrl : "";
  const activeAudioBlob = usingSynced ? syncedAudioBlob : usingAttached ? attachedAudioBlob : null;
  const activeAudioDuration = usingSynced
    ? syncedAudioDuration
    : usingAttached
    ? attachedRealDuration || attachedAudioDuration
    : 0;
  const activeEnvelope = usingSynced ? syncedEnvelope : usingAttached ? attachedEnvelope : [];
  const hasRealAudio = Boolean(useAudioTrack && activeAudioUrl && activeAudioDuration > 0.2);

  const hasExactSceneTimestamps = useMemo(() => {
    if (!usingSynced || scenes.length === 0) return false;
    return scenes.every(
      (sc) =>
        typeof sc.startSec === "number" &&
        typeof sc.endSec === "number" &&
        Number.isFinite(sc.startSec) &&
        Number.isFinite(sc.endSec) &&
        sc.endSec > sc.startSec
    );
  }, [usingSynced, scenes]);

  const totalSceneDuration = useMemo(
    () => Math.max(1, scenes.reduce((sum, s) => sum + Math.max(1.5, s.durationSec), 0)),
    [scenes]
  );

  const totalDuration = useMemo(() => {
    if (hasRealAudio && activeAudioDuration > 0.2) return activeAudioDuration;
    return totalSceneDuration;
  }, [hasRealAudio, activeAudioDuration, totalSceneDuration]);

  // Precompute display start times per scene for clickable storyboard rows
  const sceneTimeline = useMemo(() => {
    const out: Array<{ id: string; startSec: number; endSec: number }> = [];
    if (hasExactSceneTimestamps) {
      scenes.forEach((sc) => {
        out.push({ id: sc.id, startSec: sc.startSec ?? 0, endSec: sc.endSec ?? sc.durationSec });
      });
    } else {
      const scale = totalDuration / totalSceneDuration;
      let cursor = 0;
      scenes.forEach((sc) => {
        const dur = Math.max(0.8, sc.durationSec * scale);
        out.push({ id: sc.id, startSec: cursor, endSec: cursor + dur });
        cursor += dur;
      });
    }
    return out;
  }, [hasExactSceneTimestamps, scenes, totalDuration, totalSceneDuration]);

  const activeSceneIndex = useMemo(() => {
    const idx = sceneTimeline.findIndex((seg) => currentTime < seg.endSec);
    return idx >= 0 ? idx : Math.max(0, scenes.length - 1);
  }, [currentTime, sceneTimeline, scenes.length]);

  const drawFrame = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number, playingFlag: boolean) => {
      const clampedT = Math.max(0, Math.min(totalDuration, timeSec));

      let activeScene = scenes[scenes.length - 1] || defaultCartoon.scenes[0];
      let localTime = 0;
      let localDur = Math.max(1.5, activeScene.durationSec);

      for (let i = 0; i < sceneTimeline.length; i++) {
        const seg = sceneTimeline[i];
        if (clampedT < seg.endSec || i === sceneTimeline.length - 1) {
          activeScene = scenes[i] || activeScene;
          localTime = Math.max(0, clampedT - seg.startSec);
          localDur = Math.max(0.5, seg.endSec - seg.startSec);
          break;
        }
      }

      let speechAmplitude = 0;
      if (hasRealAudio && activeEnvelope.length > 0) {
        const envIdx = Math.min(activeEnvelope.length - 1, Math.max(0, Math.floor(clampedT * 30)));
        speechAmplitude = activeEnvelope[envIdx] || 0;
      }

      if (theme === "cartoon") {
        drawCartoonFrame(ctx, w, h, {
          scene: activeScene,
          characters,
          t: clampedT,
          localTime,
          localDur,
          totalProgress: totalDuration > 0 ? clampedT / totalDuration : 0,
          speechAmplitude,
          hasRealAudio,
          isPlaying: playingFlag,
          animation,
          logoImg: logoImgRef.current,
        });
        return;
      }

      // Non-cartoon atmospheric themes
      ctx.fillStyle = "#070D17";
      ctx.fillRect(0, 0, w, h);

      const drawCover = (img: HTMLImageElement, zoom = 1.04) => {
        const iw = img.naturalWidth || 16;
        const ih = img.naturalHeight || 9;
        const scale = Math.max(w / iw, h / ih) * (zoom + 0.03 * Math.sin(clampedT * 0.4));
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      };

      if (theme === "aurora" && auroraImgRef.current) {
        drawCover(auroraImgRef.current);
        ctx.fillStyle = "rgba(7, 13, 23, 0.52)";
        ctx.fillRect(0, 0, w, h);
      } else if (theme === "starlight" && starlightImgRef.current) {
        drawCover(starlightImgRef.current);
        ctx.fillStyle = "rgba(7, 13, 23, 0.5)";
        ctx.fillRect(0, 0, w, h);
      } else if (theme === "wave") {
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
        grad.addColorStop(0, "#0F294A");
        grad.addColorStop(1, "#050A14");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      } else {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, "#0A1424");
        grad.addColorStop(1, "#060B14");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      const alpha = Math.min(1, localTime / 0.35, Math.max(0, (localDur - localTime) / 0.3));
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const headingSize = Math.round(Math.min(w, h) * 0.036);
      ctx.font = `600 ${headingSize}px "Hind Siliguri", sans-serif`;
      ctx.fillStyle = "#7DD3FC";
      ctx.fillText(activeScene.heading, w / 2, h * 0.34);

      const captionSize = Math.round(Math.min(w, h) * (aspect === "9:16" ? 0.056 : 0.05));
      ctx.font = `700 ${captionSize}px "Hind Siliguri", sans-serif`;
      ctx.fillStyle = "#FFFFFF";
      const lines = wrapTextLines(ctx, activeScene.caption, w * 0.78);
      const lineH = captionSize * 1.48;
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, w / 2, h * 0.52 - ((lines.length - 1) * lineH) / 2 + idx * lineH);
      });
      ctx.restore();

      const progressRatio = totalDuration > 0 ? clampedT / totalDuration : 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(42, h - 38, w - 84, 4);
      ctx.fillStyle = "#38BDF8";
      ctx.fillRect(42, h - 38, Math.max(6, (w - 84) * progressRatio), 4);
    },
    [animation, aspect, characters, defaultCartoon.scenes, hasRealAudio, activeEnvelope, sceneTimeline, scenes, theme, totalDuration]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = ASPECT_DIMS[aspect];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx || isPlaying || isExporting) return;
    drawFrame(ctx, w, h, currentTime, false);
  }, [aspect, currentTime, drawFrame, isExporting, isPlaying]);

  useEffect(() => {
    if (!isPlaying || isExporting) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = ASPECT_DIMS[aspect];
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const tick = () => {
      const audioEl = previewAudioRef.current;
      const elapsed =
        hasRealAudio && audioEl && !audioEl.paused && Number.isFinite(audioEl.currentTime)
          ? audioEl.currentTime
          : playOffsetRef.current + (performance.now() - playStartWallRef.current) / 1000;

      if (elapsed >= totalDuration) {
        setCurrentTime(totalDuration);
        setIsPlaying(false);
        drawFrame(ctx, w, h, totalDuration, false);
        audioEl?.pause();
        return;
      }

      setCurrentTime(elapsed);
      drawFrame(ctx, w, h, elapsed, true);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [aspect, drawFrame, hasRealAudio, isExporting, isPlaying, totalDuration]);

  const resetPreview = useCallback(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    playOffsetRef.current = 0;
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
  }, []);

  const togglePlay = async () => {
    if (isExporting) return;
    if (isPlaying) {
      setIsPlaying(false);
      previewAudioRef.current?.pause();
    } else {
      const startAt = currentTime >= totalDuration - 0.12 ? 0 : currentTime;
      setCurrentTime(startAt);
      playOffsetRef.current = startAt;
      playStartWallRef.current = performance.now();
      if (hasRealAudio && previewAudioRef.current) {
        previewAudioRef.current.currentTime = startAt;
        try {
          await previewAudioRef.current.play();
        } catch {
          // ignore autoplay restriction
        }
      }
      setIsPlaying(true);
    }
  };

  const handleScrub = (nextTime: number) => {
    const clamped = Math.max(0, Math.min(totalDuration, nextTime));
    setCurrentTime(clamped);
    playOffsetRef.current = clamped;
    playStartWallRef.current = performance.now();
    if (previewAudioRef.current && hasRealAudio) {
      previewAudioRef.current.currentTime = clamped;
    }
  };

  // Helper to synthesize synced voiceover track for a planned scene list & character cast
  const synthesizeVoicesForPlan = useCallback(
    async (planScenes: VideoScene[], planChars: CartoonCharacter[]) => {
      const sceneBlobs: Blob[] = [];
      for (let i = 0; i < planScenes.length; i++) {
        const sc = planScenes[i];
        const spoken = cleanSpokenLine(sc);
        setBuildStatusText(
          `দৃশ্যের ভয়েস তৈরি ও সিঙ্ক হচ্ছে (${toBanglaDigits(i + 1)}/${toBanglaDigits(planScenes.length)})...`
        );
        if (!spoken) {
          throw new Error(`দৃশ্য ${toBanglaDigits(i + 1)}-এর সংলাপ তৈরি করা যায়নি।`);
        }

        const { voice, style } = getVoiceForScene(sc, planChars);
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "single",
            text: spoken,
            voice,
            style,
            expressive: false,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || `দৃশ্য ${toBanglaDigits(i + 1)}-এর ভয়েস তৈরি ব্যর্থ হয়েছে।`);
        }
        sceneBlobs.push(base64ToBlob(data.audioBase64, data.mimeType || "audio/wav"));
      }

      const merged = await concatAudioBlobsToWav(sceneBlobs, 0.28);
      setSyncedAudioBlob(merged.blob);
      setSyncedAudioUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(merged.blob);
      });
      setSyncedAudioDuration(merged.totalDuration);
      setSyncedEnvelope(merged.envelope);
      setPreferSyncedAudio(true);
      setUseAudioTrack(true);

      const syncedScenes = planScenes.map((sc, idx) => {
        const seg = merged.segments[idx];
        if (!seg) return sc;
        return {
          ...sc,
          startSec: seg.startSec,
          endSec: seg.endSec,
          durationSec: Math.max(0.5, Number(seg.durationSec.toFixed(2))),
        };
      });
      setScenes(syncedScenes);
      setCurrentTime(0);
      playOffsetRef.current = 0;
      return { mergedDuration: merged.totalDuration };
    },
    []
  );

  // ONE-CLICK: AI carefully reads the full script → plans environments, moods, shots, cast → auto-generates synced voices!
  const handleCreateAnimationFromScript = async () => {
    const prompt = scriptText.trim() || scriptSeedText.trim();
    if (!prompt) {
      onNotify("অনুগ্রহ করে প্রথমে আপনার বাংলা স্ক্রিপ্টটি লিখুন বা পেস্ট করুন।", "error");
      return;
    }

    setIsPlaying(false);
    previewAudioRef.current?.pause();
    setExportedBlob(null);
    setBuildPhase("planning");
    setBuildStatusText("স্ক্রিপ্টটি মনোযোগ দিয়ে পড়ে পরিবেশ, চরিত্র ও দৃশ্য সাজানো হচ্ছে...");

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "video-scenes", prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "স্ক্রিপ্ট বিশ্লেষণ করা যায়নি।");

      const parsed = data.result as {
        title?: string;
        directorSummary?: string;
        defaultEnvironment?: CartoonEnvironment;
        characters?: CartoonCharacter[];
        scenes?: Array<{
          heading?: string;
          caption?: string;
          spokenText?: string;
          speechType?: "dialogue" | "narration";
          cameraShot?: "wide" | "medium" | "closeup";
          visualNote?: string;
          durationSec?: number;
          environment?: CartoonEnvironment;
          environmentSpec?: Partial<CartoonEnvironmentSpec>;
          speakerId?: string;
          action?: CartoonAction;
          presentCharacterIds?: string[];
        }>;
      };

      if (!Array.isArray(parsed?.scenes) || parsed.scenes.length === 0) {
        throw new Error("স্ক্রিপ্ট থেকে দৃশ্য তৈরি করা যায়নি। একটু বিস্তারিত লিখে আবার চেষ্টা করুন।");
      }

      if (parsed.title) setTitle(parsed.title);
      setDirectorSummary(parsed.directorSummary || "");

      const nextChars: CartoonCharacter[] =
        Array.isArray(parsed.characters) && parsed.characters.length > 0
          ? parsed.characters.slice(0, 6).map((c, idx) => ({
              id: c.id || `c${idx + 1}`,
              name: c.name || `চরিত্র ${idx + 1}`,
              gender: c.gender === "female" ? "female" : "male",
              hairStyle: c.hairStyle || "swept",
              hasMustache: Boolean(c.hasMustache),
              shirtColor: c.shirtColor || SHIRT_PALETTE[idx % SHIRT_PALETTE.length],
              skinTone: c.skinTone || "#E6AD91",
              voice: c.voice || (c.gender === "female" ? "Kore" : idx % 2 === 0 ? "Puck" : "Charon"),
            }))
          : characters;

      const allIds = nextChars.map((c) => c.id);
      const nextScenes: VideoScene[] = parsed.scenes.map((sc, i) => {
        const fallbackSpec = detectEnvironmentSpecFromText(
          `${sc.heading || ""} ${sc.visualNote || ""} ${sc.caption || ""}`,
          sc.environment || parsed.defaultEnvironment
        );
        const rawSpec = sc.environmentSpec;
        const base = rawSpec?.base || sc.environment || fallbackSpec.base;
        const spec: CartoonEnvironmentSpec = {
          base,
          label: rawSpec?.label || fallbackSpec.label,
          timeOfDay: rawSpec?.timeOfDay || fallbackSpec.timeOfDay,
          weather: rawSpec?.weather || fallbackSpec.weather,
          mood: rawSpec?.mood || fallbackSpec.mood || "normal",
          wallColor: rawSpec?.wallColor || fallbackSpec.wallColor,
          accentColor: rawSpec?.accentColor || fallbackSpec.accentColor,
          seating: rawSpec?.seating || fallbackSpec.seating,
          props:
            Array.isArray(rawSpec?.props) && rawSpec.props.length > 0
              ? rawSpec.props
              : fallbackSpec.props,
        };

        return {
          id: makeId("sc"),
          heading: sc.heading || spec.label,
          caption: sc.caption || "",
          spokenText: sc.spokenText || sc.caption || "",
          speechType: sc.speechType === "narration" ? "narration" : "dialogue",
          cameraShot: sc.cameraShot || "medium",
          visualNote: sc.visualNote || "",
          durationSec: Math.max(2.5, Math.min(12, Number(sc.durationSec) || 4)),
          environment: base,
          environmentSpec: spec,
          speakerId: sc.speakerId || (sc.speechType === "narration" ? "" : nextChars[i % nextChars.length]?.id || ""),
          action: sc.action || "talking",
          presentCharacterIds:
            Array.isArray(sc.presentCharacterIds) && sc.presentCharacterIds.length > 0
              ? sc.presentCharacterIds
              : allIds,
        };
      });

      setCharacters(nextChars);
      setScenes(nextScenes);
      setTheme("cartoon");
      resetPreview();

      // Immediately generate synced character voices for the entire animation
      setBuildPhase("voicing");
      try {
        const { mergedDuration } = await synthesizeVoicesForPlan(nextScenes, nextChars);
        onNotify(
          `পুরো অ্যানিমেশন ও সিঙ্ক ভয়েস তৈরি সম্পন্ন হয়েছে (${toBanglaDigits(nextScenes.length)}টি দৃশ্য · ${formatDuration(mergedDuration)})!`,
          "success"
        );
      } catch (voiceErr) {
        onNotify(
          voiceErr instanceof Error
            ? `দৃশ্য তৈরি হয়েছে, তবে ভয়েস সিঙ্কে সমস্যা হয়েছে: ${voiceErr.message}`
            : "দৃশ্য তৈরি হয়েছে, তবে ভয়েস সিঙ্ক করা যায়নি।",
          "error"
        );
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "অ্যানিমেশন তৈরি করতে সমস্যা হয়েছে।", "error");
    } finally {
      setBuildPhase("idle");
      setBuildStatusText("");
    }
  };

  const handleRetryVoiceSync = async () => {
    if (buildPhase !== "idle" || isExporting || scenes.length === 0) return;
    setIsPlaying(false);
    previewAudioRef.current?.pause();
    setBuildPhase("voicing");
    try {
      const { mergedDuration } = await synthesizeVoicesForPlan(scenes, characters);
      onNotify(`ভয়েস পুনরায় নিখুঁতভাবে সিঙ্ক হয়েছে (${formatDuration(mergedDuration)})!`, "success");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "ভয়েস সিঙ্ক করতে সমস্যা হয়েছে।", "error");
    } finally {
      setBuildPhase("idle");
      setBuildStatusText("");
    }
  };

  const handleExportVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (typeof MediaRecorder === "undefined" || typeof canvas.captureStream !== "function") {
      onNotify("আপনার ব্রাউজারে ভিডিও এক্সপোর্ট সাপোর্ট করে না। অনুগ্রহ করে Chrome বা Edge ব্যবহার করুন।", "error");
      return;
    }

    setIsPlaying(false);
    previewAudioRef.current?.pause();
    setIsExporting(true);
    setExportProgress(0);

    let audioCtx: AudioContext | null = null;
    let audioSource: AudioBufferSourceNode | null = null;
    const tracksToStop: MediaStreamTrack[] = [];

    try {
      const { w, h } = ASPECT_DIMS[aspect];
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context missing");

      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];
      tracksToStop.push(...canvasStream.getVideoTracks());

      let exportDuration = totalDuration;
      let decodedBuffer: AudioBuffer | null = null;

      if (useAudioTrack && activeAudioBlob) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const arrayBuf = await activeAudioBlob.arrayBuffer();
        decodedBuffer = await audioCtx.decodeAudioData(arrayBuf.slice(0));
        exportDuration = Math.max(0.5, decodedBuffer.duration);

        const dest = audioCtx.createMediaStreamDestination();
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = decodedBuffer;
        audioSource.connect(dest);
        const audioTrack = dest.stream.getAudioTracks()[0];
        if (audioTrack) {
          tracks.push(audioTrack);
          tracksToStop.push(audioTrack);
        }
      }

      const combinedStream = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
        ? "video/webm;codecs=vp8,opus"
        : "video/webm";

      const recorder = new MediaRecorder(combinedStream, { mimeType });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });

      drawFrame(ctx, w, h, 0, true);
      recorder.start(100);

      let audioStartCtxTime = 0;
      let audioEnded = false;
      if (audioCtx && audioSource) {
        await audioCtx.resume();
        audioSource.onended = () => {
          audioEnded = true;
        };
        audioStartCtxTime = audioCtx.currentTime + 0.04;
        audioSource.start(audioStartCtxTime);
      }

      const startWall = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const elapsed =
            audioCtx && decodedBuffer
              ? Math.max(0, audioCtx.currentTime - audioStartCtxTime)
              : (performance.now() - startWall) / 1000;

          drawFrame(ctx, w, h, Math.min(elapsed, exportDuration), true);
          setExportProgress(Math.min(100, Math.round((elapsed / exportDuration) * 100)));

          if (elapsed >= exportDuration || audioEnded) {
            drawFrame(ctx, w, h, exportDuration, false);
            window.setTimeout(resolve, 120);
            return;
          }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });

      recorder.stop();
      const blob = await donePromise;
      setExportedBlob(blob);
      if (exportedUrl) URL.revokeObjectURL(exportedUrl);
      setExportedUrl(URL.createObjectURL(blob));
      onNotify("ভয়েস-সিঙ্কড অ্যানিমেশন ভিডিও (WebM) ডাউনলোডের জন্য প্রস্তুত!", "success");
    } catch (err) {
      console.error("Video export failed:", err);
      onNotify("ভিডিও এক্সপোর্ট করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।", "error");
    } finally {
      try {
        audioSource?.stop();
      } catch {
        // ignore
      }
      tracksToStop.forEach((t) => t.stop());
      await audioCtx?.close().catch(() => {});
      setIsExporting(false);
    }
  };

  const isBusy = buildPhase !== "idle" || isExporting;

  return (
    <div className="space-y-6 animate-kuro-fade-up">
      {activeAudioUrl && (
        <audio
          ref={previewAudioRef}
          src={activeAudioUrl}
          preload="auto"
          onEnded={() => {
            setIsPlaying(false);
            setCurrentTime(totalDuration);
          }}
        />
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
            স্ক্রিপ্ট-টু-অ্যানিমেশন স্টুডিও
          </h2>
          <p className="mt-1 text-sm text-[#8CA8C8]">
            শুধু আপনার বাংলা স্ক্রিপ্টটি দিন—এআই নিজেই বুঝে পরিবেশ, চরিত্র, আবহ ও সিঙ্ক করা ভয়েসসহ পুরো অ্যানিমেশন তৈরি করবে।
          </p>
        </div>

        <button
          type="button"
          onClick={() => onSaveProject(title, aspect, theme, animation, scenes, characters)}
          className="inline-flex items-center gap-2 rounded-xl border border-[#243B5C] bg-[#0D1829] px-4 py-2.5 text-sm font-medium text-[#D6E6FA] transition-colors hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookmarkPlus className="h-4 w-4 text-[#38BDF8]" />
          <span>প্রজেক্ট সেভ করুন</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Right first on mobile so users start with the Script, Left on desktop for balanced studio preview */}
        <aside className="lg:col-span-5 lg:order-2 space-y-4">
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="kuro-script-input" className="block text-sm font-semibold text-white">
                আপনার বাংলা স্ক্রিপ্ট লিখুন বা পেস্ট করুন
              </label>
              <p className="text-xs text-[#7FA0C4]">
                গল্প, সংলাপ, পরিবেশের বর্ণনা—সব একসাথে লিখুন। এআই পুরো স্ক্রিপ্ট পড়ে কোথায় কী অ্যানিমেশন দরকার তা নিজেই সাজিয়ে নেবে।
              </p>
            </div>

            <textarea
              id="kuro-script-input"
              value={scriptText}
              onChange={(e) => setScriptText(e.target.value)}
              rows={7}
              placeholder={"উদাহরণ:\nরাত। বাইরে ঝুম বৃষ্টি হচ্ছে।\nফ্ল্যাটের দরজার সামনে সাকিব ভীত হয়ে দাঁড়িয়ে আছে।\nনাদিয়া: এত রাতে কে এসেছে?\nসাকিব: দরজা খোলো নাদিয়া, জরুরি কথা আছে..."}
              className="w-full resize-y rounded-xl border border-[#1B2E4B] bg-[#070E1A] p-3.5 text-sm leading-relaxed text-white placeholder:text-[#4F6B8C] focus:border-[#38BDF8] focus:outline-none"
            />

            <button
              type="button"
              onClick={handleCreateAnimationFromScript}
              disabled={isBusy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-4 py-3 text-sm font-semibold text-[#04111F] transition-colors hover:bg-[#7DD3FC] disabled:opacity-60 cursor-pointer"
            >
              {buildPhase !== "idle" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{buildPhase === "planning" ? "স্ক্রিপ্ট বিশ্লেষণ হচ্ছে..." : "ভয়েস সিঙ্ক হচ্ছে..."}</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>স্ক্রিপ্ট বুঝে অ্যানিমেশন তৈরি করুন</span>
                </>
              )}
            </button>

            {buildPhase !== "idle" && buildStatusText && (
              <div className="rounded-xl border border-[#1E3B5C] bg-[#0A182B] px-3.5 py-2.5 text-xs text-[#9CD9FF]">
                {buildStatusText}
              </div>
            )}
          </div>

          {/* Clean Read-Only AI Plan Overview (Zero manual dropdown clutter!) */}
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white truncate">{title}</h3>
                {directorSummary ? (
                  <p className="mt-1 text-xs leading-relaxed text-[#8CA8C8]">{directorSummary}</p>
                ) : (
                  <p className="mt-1 text-xs text-[#7FA0C4]">
                    স্ক্রিপ্ট দিলে এখানে এআই-এর বোঝা দৃশ্য ও চরিত্রের সারাংশ দেখাবে।
                  </p>
                )}
              </div>
            </div>

            {characters.length > 0 && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#172842] pt-3 text-xs text-[#B8CCE4]">
                <span className="text-[#6E8EB0]">চরিত্র:</span>
                {characters.map((ch) => (
                  <span key={ch.id} className="inline-flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: ch.shirtColor }}
                    />
                    <span>{ch.name}</span>
                  </span>
                ))}
              </div>
            )}

            <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1 border-t border-[#172842] pt-3">
              {scenes.map((sc, idx) => {
                const seg = sceneTimeline[idx];
                const active = idx === activeSceneIndex;
                const envLabel =
                  sc.environmentSpec?.label || detectEnvironmentSpecFromText(sc.caption, sc.environment).label;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => handleScrub(seg?.startSec ?? 0)}
                    className={`w-full text-left rounded-xl border px-3 py-2.5 transition-colors cursor-pointer ${
                      active
                        ? "border-[#38BDF8]/70 bg-[#0F2138]"
                        : "border-[#162740] bg-[#08111F] hover:border-[#243B5C]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white truncate">
                        <span className="font-mono-num text-[#38BDF8] mr-1.5">
                          {String(idx + 1).padStart(2, "0")}.
                        </span>
                        {envLabel}
                      </span>
                      <span className="font-mono-num text-[11px] text-[#7FA0C4] shrink-0">
                        {formatDuration(seg?.startSec ?? 0)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#A7C0DD]">
                      {sc.caption}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>

        {/* Left: Live 2D Cartoon Canvas Preview & Export */}
        <div className="lg:col-span-7 lg:order-1 space-y-4">
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-4 sm:p-5">
            <div className="flex items-center justify-center rounded-xl bg-[#050A13] p-2 overflow-hidden">
              <canvas
                ref={canvasRef}
                className={`rounded-lg max-h-[430px] w-auto max-w-full ${
                  aspect === "9:16" ? "aspect-[9/16]" : aspect === "1:1" ? "aspect-square" : "aspect-video"
                }`}
              />
            </div>

            {/* Scrubber */}
            <div className="mt-3 flex items-center gap-3">
              <span className="font-mono-num text-[11px] text-[#8CA8C8] w-10">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, totalDuration)}
                step={0.05}
                value={Math.min(currentTime, totalDuration)}
                onChange={(e) => handleScrub(Number(e.target.value))}
                aria-label="ভিডিও টাইমলাইন"
                className="flex-1 accent-[#38BDF8] h-1.5 rounded-lg bg-[#15253E] cursor-pointer"
              />
              <span className="font-mono-num text-[11px] text-[#8CA8C8] w-10 text-right">
                {formatDuration(totalDuration)}
              </span>
            </div>

            {/* Playback & Export Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePlay}
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#38BDF8] px-4 py-2 text-sm font-semibold text-[#04111F] hover:bg-[#7DD3FC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  <span>{isPlaying ? "পজ" : "প্লে করুন"}</span>
                </button>
                <button
                  type="button"
                  onClick={resetPreview}
                  disabled={isExporting}
                  aria-label="শুরু থেকে দেখুন"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#243B5C] bg-[#101E33] text-[#B8CCE4] hover:border-[#38BDF8] hover:text-white cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportVideo}
                disabled={isBusy}
                className="inline-flex items-center gap-2 rounded-lg border border-[#38BDF8]/60 bg-[#38BDF8]/15 px-4 py-2 text-sm font-semibold text-[#7DD3FC] hover:bg-[#38BDF8] hover:text-[#04111F] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span className="font-mono-num">রেন্ডার হচ্ছে {exportProgress}%</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>ভিডিও ডাউনলোড</span>
                  </>
                )}
              </button>
            </div>

            {isExporting && (
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#15253E]">
                <div
                  className="h-full bg-[#38BDF8] transition-all duration-150"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            )}

            {exportedBlob && exportedUrl && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#224268] bg-[#0F2038] px-4 py-3">
                <div className="text-xs sm:text-sm text-[#D6E6FA]">
                  <span className="font-semibold text-white">ভিডিও তৈরি সম্পন্ন</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono-num">{(exportedBlob.size / (1024 * 1024)).toFixed(2)} MB WebM</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadBlob(exportedBlob, `${sanitizeFilename(title)}.webm`)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#38BDF8] px-3 py-1.5 text-xs font-semibold text-[#04111F] hover:bg-[#7DD3FC] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>সেভ</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await shareMediaFile(
                        exportedBlob,
                        `${sanitizeFilename(title)}.webm`,
                        title,
                        `Smiling Kuro Studio দিয়ে তৈরি বাংলা অ্যানিমেশন: ${title}`
                      );
                      if (res === "downloaded") onNotify("ভিডিওটি ডাউনলোড করা হয়েছে শেয়ার করার জন্য।", "info");
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#2B4970] bg-[#142945] px-3 py-1.5 text-xs font-medium text-[#D6E6FA] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>শেয়ার</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Minimal Format & Voice Sync Status Bar */}
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {usingSynced ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                ) : (
                  <Volume2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                )}
                <span className="truncate text-xs sm:text-sm font-medium text-white">
                  {usingSynced
                    ? `ভয়েস ও অ্যানিমেশন সিঙ্ক সম্পন্ন · ${formatDuration(syncedAudioDuration)}`
                    : usingAttached
                    ? `ভয়েস স্টুডিও অডিও যুক্ত: ${attachedAudioTitle || "বাংলা অডিও"}`
                    : "স্ক্রিপ্ট দিলে ভয়েসও স্বয়ংক্রিয়ভাবে সিঙ্ক হবে"}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRetryVoiceSync}
                  disabled={isBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243B5C] bg-[#101E33] px-2.5 py-1.5 text-xs font-medium text-[#D6E6FA] hover:border-[#38BDF8] hover:text-white disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>{hasSynced ? "ভয়েস রি-সিঙ্ক" : "ভয়েস সিঙ্ক"}</span>
                </button>

                {(hasSynced || hasAttached) && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useAudioTrack}
                    onClick={() => setUseAudioTrack(!useAudioTrack)}
                    className={`relative h-5 w-10 shrink-0 rounded-full transition-colors cursor-pointer ${
                      useAudioTrack ? "bg-[#38BDF8]" : "bg-[#1E3352]"
                    }`}
                  >
                    <span
                      className={`block h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                        useAudioTrack ? "translate-x-[22px]" : "translate-x-0.5"
                      }`}
                    />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-[#172842] pt-3.5">
              <div>
                <label className="block text-xs font-medium text-[#8CA8C8] mb-2">ভিডিও সাইজ</label>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(ASPECT_DIMS) as VideoAspect[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAspect(key)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        aspect === key
                          ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : "border-[#1A2D49] bg-[#091220] text-[#9AB4D3] hover:text-white"
                      }`}
                    >
                      {ASPECT_DIMS[key].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#8CA8C8] mb-2">ভিজ্যুয়াল স্টাইল</label>
                <div className="flex flex-wrap gap-1.5">
                  {THEMES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTheme(t.id)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        theme === t.id
                          ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : "border-[#1A2D49] bg-[#091220] text-[#9AB4D3] hover:text-white"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

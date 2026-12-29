import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  BookMarked,
  CheckCircle2,
  Info,
  MessageSquareText,
  Mic,
  Sparkles,
  Video,
  Volume2,
  AlertCircle,
} from "lucide-react";
import {
  ASSETS,
  SAMPLE_SCRIPTS,
  STYLE_OPTIONS,
  VOICE_PRESETS,
  type CartoonCharacter,
  type ChatMessage,
  type GeneratedAudioItem,
  type SavedVideoProject,
  type StudioTab,
  type ToastNotice,
  type TtsMode,
  type VideoAnimationId,
  type VideoAspect,
  type VideoScene,
  type VideoThemeId,
} from "./types";
import {
  base64ToBlob,
  downloadBlob,
  getWavDuration,
  makeId,
  sanitizeFilename,
  shareMediaFile,
} from "./lib/audio";
import {
  createBackupPayload,
  deleteAudioBlob,
  getAudioBlob,
  loadAudioItems,
  loadChatMessages,
  loadDraftText,
  loadVideoProjects,
  saveAudioBlob,
  saveAudioItems,
  saveChatMessages,
  saveDraftText,
  saveVideoProjects,
  type StudioBackupPayload,
} from "./lib/storage";
import { SplashScreen } from "./components/SplashScreen";
import { VoiceStudio } from "./components/VoiceStudio";
import { VideoStudio } from "./components/VideoStudio";
import { KuroChatbot } from "./components/KuroChatbot";
import { SavedLibrary } from "./components/SavedLibrary";
import { VoiceCommandBar } from "./components/VoiceCommandBar";

const NAV_ITEMS: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "tts", label: "ভয়েস স্টুডিও", icon: Volume2 },
  { id: "video", label: "অ্যানিমেশন ভিডিও", icon: Video },
  { id: "chat", label: "কুরো এআই", icon: MessageSquareText },
  { id: "library", label: "লাইব্রেরি", icon: BookMarked },
];

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [activeTab, setActiveTab] = useState<StudioTab>("tts");
  const [voiceCommandOpen, setVoiceCommandOpen] = useState(false);

  // Voice Studio state
  const [text, setText] = useState(() => loadDraftText() || SAMPLE_SCRIPTS[0].text);
  const [mode, setMode] = useState<TtsMode>("single");
  const [selectedVoiceId, setSelectedVoiceId] = useState(VOICE_PRESETS[0].id);
  const [selectedStyleId, setSelectedStyleId] = useState(STYLE_OPTIONS[0].id);
  const [speakerAVoiceId, setSpeakerAVoiceId] = useState("rahat");
  const [speakerBVoiceId, setSpeakerBVoiceId] = useState("nawsheen");
  const [expressive, setExpressive] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  // Current active generated audio
  const [currentAudio, setCurrentAudio] = useState<GeneratedAudioItem | null>(null);
  const [currentAudioBlob, setCurrentAudioBlob] = useState<Blob | null>(null);
  const [currentAudioUrl, setCurrentAudioUrl] = useState("");
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Persistent Library & Chat
  const [audioItems, setAudioItems] = useState<GeneratedAudioItem[]>(() => loadAudioItems());
  const [videoProjects, setVideoProjects] = useState<SavedVideoProject[]>(() => loadVideoProjects());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => loadChatMessages());
  const [videoSeedText, setVideoSeedText] = useState(() => loadDraftText() || SAMPLE_SCRIPTS[0].text);
  const [activeVideoProject, setActiveVideoProject] = useState<SavedVideoProject | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const notify = useCallback((message: string, tone: "info" | "success" | "error" = "info") => {
    const id = makeId("toast");
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => saveDraftText(text), 400);
    return () => window.clearTimeout(timer);
  }, [text]);

  useEffect(() => {
    saveAudioItems(audioItems);
  }, [audioItems]);

  useEffect(() => {
    saveVideoProjects(videoProjects);
  }, [videoProjects]);

  useEffect(() => {
    saveChatMessages(chatMessages);
  }, [chatMessages]);

  useEffect(() => {
    return () => {
      if (currentAudioUrl) URL.revokeObjectURL(currentAudioUrl);
    };
  }, [currentAudioUrl]);

  const setActiveAudioPayload = useCallback((item: GeneratedAudioItem, blob: Blob) => {
    setCurrentAudio(item);
    setCurrentAudioBlob(blob);
    setCurrentAudioUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
  }, []);

  const synthesizeSpeech = useCallback(
    async (overrideText?: string, autoSwitchToTts = true): Promise<boolean> => {
      const targetText = (overrideText ?? text).trim();
      if (!targetText) {
        notify("অনুগ্রহ করে প্রথমে কিছু বাংলা টেক্সট লিখুন।", "error");
        return false;
      }

      const activeVoice = VOICE_PRESETS.find((v) => v.id === selectedVoiceId) || VOICE_PRESETS[0];
      const activeStyle = STYLE_OPTIONS.find((s) => s.id === selectedStyleId) || STYLE_OPTIONS[0];
      const spkA = VOICE_PRESETS.find((v) => v.id === speakerAVoiceId) || VOICE_PRESETS[2];
      const spkB = VOICE_PRESETS.find((v) => v.id === speakerBVoiceId) || VOICE_PRESETS[0];

      setIsGenerating(true);
      try {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            mode === "dialogue" && !overrideText
              ? {
                  mode: "dialogue",
                  text: targetText,
                  speakerA: { name: "রাফি", voice: spkA.voice, style: spkA.defaultStyle },
                  speakerB: { name: "নওশীন", voice: spkB.voice, style: spkB.defaultStyle },
                }
              : {
                  mode: "single",
                  text: targetText,
                  voice: activeVoice.voice,
                  style: `${activeVoice.defaultStyle}. Tone: ${activeStyle.prompt}`,
                  expressive,
                }
          ),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "অডিও তৈরি করতে সমস্যা হয়েছে।");

        const mimeType = data.mimeType || "audio/wav";
        const blob = base64ToBlob(data.audioBase64, mimeType);
        const words = targetText.split(/\s+/).length;
        const realDur = await getWavDuration(blob);
        const estDuration = realDur > 0.2 ? realDur : Math.max(2, Math.round(words * 0.48));

        const item: GeneratedAudioItem = {
          id: makeId("aud"),
          title: targetText.slice(0, 38) + (targetText.length > 38 ? "..." : ""),
          text: targetText,
          mode: mode === "dialogue" && !overrideText ? "dialogue" : "single",
          voiceId: activeVoice.id,
          voiceName:
            mode === "dialogue" && !overrideText
              ? `${spkA.banglaName} ও ${spkB.banglaName}`
              : activeVoice.banglaName,
          styleLabel: activeStyle.label,
          model: data.model || "gemini-3.8-flash-lite-tts",
          durationSec: estDuration,
          createdAt: Date.now(),
          mimeType,
        };

        setActiveAudioPayload(item, blob);
        await saveAudioBlob(item.id, blob);
        setAudioItems((prev) => [item, ...prev.filter((x) => x.id !== item.id)]);

        if (autoSwitchToTts) setActiveTab("tts");
        notify("বাংলা ভয়েস সফলভাবে তৈরি হয়েছে এবং লাইব্রেরিতে সেভ হয়েছে!", "success");
        return true;
      } catch (err) {
        notify(err instanceof Error ? err.message : "ভয়েস তৈরিতে সমস্যা হয়েছে।", "error");
        return false;
      } finally {
        setIsGenerating(false);
      }
    },
    [
      text,
      mode,
      selectedVoiceId,
      selectedStyleId,
      speakerAVoiceId,
      speakerBVoiceId,
      expressive,
      setActiveAudioPayload,
      notify,
    ]
  );

  const handleDownloadCurrent = () => {
    if (!currentAudio || !currentAudioBlob) return;
    const filename = `${sanitizeFilename(currentAudio.voiceName)}-${sanitizeFilename(currentAudio.title, "bangla-voice")}.wav`;
    downloadBlob(currentAudioBlob, filename);
    notify("অডিও ফাইল (WAV) ডাউনলোড শুরু হয়েছে!", "success");
  };

  const handleShareCurrent = async () => {
    if (!currentAudio || !currentAudioBlob) return;
    const filename = `${sanitizeFilename(currentAudio.voiceName)}-${sanitizeFilename(currentAudio.title, "bangla-voice")}.wav`;
    const result = await shareMediaFile(
      currentAudioBlob,
      filename,
      `Smiling Kuro Studio — ${currentAudio.voiceName}`,
      currentAudio.text
    );
    if (result === "shared") notify("অডিও শেয়ার সফল হয়েছে!", "success");
    else if (result === "downloaded") notify("অডিওটি ডাউনলোড করা হয়েছে—যেকোনো অ্যাপে সহজেই শেয়ার করুন!", "info");
  };

  const handleSaveCurrentManually = async () => {
    if (!currentAudio || !currentAudioBlob) return;
    await saveAudioBlob(currentAudio.id, currentAudioBlob);
    setAudioItems((prev) => {
      if (prev.some((x) => x.id === currentAudio.id)) return prev;
      return [currentAudio, ...prev];
    });
    notify("অডিওটি আপনার লাইব্রেরিতে সংরক্ষিত আছে!", "success");
  };

  const handlePlaySavedAudio = async (item: GeneratedAudioItem) => {
    const blob = await getAudioBlob(item.id);
    if (!blob) {
      notify("এই অডিও ফাইলটি এই ব্রাউজারে পাওয়া যায়নি। নতুন করে তৈরি করুন।", "error");
      return;
    }
    setActiveAudioPayload(item, blob);
    setText(item.text);
    setActiveTab("tts");
    notify("অডিও লোড করা হয়েছে—প্লে বাটনে চাপ দিন।", "info");
  };

  const handleDownloadSavedAudio = async (item: GeneratedAudioItem) => {
    const blob = await getAudioBlob(item.id);
    if (!blob) {
      notify("অডিও ফাইলটি পাওয়া যায়নি।", "error");
      return;
    }
    downloadBlob(blob, `${sanitizeFilename(item.voiceName)}-${sanitizeFilename(item.title)}.wav`);
    notify("অডিও ডাউনলোড হচ্ছে!", "success");
  };

  const handleShareSavedAudio = async (item: GeneratedAudioItem) => {
    const blob = await getAudioBlob(item.id);
    if (!blob) {
      notify("অডিও ফাইলটি পাওয়া যায়নি।", "error");
      return;
    }
    const res = await shareMediaFile(
      blob,
      `${sanitizeFilename(item.voiceName)}-${sanitizeFilename(item.title)}.wav`,
      item.title,
      item.text
    );
    if (res === "downloaded") notify("শেয়ার করার জন্য ফাইলটি ডাউনলোড করা হয়েছে।", "info");
  };

  const handleDeleteSavedAudio = async (id: string) => {
    await deleteAudioBlob(id);
    setAudioItems((prev) => prev.filter((item) => item.id !== id));
    if (currentAudio?.id === id) {
      setCurrentAudio(null);
      setCurrentAudioBlob(null);
      setCurrentAudioUrl("");
    }
    notify("অডিওটি মুছে ফেলা হয়েছে।", "info");
  };

  const handleSaveVideoProject = (
    title: string,
    aspect: VideoAspect,
    theme: VideoThemeId,
    animation: VideoAnimationId,
    scenes: VideoScene[],
    characters: CartoonCharacter[]
  ) => {
    const proj: SavedVideoProject = {
      id: makeId("vid"),
      title: title.trim() || "বাংলা কার্টুন অ্যানিমেশন",
      aspect,
      theme,
      animation,
      scenes,
      characters,
      updatedAt: Date.now(),
    };
    setVideoProjects((prev) => [proj, ...prev]);
    notify("কার্টুন ভিডিও প্রজেক্ট লাইব্রেরিতে সেভ হয়েছে!", "success");
  };

  const handleOpenSavedVideo = (proj: SavedVideoProject) => {
    const combined = proj.scenes.map((s) => s.caption).join("\n");
    setVideoSeedText(combined);
    setActiveVideoProject(proj);
    setActiveTab("video");
    notify(`“${proj.title}” ভিডিও স্টুডিওতে লোড করা হয়েছে।`, "info");
  };

  const handleDeleteSavedVideo = (id: string) => {
    setVideoProjects((prev) => prev.filter((p) => p.id !== id));
    notify("ভিডিও প্রজেক্ট মুছে ফেলা হয়েছে।", "info");
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload(audioItems, videoProjects, chatMessages);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    downloadBlob(blob, `smiling-kuro-backup-${new Date().toISOString().slice(0, 10)}.json`);
    notify("সম্পূর্ণ ব্যাকআপ ফাইল ডাউনলোড করা হয়েছে!", "success");
  };

  const handleImportBackup = async (file: File) => {
    try {
      const content = await file.text();
      const parsed = JSON.parse(content) as Partial<StudioBackupPayload>;
      if (parsed.app !== "Smiling Kuro Studio") {
        throw new Error("এটি সঠিক Smiling Kuro Studio ব্যাকআপ ফাইল নয়।");
      }
      if (Array.isArray(parsed.audioItems)) setAudioItems(parsed.audioItems);
      if (Array.isArray(parsed.videoProjects)) setVideoProjects(parsed.videoProjects);
      if (Array.isArray(parsed.chatMessages)) setChatMessages(parsed.chatMessages);
      notify("ব্যাকআপ সফলভাবে ইমপোর্ট করা হয়েছে!", "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "ব্যাকআপ ইমপোর্ট করা যায়নি।", "error");
    }
  };

  // Global Bengali voice command processor
  const handleVoiceCommand = (spoken: string) => {
    const cmd = spoken.trim().toLowerCase();
    if (!cmd) return;

    if (cmd.includes("ভিডিও") && (cmd.includes("খোল") || cmd.includes("যাও") || cmd.includes("বানা"))) {
      setVideoSeedText(text);
      setActiveTab("video");
      notify(`কমান্ড গৃহীত: “${spoken}” — ভিডিও স্টুডিও খোলা হয়েছে।`, "success");
      return;
    }
    if (cmd.includes("চ্যাট") || cmd.includes("কুরো")) {
      setActiveTab("chat");
      notify(`কমান্ড গৃহীত: “${spoken}” — কুরো এআই খোলা হয়েছে।`, "success");
      return;
    }
    if (cmd.includes("লাইব্রেরি") || cmd.includes("সেভ করা")) {
      setActiveTab("library");
      notify(`কমান্ড গৃহীত: “${spoken}” — লাইব্রেরি খোলা হয়েছে।`, "success");
      return;
    }
    if (cmd.includes("ভয়েস তৈরি") || cmd.includes("ভয়েস তৈরি") || cmd.includes("কনভার্ট")) {
      void synthesizeSpeech();
      return;
    }
    if (cmd.includes("প্লে") || cmd.includes("চালাও")) {
      void audioElRef.current?.play();
      notify("অডিও চালু করা হয়েছে।", "info");
      return;
    }
    if (cmd.includes("পজ") || cmd.includes("থামাও") || cmd.includes("বন্ধ করো")) {
      audioElRef.current?.pause();
      notify("অডিও থামানো হয়েছে।", "info");
      return;
    }
    if (cmd.includes("ডাউনলোড")) {
      handleDownloadCurrent();
      return;
    }
    if (cmd.includes("মুছে ফেলো") || cmd.includes("ক্লিয়ার")) {
      setText("");
      notify("লেখা মুছে ফেলা হয়েছে।", "info");
      return;
    }

    // Default: append dictated Bengali speech directly into the Voice Studio editor
    setText((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
    setActiveTab("tts");
    notify(`লেখা যোগ হয়েছে: “${spoken}”`, "success");
  };

  if (showSplash) {
    return (
      <SplashScreen
        onEnter={(target) => {
          if (target) setActiveTab(target);
          setShowSplash(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#070D17] text-[#E8F1FC] flex flex-col">

      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#162640] bg-[#070D17]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setShowSplash(true)}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
            title="স্প্ল্যাশ স্ক্রিন দেখুন"
          >
            <img
              src={ASSETS.logo}
              alt="Smiling Kuro Studio"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-lg object-cover border border-[#38BDF8]/35"
            />
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white">
              Smiling <span className="text-[#38BDF8]">Kuro</span> Studio
            </span>
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6" aria-label="প্রধান নেভিগেশন">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? "text-[#7DD3FC]" : "text-[#9AB4D3] hover:text-white"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 rounded-full bg-[#38BDF8]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action (Voice Command) */}
          <button
            type="button"
            onClick={() => setVoiceCommandOpen((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              voiceCommandOpen
                ? "bg-[#7DD3FC] text-[#04111F]"
                : "bg-[#38BDF8] text-[#04111F] hover:bg-[#7DD3FC]"
            }`}
          >
            <Mic className="h-4 w-4" />
            <span>ভয়েস কমান্ড</span>
          </button>
        </div>
      </header>

      {/* Mobile Compact Tab Switcher */}
      <nav
        className="flex md:hidden items-center justify-around border-b border-[#162640] bg-[#091220] px-2 py-2"
        aria-label="মোবাইল নেভিগেশন"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                active ? "bg-[#38BDF8]/15 text-[#7DD3FC]" : "text-[#8CA8C8]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label.split(" ")[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Main Studio Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 py-7 sm:py-9">
        {activeTab === "tts" && (
          <VoiceStudio
            text={text}
            onTextChange={setText}
            mode={mode}
            onModeChange={setMode}
            selectedVoiceId={selectedVoiceId}
            onVoiceChange={setSelectedVoiceId}
            selectedStyleId={selectedStyleId}
            onStyleChange={setSelectedStyleId}
            speakerAVoiceId={speakerAVoiceId}
            onSpeakerAVoiceChange={setSpeakerAVoiceId}
            speakerBVoiceId={speakerBVoiceId}
            onSpeakerBVoiceChange={setSpeakerBVoiceId}
            expressive={expressive}
            onExpressiveChange={setExpressive}
            isGenerating={isGenerating}
            onGenerate={() => void synthesizeSpeech()}
            currentAudio={currentAudio}
            currentAudioUrl={currentAudioUrl}
            onDownloadCurrent={handleDownloadCurrent}
            onShareCurrent={() => void handleShareCurrent()}
            onSaveCurrentToLibrary={() => void handleSaveCurrentManually()}
            onSendToVideo={() => {
              setVideoSeedText(text);
              setActiveTab("video");
              notify("লেখা ও ভয়েসওভার ভিডিও স্টুডিওতে পাঠানো হয়েছে!", "success");
            }}
            onOpenVoiceCommand={() => setVoiceCommandOpen(true)}
            audioRefExternal={audioElRef}
          />
        )}

        {activeTab === "video" && (
          <VideoStudio
            scriptSeedText={videoSeedText}
            attachedAudioUrl={currentAudioUrl}
            attachedAudioBlob={currentAudioBlob}
            attachedAudioTitle={currentAudio?.title || ""}
            attachedAudioDuration={currentAudio?.durationSec || 0}
            initialProject={activeVideoProject}
            onSaveProject={handleSaveVideoProject}
            onNotify={notify}
          />
        )}

        {activeTab === "chat" && (
          <KuroChatbot
            messages={chatMessages}
            onMessagesChange={setChatMessages}
            onSendTextToVoice={(msgText) => {
              setText(msgText);
              setActiveTab("tts");
              notify("স্ক্রিপ্টটি ভয়েস স্টুডিওতে পাঠানো হয়েছে!", "success");
            }}
            onSendTextToVideo={(msgText) => {
              setVideoSeedText(msgText);
              setActiveTab("video");
              notify("স্ক্রিপ্টটি অ্যানিমেশন ভিডিও স্টুডিওতে পাঠানো হয়েছে!", "success");
            }}
            onSpeakText={async (msgText) => {
              await synthesizeSpeech(msgText, true);
            }}
            onOpenVoiceCommand={() => setVoiceCommandOpen(true)}
            onNotify={notify}
          />
        )}

        {activeTab === "library" && (
          <SavedLibrary
            audioItems={audioItems}
            videoProjects={videoProjects}
            onPlaySavedAudio={(item) => void handlePlaySavedAudio(item)}
            onDownloadSavedAudio={(item) => void handleDownloadSavedAudio(item)}
            onShareSavedAudio={(item) => void handleShareSavedAudio(item)}
            onDeleteSavedAudio={(id) => void handleDeleteSavedAudio(id)}
            onOpenSavedVideo={handleOpenSavedVideo}
            onDeleteSavedVideo={handleDeleteSavedVideo}
            onExportBackup={handleExportBackup}
            onImportBackup={(file) => void handleImportBackup(file)}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#14233B] py-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 text-xs text-[#6B8AAE]">
          <div className="flex items-center gap-2">
            <span>Smiling Kuro Studio</span>
            <span aria-hidden="true">·</span>
            <span>সম্পূর্ণ বিনামূল্যে বাংলা ভয়েস ও অ্যানিমেশন স্টুডিও</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowSplash(true)}
              className="inline-flex items-center gap-1 hover:text-[#7DD3FC] cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>স্প্ল্যাশ স্ক্রিন</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("library")}
              className="hover:text-[#7DD3FC] cursor-pointer"
            >
              ব্যাকআপ ও লাইব্রেরি
            </button>
          </div>
        </div>
      </footer>

      {/* Voice Command Bar */}
      <VoiceCommandBar
        isOpen={voiceCommandOpen}
        onClose={() => setVoiceCommandOpen(false)}
        onCommand={handleVoiceCommand}
      />

      {/* Toast Stack */}
      <div className="fixed right-4 top-20 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs sm:text-sm shadow-xl backdrop-blur-md animate-kuro-fade-up ${
              t.tone === "success"
                ? "border-[#38BDF8]/50 bg-[#0B1E33]/95 text-[#E8F6FF]"
                : t.tone === "error"
                ? "border-rose-500/50 bg-[#2A1019]/95 text-rose-100"
                : "border-[#243B5C] bg-[#0C1627]/95 text-[#D6E6FA]"
            }`}
          >
            {t.tone === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38BDF8] mt-0.5" />
            ) : t.tone === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300 mt-0.5" />
            ) : (
              <Info className="h-4 w-4 shrink-0 text-[#7DD3FC] mt-0.5" />
            )}
            <span className="leading-snug">{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

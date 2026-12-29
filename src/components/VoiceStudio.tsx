import React, { useState } from "react";
import {
  BookmarkPlus,
  Loader2,
  Mic,
  Sparkles,
  Trash2,
  Users,
  Volume2,
  Wand2,
} from "lucide-react";
import {
  SAMPLE_SCRIPTS,
  STYLE_OPTIONS,
  VOICE_PRESETS,
  type GeneratedAudioItem,
  type TtsMode,
} from "../types";
import { WaveformPlayer } from "./WaveformPlayer";

interface VoiceStudioProps {
  text: string;
  onTextChange: (val: string) => void;
  mode: TtsMode;
  onModeChange: (mode: TtsMode) => void;
  selectedVoiceId: string;
  onVoiceChange: (id: string) => void;
  selectedStyleId: string;
  onStyleChange: (id: string) => void;
  speakerAVoiceId: string;
  onSpeakerAVoiceChange: (id: string) => void;
  speakerBVoiceId: string;
  onSpeakerBVoiceChange: (id: string) => void;
  expressive: boolean;
  onExpressiveChange: (val: boolean) => void;
  isGenerating: boolean;
  onGenerate: () => void;
  currentAudio: GeneratedAudioItem | null;
  currentAudioUrl: string;
  onDownloadCurrent: () => void;
  onShareCurrent: () => void;
  onSaveCurrentToLibrary: () => void;
  onSendToVideo: () => void;
  onOpenVoiceCommand: () => void;
  audioRefExternal: React.MutableRefObject<HTMLAudioElement | null>;
}

export const VoiceStudio: React.FC<VoiceStudioProps> = ({
  text,
  onTextChange,
  mode,
  onModeChange,
  selectedVoiceId,
  onVoiceChange,
  selectedStyleId,
  onStyleChange,
  speakerAVoiceId,
  onSpeakerAVoiceChange,
  speakerBVoiceId,
  onSpeakerBVoiceChange,
  expressive,
  onExpressiveChange,
  isGenerating,
  onGenerate,
  currentAudio,
  currentAudioUrl,
  onDownloadCurrent,
  onShareCurrent,
  onSaveCurrentToLibrary,
  onSendToVideo,
  onOpenVoiceCommand,
  audioRefExternal,
}) => {
  const [titleInput, setTitleInput] = useState("");
  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const charCount = text.length;

  const activeVoice = VOICE_PRESETS.find((v) => v.id === selectedVoiceId) || VOICE_PRESETS[0];

  const applySample = (sampleId: string) => {
    const sample = SAMPLE_SCRIPTS.find((s) => s.id === sampleId);
    if (!sample) return;
    onModeChange(sample.mode);
    onStyleChange(sample.styleId);
    onVoiceChange(sample.voiceId);
    onTextChange(sample.text);
    setTitleInput(sample.title);
  };

  return (
    <div className="space-y-6 animate-kuro-fade-up">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white [text-wrap:balance]">
            বাংলা টেক্সট-টু-স্পিচ স্টুডিও
          </h2>
          <p className="mt-1 text-sm text-[#8CA8C8]">
            যেকোনো বাংলা লেখা লিখুন বা বলুন, পছন্দের কণ্ঠ বেছে নিন এবং তাৎক্ষণিক অডিও তৈরি ও ডাউনলোড করুন।
          </p>
        </div>

        {/* Mode Segmented Control */}
        <div className="flex items-center gap-1 rounded-xl border border-[#1E3352] bg-[#0B1525] p-1">
          <button
            type="button"
            onClick={() => onModeChange("single")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "single"
                ? "bg-[#38BDF8] text-[#04111F]"
                : "text-[#9AB4D3] hover:text-white"
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>একক কণ্ঠ</span>
          </button>
          <button
            type="button"
            onClick={() => onModeChange("dialogue")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === "dialogue"
                ? "bg-[#38BDF8] text-[#04111F]"
                : "text-[#9AB4D3] hover:text-white"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>পডকাস্ট সংলাপ</span>
          </button>
        </div>
      </div>

      {/* Main 2-column balanced workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Text Composer */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5">
            {/* Sample Scripts Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#172842]">
              <span className="text-xs font-medium text-[#7FA0C4]">নমুনা স্ক্রিপ্ট:</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {SAMPLE_SCRIPTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => applySample(s.id)}
                    className="rounded-lg border border-[#1F3554] bg-[#101F36] px-2.5 py-1 text-xs text-[#C6DBF5] transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {s.title}
                  </button>
                ))}
              </div>
            </div>

            {mode === "dialogue" && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#101F36] px-3.5 py-2.5 text-xs text-[#B8CCE4]">
                <span>প্রতিটি লাইনে নাম লিখে কোলন দিন — যেমন: <strong className="text-white">রাফি: হ্যালো!</strong></span>
                <span className="text-[#7FA0C4]">দুই কণ্ঠে তৈরি হবে</span>
              </div>
            )}

            <textarea
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              rows={8}
              placeholder={
                mode === "dialogue"
                  ? "রাফি: হ্যালো বন্ধুরা, কেমন আছেন?\nনওশীন: আমি ভালো আছি রাফি! আজকের বিষয় দারুণ।"
                  : "এখানে আপনার বাংলা লেখা লিখুন বা মাইক্রোফোন বাটনে চাপ দিয়ে মুখে বলুন..."
              }
              className="mt-3 w-full resize-y rounded-xl border border-[#1B2E4B] bg-[#070E1A] p-4 text-base leading-relaxed text-[#EEF5FF] placeholder:text-[#4F6B8C] focus:border-[#38BDF8] focus:outline-none focus:ring-1 focus:ring-[#38BDF8]"
            />

            {/* Bottom composer bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#7FA0C4]">
                <span className="font-mono-num">{charCount} অক্ষর</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{wordCount} শব্দ</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#7DD3FC]">সীমাহীন ফ্রি</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenVoiceCommand}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243B5C] bg-[#101E33] px-3 py-1.5 text-xs font-medium text-[#CBE2FC] transition-colors hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Mic className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>মুখে বলুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => onTextChange("")}
                  disabled={!text}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#243B5C] bg-[#101E33] px-3 py-1.5 text-xs font-medium text-[#9EB7D4] transition-colors hover:border-rose-400/60 hover:text-rose-200 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>মুছুন</span>
                </button>
              </div>
            </div>

            {/* Generate Primary CTA */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGenerate}
                disabled={isGenerating || !text.trim()}
                className="inline-flex flex-1 min-w-[200px] items-center justify-center gap-2 rounded-xl bg-[#38BDF8] px-6 py-3.5 text-base font-semibold text-[#04111F] transition-all duration-150 hover:bg-[#7DD3FC] active:scale-[0.99] disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>ভয়েস তৈরি হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-5 w-5" />
                    <span>বাংলা ভয়েস তৈরি করুন</span>
                  </>
                )}
              </button>

              {currentAudio && (
                <button
                  type="button"
                  onClick={onSaveCurrentToLibrary}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#243B5C] bg-[#101E33] px-4 py-3.5 text-sm font-medium text-[#D6E6FA] transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookmarkPlus className="h-4 w-4 text-[#38BDF8]" />
                  <span>লাইব্রেরিতে সেভ</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Waveform Audio Output */}
          {currentAudio && currentAudioUrl ? (
            <WaveformPlayer
              audioUrl={currentAudioUrl}
              title={titleInput || currentAudio.title}
              voiceLabel={`${currentAudio.voiceName} · ${currentAudio.styleLabel}`}
              durationHint={currentAudio.durationSec}
              onDownload={onDownloadCurrent}
              onShare={onShareCurrent}
              onSendToVideo={onSendToVideo}
              audioRefExternal={audioRefExternal}
            />
          ) : (
            <div className="rounded-2xl border border-dashed border-[#1E3352] bg-[#091220] px-6 py-9 text-center">
              <Volume2 className="mx-auto h-7 w-7 text-[#38BDF8]/65" />
              <p className="mt-2.5 text-sm font-medium text-[#B8CCE4]">
                আপনার তৈরি করা বাংলা অডিও এখানে প্লে, ডাউনলোড ও শেয়ার করতে পারবেন
              </p>
              <p className="mt-1 text-xs text-[#6786A8]">
                উপরে একটি নমুনা বেছে নিন অথবা নিজের লেখা লিখে “বাংলা ভয়েস তৈরি করুন” বাটনে ক্লিক করুন।
              </p>
            </div>
          )}
        </div>

        {/* Right: Voice & Style Controls */}
        <aside className="lg:col-span-5 space-y-5">
          {mode === "single" ? (
            <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-white">কণ্ঠস্বর নির্বাচন করুন</h3>
                <span className="text-xs text-[#7DD3FC]">{activeVoice.banglaName}</span>
              </div>

              <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {VOICE_PRESETS.map((preset) => {
                  const selected = preset.id === selectedVoiceId;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onVoiceChange(preset.id)}
                      className={`text-left rounded-xl border p-3 transition-all duration-150 cursor-pointer ${
                        selected
                          ? "border-[#38BDF8] bg-[#11243E]"
                          : "border-[#1A2D49] bg-[#091220] hover:border-[#2C4A73]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white">{preset.banglaName}</span>
                        <span className="text-[11px] text-[#7FA0C4]">{preset.genderLabel}</span>
                      </div>
                      <p className="mt-1 text-xs font-medium text-[#7DD3FC]">{preset.toneLabel}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#89A5C5]">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-4">
              <h3 className="text-base font-semibold text-white">সংলাপের দুই বক্তা</h3>

              <div>
                <label className="block text-xs font-medium text-[#8CA8C8] mb-2">বক্তা ১ (রাফি)</label>
                <div className="grid grid-cols-2 gap-2">
                  {VOICE_PRESETS.slice(0, 4).map((preset) => (
                    <button
                      key={`a-${preset.id}`}
                      type="button"
                      onClick={() => onSpeakerAVoiceChange(preset.id)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        speakerAVoiceId === preset.id
                          ? "border-[#38BDF8] bg-[#11243E] text-white"
                          : "border-[#1A2D49] bg-[#091220] text-[#9AB4D3] hover:border-[#2C4A73]"
                      }`}
                    >
                      <div className="font-semibold">{preset.banglaName}</div>
                      <div className="text-[10px] text-[#7FA0C4]">{preset.toneLabel}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#8CA8C8] mb-2">বক্তা ২ (নওশীন)</label>
                <div className="grid grid-cols-2 gap-2">
                  {VOICE_PRESETS.slice(0, 4).map((preset) => (
                    <button
                      key={`b-${preset.id}`}
                      type="button"
                      onClick={() => onSpeakerBVoiceChange(preset.id)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        speakerBVoiceId === preset.id
                          ? "border-[#38BDF8] bg-[#11243E] text-white"
                          : "border-[#1A2D49] bg-[#091220] text-[#9AB4D3] hover:border-[#2C4A73]"
                      }`}
                    >
                      <div className="font-semibold">{preset.banglaName}</div>
                      <div className="text-[10px] text-[#7FA0C4]">{preset.toneLabel}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Speaking Style & Expressive Model */}
          <div className="rounded-2xl border border-[#1E3352] bg-[#0C1627] p-5 space-y-4">
            <div>
              <h3 className="text-base font-semibold text-white">বলার ধরন (স্টাইল)</h3>
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {STYLE_OPTIONS.map((opt) => {
                  const active = opt.id === selectedStyleId;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onStyleChange(opt.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#7DD3FC]"
                          : "border-[#1A2D49] bg-[#091220] text-[#A9C2DE] hover:border-[#2C4A73] hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {mode === "single" && (
              <div className="border-t border-[#172842] pt-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span>এক্সপ্রেসিভ ভয়েস কোয়ালিটি</span>
                  </p>
                  <p className="mt-0.5 text-xs text-[#7FA0C4]">
                    বেশি আবেগপূর্ণ ও নাটকীয় উচ্চারণের জন্য
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={expressive}
                  onClick={() => onExpressiveChange(!expressive)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                    expressive ? "bg-[#38BDF8]" : "bg-[#1E3352]"
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white transition-transform duration-150 ${
                      expressive ? "translate-x-[22px]" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

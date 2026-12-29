import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Loader2,
  Mic,
  Send,
  Trash2,
  Video,
  Volume2,
  Wand2,
} from "lucide-react";
import { ASSETS, type ChatMessage } from "../types";
import { formatBanglaDate, makeId } from "../lib/audio";

interface KuroChatbotProps {
  messages: ChatMessage[];
  onMessagesChange: (next: ChatMessage[]) => void;
  onSendTextToVoice: (text: string) => void;
  onSendTextToVideo: (text: string) => void;
  onSpeakText: (text: string) => Promise<void>;
  onOpenVoiceCommand: () => void;
  onNotify: (msg: string, tone?: "info" | "success" | "error") => void;
}

const STARTER_PROMPTS = [
  "একটি ছোট ও সুন্দর বাংলা মোটিভেশনাল ভয়েসওভার স্ক্রিপ্ট লেখো।",
  "বর্ষার রাত নিয়ে ৪ লাইনের একটি শান্ত বাংলা কবিতা লেখো।",
  "ইউটিউব ভিডিওর জন্য একটি আকর্ষণীয় ৩০ সেকেন্ডের ইন্ট্রো লেখো।",
  "রাফি ও নওশীনের মধ্যে এআই নিয়ে একটি মজার পডকাস্ট সংলাপ লেখো।",
];

export const KuroChatbot: React.FC<KuroChatbotProps> = ({
  messages,
  onMessagesChange,
  onSendTextToVoice,
  onSendTextToVideo,
  onSpeakText,
  onOpenVoiceCommand,
  onNotify,
}) => {
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const sendMessage = async (promptText?: string) => {
    const content = (promptText ?? input).trim();
    if (!content || sending) return;

    const userMsg: ChatMessage = {
      id: makeId("msg"),
      role: "user",
      text: content,
      createdAt: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    onMessagesChange(nextHistory);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "assistant",
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "এআই চ্যাটবট থেকে উত্তর পাওয়া যায়নি।");

      const assistantMsg: ChatMessage = {
        id: makeId("msg"),
        role: "assistant",
        text: data.reply,
        createdAt: Date.now(),
      };
      onMessagesChange([...nextHistory, assistantMsg]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "এআই চ্যাটে সমস্যা হয়েছে।", "error");
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.text);
      setCopiedId(msg.id);
      window.setTimeout(() => setCopiedId(null), 1600);
      onNotify("লেখাটি কপি করা হয়েছে!", "success");
    } catch {
      onNotify("কপি করা যায়নি।", "error");
    }
  };

  const handleSpeak = async (msg: ChatMessage) => {
    setSpeakingId(msg.id);
    try {
      await onSpeakText(msg.text);
    } finally {
      setSpeakingId(null);
    }
  };

  return (
    <div className="space-y-5 animate-kuro-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 overflow-hidden rounded-xl border border-[#38BDF8]/40 bg-[#0B1525] shrink-0">
            <img
              src={ASSETS.logo}
              alt="কুরো এআই"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h2 className="font-display text-2xl font-bold text-white">কুরো এআই চ্যাটবট</h2>
            <p className="text-xs sm:text-sm text-[#8CA8C8]">
              গল্প, কবিতা, পডকাস্ট সংলাপ বা ভয়েসওভার স্ক্রিপ্ট লিখুন এবং এক ক্লিকে ভয়েস বা ভিডিওতে পাঠান।
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => onMessagesChange([])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#243B5C] bg-[#0D1829] px-3 py-2 text-xs font-medium text-[#9EB7D4] hover:border-rose-400/60 hover:text-rose-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>চ্যাট পরিষ্কার করুন</span>
          </button>
        )}
      </div>

      {/* Chat Viewport */}
      <div className="flex h-[560px] flex-col rounded-2xl border border-[#1E3352] bg-[#0C1627] overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center px-4">
              <div className="h-16 w-16 overflow-hidden rounded-2xl border border-[#38BDF8]/35 bg-[#091220] mb-4">
                <img
                  src={ASSETS.logo}
                  alt="Smiling Kuro AI"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <h3 className="text-lg font-semibold text-white">আজ কী তৈরি করতে চান?</h3>
              <p className="mt-1 max-w-md text-xs sm:text-sm text-[#8CA8C8]">
                আপনি যেকোনো প্রশ্ন করতে পারেন বা নিচের একটি দ্রুত আইডিয়া দিয়ে শুরু করতে পারেন।
              </p>

              <div className="mt-5 grid w-full max-w-2xl grid-cols-1 sm:grid-cols-2 gap-2.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-xl border border-[#1D3250] bg-[#091220] px-4 py-3 text-left text-xs sm:text-sm leading-snug text-[#CBE0F7] transition-colors hover:border-[#38BDF8]/60 hover:text-white cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[86%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                    msg.role === "user"
                      ? "bg-[#38BDF8] text-[#04111F]"
                      : "border border-[#1E3352] bg-[#091220] text-[#E6F0FC]"
                  }`}
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.text}</p>
                  <div
                    className={`mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] ${
                      msg.role === "user" ? "text-[#082F49]" : "text-[#7192B5]"
                    }`}
                  >
                    <span>{formatBanglaDate(msg.createdAt)}</span>

                    {msg.role === "assistant" && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleSpeak(msg)}
                          disabled={speakingId === msg.id}
                          className="inline-flex items-center gap-1 rounded-md border border-[#1E3352] bg-[#101F36] px-2 py-1 text-[11px] font-medium text-[#7DD3FC] hover:border-[#38BDF8] hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {speakingId === msg.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Volume2 className="h-3 w-3" />
                          )}
                          <span>শুনুন</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendTextToVoice(msg.text)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#1E3352] bg-[#101F36] px-2 py-1 text-[11px] font-medium text-[#D6E6FA] hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Wand2 className="h-3 w-3 text-[#38BDF8]" />
                          <span>ভয়েসে পাঠান</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendTextToVideo(msg.text)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#1E3352] bg-[#101F36] px-2 py-1 text-[11px] font-medium text-[#D6E6FA] hover:border-[#38BDF8] hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Video className="h-3 w-3 text-[#38BDF8]" />
                          <span>ভিডিও</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopy(msg)}
                          aria-label="কপি করুন"
                          className="inline-flex items-center justify-center rounded-md border border-[#1E3352] bg-[#101F36] p-1 text-[#9EB7D4] hover:text-white cursor-pointer"
                        >
                          {copiedId === msg.id ? (
                            <Check className="h-3 w-3 text-[#38BDF8]" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#1E3352] bg-[#091220] px-4 py-3 text-sm text-[#8CA8C8]">
                <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
                <span>কুরো এআই ভাবছে...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="border-t border-[#172842] bg-[#08101E] p-3.5"
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenVoiceCommand}
              aria-label="মুখে বলুন"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#243B5C] bg-[#0E1B30] text-[#38BDF8] transition-colors hover:border-[#38BDF8] cursor-pointer"
            >
              <Mic className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="বাংলায় কিছু জিজ্ঞেস করুন বা স্ক্রিপ্ট লিখতে বলুন..."
              className="flex-1 min-w-0 rounded-xl border border-[#1D3250] bg-[#0C1627] px-4 py-2.5 text-sm text-white placeholder:text-[#557191] focus:border-[#38BDF8] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="পাঠান"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#38BDF8] px-5 text-sm font-semibold text-[#04111F] transition-colors hover:bg-[#7DD3FC] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">পাঠান</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

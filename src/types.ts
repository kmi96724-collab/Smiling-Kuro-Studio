export const ASSETS = {
  logo: "/src/assets/images/smiling_kuro_logo_1798530391435.jpg",
  splashBg: "/src/assets/images/splash_studio_bg_1798530391521.jpg",
  auroraBg: "/src/assets/images/video_theme_aurora_1798530392451.jpg",
  starlightBg: "/src/assets/images/video_theme_starlight_1798530392735.jpg",
} as const;

export type StudioTab = "tts" | "video" | "chat" | "library";

export type TtsMode = "single" | "dialogue";

export type GeminiVoiceName = "Charon" | "Puck" | "Kore" | "Fenrir" | "Zephyr";

export interface VoicePreset {
  id: string;
  banglaName: string;
  englishName: string;
  voice: GeminiVoiceName;
  genderLabel: string;
  toneLabel: string;
  description: string;
  defaultStyle: string;
  accentHex: string;
}

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: "nawsheen",
    banglaName: "নওশীন",
    englishName: "Nawsheen",
    voice: "Kore",
    genderLabel: "নারী কণ্ঠ",
    toneLabel: "স্পষ্ট ও মিষ্টি",
    description: "গল্প, উপস্থাপনা ও সাধারণ পাঠের জন্য অত্যন্ত সাবলীল",
    defaultStyle: "Warm, clear, articulate female Bengali narrator",
    accentHex: "#38BDF8",
  },
  {
    id: "arnab",
    banglaName: "অর্ণব",
    englishName: "Arnab",
    voice: "Charon",
    genderLabel: "পুরুষ কণ্ঠ",
    toneLabel: "গভীর ও গম্ভীর",
    description: "সংবাদ পাঠ, ডকুমেন্টারি ও তথ্যভিত্তিক ভিডিওর জন্য সেরা",
    defaultStyle: "Deep, authoritative, calm male Bengali news anchor and documentary narrator",
    accentHex: "#0EA5E9",
  },
  {
    id: "rahat",
    banglaName: "রাহাত",
    englishName: "Rahat",
    voice: "Puck",
    genderLabel: "পুরুষ কণ্ঠ",
    toneLabel: "প্রাণবন্ত ও তরুণ",
    description: "ইউটিউব ভ্লগ, পডকাস্ট ও মজাদার কনটেন্টের জন্য দারুণ",
    defaultStyle: "Energetic, friendly, youthful male Bengali podcast host",
    accentHex: "#7DD3FC",
  },
  {
    id: "tasnim",
    banglaName: "তাসনিম",
    englishName: "Tasnim",
    voice: "Zephyr",
    genderLabel: "নারী কণ্ঠ",
    toneLabel: "নরম ও শান্ত",
    description: "কবিতা আবৃত্তি, অডিওবুক ও প্রশান্তিময় বর্ণনার জন্য",
    defaultStyle: "Soft, gentle, soothing female Bengali poetry and audiobook reader",
    accentHex: "#60A5FA",
  },
  {
    id: "irfan",
    banglaName: "ইরফান",
    englishName: "Irfan",
    voice: "Fenrir",
    genderLabel: "পুরুষ কণ্ঠ",
    toneLabel: "দৃঢ় ও নাটকীয়",
    description: "মোটিভেশনাল বক্তব্য, ট্রেলার ও গল্পের নাটকীয় অংশে",
    defaultStyle: "Powerful, expressive, dramatic male Bengali motivational storyteller",
    accentHex: "#0284C7",
  },
  {
    id: "sumaiya",
    banglaName: "সুমাইয়া",
    englishName: "Sumaiya",
    voice: "Kore",
    genderLabel: "নারী কণ্ঠ",
    toneLabel: "আন্তরিক শিক্ষক",
    description: "অনলাইন ক্লাস, টিউটোরিয়াল ও সহজ ব্যাখ্যার জন্য উপযোগী",
    defaultStyle: "Patient, encouraging, crystal-clear female Bengali educator explaining calmly",
    accentHex: "#38BDF8",
  },
];

export interface StyleOption {
  id: string;
  label: string;
  prompt: string;
}

export const STYLE_OPTIONS: StyleOption[] = [
  { id: "natural", label: "স্বাভাবিক", prompt: "Natural, warm, clear standard Bengali speech" },
  { id: "news", label: "সংবাদ পাঠ", prompt: "Crisp, formal, balanced television news anchor delivery" },
  { id: "story", label: "গল্প বলা", prompt: "Engaging, emotional storyteller with natural pauses" },
  { id: "poetry", label: "কবিতা ও শান্ত", prompt: "Slow, soothing, poetic and reflective Bengali recitation" },
  { id: "energetic", label: "উৎসাহব্যঞ্জক", prompt: "Bright, upbeat, motivating and energetic host" },
  { id: "dramatic", label: "নাটকীয়", prompt: "Deep, cinematic, suspenseful dramatic narration" },
];

export interface SampleScript {
  id: string;
  title: string;
  mode: TtsMode;
  styleId: string;
  voiceId: string;
  text: string;
}

export const SAMPLE_SCRIPTS: SampleScript[] = [
  {
    id: "welcome",
    title: "পরিচিতি",
    mode: "single",
    styleId: "natural",
    voiceId: "nawsheen",
    text: "স্বাগতম স্মাইলিং কুরো স্টুডিওতে! এখানে আপনি যেকোনো বাংলা লেখাকে খুব সহজেই প্রাকৃতিক ও সুন্দর কণ্ঠস্বরে রূপান্তর করতে পারবেন। আপনার পছন্দের ভয়েস বেছে নিন, সরাসরি শুনুন, ডাউনলোড করুন এবং বন্ধুদের সাথে শেয়ার করুন।",
  },
  {
    id: "news",
    title: "সংবাদ পাঠ",
    mode: "single",
    styleId: "news",
    voiceId: "arnab",
    text: "শুভ সন্ধ্যা। এখন শুনছেন রাতের প্রধান সংবাদ। প্রযুক্তির অগ্রগতির সাথে সাথে বাংলা ভাষায় এআই ভয়েস ও ডিজিটাল কনটেন্ট নির্মাণে এসেছে নতুন দিগন্ত। এখন ঘরে বসেই নির্মাতারা উচ্চমানের অডিও ও অ্যানিমেশন ভিডিও তৈরি করতে পারছেন।",
  },
  {
    id: "poetry",
    title: "কবিতা",
    mode: "single",
    styleId: "poetry",
    voiceId: "tasnim",
    text: "আকাশের নীল ছুঁয়ে ভেসে যায় সাদা মেঘের ভেলা, সন্ধ্যা নামলে তারার আলোয় জমে ওঠে নীরব খেলা। শব্দ যখন সুর খুঁজে পায়, তখন প্রতিটি লাইন হয়ে ওঠে এক নতুন গল্প।",
  },
  {
    id: "motivation",
    title: "মোটিভেশন",
    mode: "single",
    styleId: "dramatic",
    voiceId: "irfan",
    text: "স্বপ্ন বড় দেখো, আর প্রতিদিন ছোট ছোট পদক্ষেপে এগিয়ে যাও। আজকের কঠিন পরিশ্রমই আগামীকাল তোমার সাফল্যের গল্প লিখবে। থেমে থেকো না, কারণ তোমার সেরা সময় এখনো সামনে!",
  },
  {
    id: "podcast",
    title: "পডকাস্ট সংলাপ",
    mode: "dialogue",
    styleId: "energetic",
    voiceId: "rahat",
    text: "রাফি: হ্যালো বন্ধুরা, আজকের পডকাস্টে সবাইকে স্বাগতম! আমাদের সাথে আছেন নওশীন।\nনওশীন: ধন্যবাদ রাফি! আজ আমরা কথা বলব বাংলা কনটেন্ট ক্রিয়েটরদের জন্য এআই ভয়েস ও অ্যানিমেশন কতটা সহজ হয়ে উঠেছে তা নিয়ে।\nরাফি: একদম ঠিক, এখন যেকোনো আইডিয়াকে মিনিটেই ভয়েস আর ভিডিওতে রূপ দেওয়া সম্ভব।",
  },
];

export interface GeneratedAudioItem {
  id: string;
  title: string;
  text: string;
  mode: TtsMode;
  voiceId: string;
  voiceName: string;
  styleLabel: string;
  model: string;
  durationSec: number;
  createdAt: number;
  mimeType: string;
}

export type CartoonEnvironment =
  | "office"
  | "cafe"
  | "home"
  | "doorway"
  | "bedroom"
  | "kitchen"
  | "park"
  | "classroom"
  | "street"
  | "studio"
  | "village"
  | "beach"
  | "hospital"
  | "library";

export type CartoonTimeOfDay = "day" | "morning" | "evening" | "night" | "sunset";
export type CartoonWeather = "clear" | "rain" | "cloudy";
export type CartoonSeating = "seated" | "standing";
export type CartoonMood = "normal" | "happy" | "sad" | "tense" | "mystery";
export type CartoonCameraShot = "wide" | "medium" | "closeup";

export interface CartoonEnvironmentSpec {
  base: CartoonEnvironment;
  label: string;
  timeOfDay: CartoonTimeOfDay;
  weather: CartoonWeather;
  mood?: CartoonMood;
  wallColor: string;
  accentColor: string;
  seating: CartoonSeating;
  props: string[];
}

export type CartoonHairStyle = "swept" | "curly" | "bald" | "short" | "long" | "bun";

export type CartoonAction =
  | "talking"
  | "pointing"
  | "happy"
  | "surprised"
  | "thinking"
  | "worried"
  | "sad";

export interface CartoonCharacter {
  id: string;
  name: string;
  gender: "male" | "female";
  hairStyle: CartoonHairStyle;
  hasMustache: boolean;
  shirtColor: string;
  skinTone: string;
  voice?: GeminiVoiceName;
}

export const CARTOON_ENVIRONMENTS: Array<{ id: CartoonEnvironment; label: string }> = [
  { id: "office", label: "অফিস মিটিং রুম" },
  { id: "cafe", label: "ক্যাফে / চায়ের দোকান" },
  { id: "home", label: "ঘর / বসার ঘর" },
  { id: "doorway", label: "ফ্ল্যাটের দরজা / বারান্দা" },
  { id: "bedroom", label: "শোবার ঘর" },
  { id: "kitchen", label: "রান্নাঘর" },
  { id: "park", label: "পার্ক / প্রকৃতি" },
  { id: "village", label: "গ্রাম / নদীপাড়" },
  { id: "beach", label: "সমুদ্র সৈকত" },
  { id: "classroom", label: "শ্রেণিকক্ষ" },
  { id: "library", label: "লাইব্রেরি" },
  { id: "hospital", label: "হাসপাতাল" },
  { id: "street", label: "শহরের রাস্তা" },
  { id: "studio", label: "পডকাস্ট স্টুডিও" },
];

export const CARTOON_ACTIONS: Array<{ id: CartoonAction; label: string }> = [
  { id: "talking", label: "কথা বলা" },
  { id: "pointing", label: "আঙুল দেখানো" },
  { id: "happy", label: "হাসিমুখ" },
  { id: "surprised", label: "অবাক হওয়া" },
  { id: "thinking", label: "চিন্তাশীল" },
  { id: "worried", label: "চিন্তিত / ভীত" },
  { id: "sad", label: "দুঃখিত" },
];

export const CARTOON_HAIR_STYLES: Array<{ id: CartoonHairStyle; label: string }> = [
  { id: "swept", label: "সাজানো চুল" },
  { id: "curly", label: "কোঁকড়া চুল" },
  { id: "short", label: "ছোট চুল" },
  { id: "bald", label: "টাক মাথা" },
  { id: "long", label: "লম্বা চুল" },
  { id: "bun", label: "খোঁপা" },
];

export interface VideoScene {
  id: string;
  heading: string;
  caption: string;
  spokenText?: string;
  speechType?: "dialogue" | "narration";
  cameraShot?: CartoonCameraShot;
  visualNote?: string;
  durationSec: number;
  startSec?: number;
  endSec?: number;
  environment?: CartoonEnvironment;
  environmentSpec?: CartoonEnvironmentSpec;
  speakerId?: string;
  action?: CartoonAction;
  presentCharacterIds?: string[];
}

export type VideoAspect = "16:9" | "9:16" | "1:1";
export type VideoThemeId = "cartoon" | "aurora" | "starlight" | "wave" | "minimal";
export type VideoAnimationId = "fade-up" | "typewriter" | "slide" | "focus";

export interface SavedVideoProject {
  id: string;
  title: string;
  aspect: VideoAspect;
  theme: VideoThemeId;
  animation: VideoAnimationId;
  scenes: VideoScene[];
  characters?: CartoonCharacter[];
  updatedAt: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: number;
}

export interface ToastNotice {
  id: string;
  message: string;
  tone: "info" | "success" | "error";
}

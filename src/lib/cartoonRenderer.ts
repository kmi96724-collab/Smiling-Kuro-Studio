import type {
  CartoonAction,
  CartoonCharacter,
  CartoonEnvironment,
  CartoonEnvironmentSpec,
  CartoonHairStyle,
  CartoonSeating,
  CartoonTimeOfDay,
  CartoonWeather,
  GeminiVoiceName,
  VideoScene,
} from "../types";
import { makeId } from "./audio";

const INK = "#14191F";

const DEFAULT_SHIRTS = ["#8CB7E8", "#2E8B57", "#DCE3EA", "#6C768F", "#E07A5F", "#8A7DB8"];
const DEFAULT_SKINS = ["#E6AD91", "#D99B7C", "#EBB699", "#C88A69"];
const DEFAULT_HAIRS: CartoonHairStyle[] = ["swept", "curly", "bald", "short", "long", "bun"];
const MALE_VOICES: GeminiVoiceName[] = ["Puck", "Charon", "Fenrir"];
const FEMALE_VOICES: GeminiVoiceName[] = ["Kore", "Zephyr"];

const FEMALE_NAME_HINTS = [
  "নওশীন", "মিনা", "সুমাইয়া", "সুমাইয়া", "তাসনিম", "রিয়া", "রিয়া", "সারা", "তানজিনা",
  "ফারহানা", "নুসরাত", "আয়েশা", "আয়েশা", "জারা", "মা", "দিদি", "আপু", "মেয়ে", "মেয়ে", "বোন",
  "রুমা", "নীলা", "প্রিয়া", "প্রিয়া", "মিথিলা", "তমা", "সাদিয়া", "সাদিয়া", "রানী", "সীমা",
  "lisa", "sara", "mina", "nawsheen", "tina", "maya", "anika",
];

export function detectEnvironmentFromText(text: string): CartoonEnvironment {
  const lower = text.toLowerCase();
  if (/দরজা|ফ্ল্যাটের দরজা|কলিং বেল|করিডোর|সিঁড়ি|সিঁড়ি|বারান্দা|ফ্ল্যাট|door|doorway|apartment|hallway|corridor/.test(lower)) return "doorway";
  if (/শোবার ঘর|বেডরুম|বিছানা|বালিশ|কম্বল|bedroom|bed/.test(lower)) return "bedroom";
  if (/রান্নাঘর|চুলা|রান্না|কিচেন|kitchen|stove/.test(lower)) return "kitchen";
  if (/হাসপাতাল|ডাক্তার|রোগী|নার্স|ক্লিনিক|hospital|doctor|nurse|clinic/.test(lower)) return "hospital";
  if (/লাইব্রেরি|পাঠাগার|library/.test(lower)) return "library";
  if (/সমুদ্র|সৈকত|সাগর|ঢেউ|কক্সবাজার|beach|sea|ocean/.test(lower)) return "beach";
  if (/গ্রাম|নদী|নৌকা|খেত|ধান|মাঠ|পল্লী|গ্রামের|village|river|boat/.test(lower)) return "village";
  if (/অফিস|মিটিং|বস|প্রজেক্ট|চাকরি|বাজেট|ম্যানেজার|কম্পানি|office|meeting|boss/.test(lower)) return "office";
  if (/ক্যাফে|চায়ের|চায়ের|চা |কফি|দোকান|রেস্তোরাঁ|cafe|coffee|tea/.test(lower)) return "cafe";
  if (/স্কুল|ক্লাস|শিক্ষক|ছাত্র|পরীক্ষা|কলেজ|শ্রেণি|school|class|teacher|student/.test(lower)) return "classroom";
  if (/পার্ক|বাগান|গাছ|ফুল|প্রকৃতি|park|garden|nature/.test(lower)) return "park";
  if (/রাস্তা|শহর|বাজার|বাস|ট্রেন|গাড়ি|গাড়ি|street|road|city|market/.test(lower)) return "street";
  if (/স্টুডিও|পডকাস্ট|মাইক|লাইভ|রেকর্ড|ইউটিউব|studio|podcast|mic/.test(lower)) return "studio";
  if (/বাসা|ঘর|বাড়ি|বাড়ি|রুম|বাবা|পরিবার|ড্রয়িং|সোফা|home|house|room|family/.test(lower)) return "home";
  return "home";
}

export function detectEnvironmentSpecFromText(
  text: string,
  fallbackBase?: CartoonEnvironment
): CartoonEnvironmentSpec {
  const lower = text.toLowerCase();
  const base = fallbackBase || detectEnvironmentFromText(text);

  let timeOfDay: CartoonTimeOfDay = "day";
  if (/রাত|রাতের|অন্ধকার|তারা|চাঁদ|মধ্যরাত|ঘুম|night|moon|star|midnight/.test(lower)) {
    timeOfDay = "night";
  } else if (/সন্ধ্যা|সাঁঝ|গোধূলি|বিকেল|evening|sunset|dusk/.test(lower)) {
    timeOfDay = "sunset";
  } else if (/সকাল|ভোর|সূর্যোদয়|সূর্যোদয়|morning|dawn/.test(lower)) {
    timeOfDay = "morning";
  }

  let weather: CartoonWeather = "clear";
  if (/বৃষ্টি|বর্ষা|ভিজ|ঝড়|ঝড়|ছাতা|rain|storm|umbrella/.test(lower)) weather = "rain";
  else if (/মেঘ|কুয়াশা|কুয়াশা|cloud|fog/.test(lower)) weather = "cloudy";

  let mood: CartoonEnvironmentSpec["mood"] = "normal";
  if (/ভয়|ভয়|আতঙ্ক|চমকে|অবাক|সাবধান|বিপদ|রহস্য|টেনশন|কান্না|কাঁদ/.test(lower)) mood = "tense";
  else if (/দুঃখ|কষ্ট|মারা|বিদায়|বিদায়|একা|sad|cry/.test(lower)) mood = "sad";
  else if (/হাসি|আনন্দ|খুশি|দারুণ|মজা|উৎসব/.test(lower)) mood = "happy";
  else if (timeOfDay === "night" && base === "doorway") mood = "mystery";

  const isStandingEnv = ["park", "village", "beach", "street", "doorway", "kitchen"].includes(base);
  const seating: CartoonSeating =
    /দাঁড়িয়ে|দাঁড়িয়ে|হাঁট|দৌড়|দৌড়|খেল|দরজা/.test(lower) || isStandingEnv ? "standing" : "seated";

  const props: string[] = [];
  if (weather === "rain") props.push("rain");
  if (/ছাতা|umbrella/.test(lower)) props.push("umbrella");
  if (/ল্যাপটপ|কম্পিউটার|laptop|computer/.test(lower) || base === "office") props.push("laptop");
  if (/চা |চায়ের|চায়ের|কফি|tea|coffee/.test(lower) || base === "cafe") props.push("teacup");
  if (/বই|পড়া|পড়া|book/.test(lower) || base === "library" || base === "classroom") props.push("books");
  if (/ফুল|flower/.test(lower) || base === "park") props.push("flowers");
  if (/নৌকা|boat/.test(lower) || base === "village") props.push("boat");
  if (/নদী|river/.test(lower) || base === "village") props.push("river");
  if (/ফ্যান|fan/.test(lower) || base === "home" || base === "bedroom") props.push("fan");
  if (/ঘড়ি|ঘড়ি|clock/.test(lower) || base === "classroom" || base === "hospital") props.push("clock");
  if (base === "doorway") props.push("door", "lamp");
  if (base === "bedroom") props.push("bed", "lamp");
  if (timeOfDay === "night") props.push("moon", "stars");
  else if (["park", "village", "beach", "street"].includes(base)) props.push("sun", "cloud");

  const labelMap: Record<CartoonEnvironment, string> = {
    office: "অফিস মিটিং রুম",
    cafe: "ক্যাফে / চায়ের দোকান",
    home: "ঘর / বসার ঘর",
    doorway: "ফ্ল্যাটের দরজা",
    bedroom: "শোবার ঘর",
    kitchen: "রান্নাঘর",
    park: "পার্ক / প্রকৃতি",
    village: "গ্রাম / নদীপাড়",
    beach: "সমুদ্র সৈকত",
    classroom: "শ্রেণিকক্ষ",
    library: "লাইব্রেরি",
    hospital: "হাসপাতাল",
    street: "শহরের রাস্তা",
    studio: "পডকাস্ট স্টুডিও",
  };

  const timePrefix =
    timeOfDay === "night"
      ? "রাতের "
      : timeOfDay === "sunset"
      ? "সন্ধ্যার "
      : timeOfDay === "morning"
      ? "সকালের "
      : "";
  const weatherPrefix = weather === "rain" ? "বৃষ্টির " : "";

  const wallColorMap: Record<CartoonEnvironment, string> = {
    office: "#F0F0A8",
    cafe: "#F5DFC2",
    home: "#DCEBD9",
    doorway: "#D5D9DF",
    bedroom: "#E4DFF0",
    kitchen: "#F3EAE0",
    park: "#5BB8F5",
    village: "#7CC7F0",
    beach: "#5CC0F2",
    classroom: "#F4EFE1",
    library: "#EADAC2",
    hospital: "#E3F2F6",
    street: "#85B1D6",
    studio: "#16243A",
  };

  return {
    base,
    label: `${weatherPrefix}${timePrefix}${labelMap[base]}`,
    timeOfDay,
    weather,
    mood,
    wallColor: timeOfDay === "night" && base !== "studio" ? "#1E2B40" : wallColorMap[base],
    accentColor: timeOfDay === "night" ? "#38BDF8" : "#FDE68A",
    seating,
    props: Array.from(new Set(props)),
  };
}

function isLikelyFemaleName(name: string): boolean {
  const lower = name.toLowerCase();
  return FEMALE_NAME_HINTS.some((hint) => lower.includes(hint));
}

function makeCharacter(name: string, index: number): CartoonCharacter {
  const female = isLikelyFemaleName(name);
  const hairStyle: CartoonHairStyle = female
    ? index % 2 === 0
      ? "long"
      : "bun"
    : DEFAULT_HAIRS[index % 4];
  const voice: GeminiVoiceName = female
    ? FEMALE_VOICES[index % FEMALE_VOICES.length]
    : MALE_VOICES[index % MALE_VOICES.length];

  return {
    id: `c${index + 1}`,
    name,
    gender: female ? "female" : "male",
    hairStyle,
    hasMustache: !female && index === 1,
    shirtColor: DEFAULT_SHIRTS[index % DEFAULT_SHIRTS.length],
    skinTone: DEFAULT_SKINS[index % DEFAULT_SKINS.length],
    voice,
  };
}

export function getDefaultCartoonData(): {
  title: string;
  characters: CartoonCharacter[];
  scenes: VideoScene[];
} {
  const characters: CartoonCharacter[] = [
    {
      id: "c1",
      name: "রাফি",
      gender: "male",
      hairStyle: "swept",
      hasMustache: false,
      shirtColor: "#8CB7E8",
      skinTone: "#E6AD91",
      voice: "Puck",
    },
    {
      id: "c2",
      name: "কবির",
      gender: "male",
      hairStyle: "short",
      hasMustache: true,
      shirtColor: "#2E8B57",
      skinTone: "#D99B7C",
      voice: "Charon",
    },
    {
      id: "c3",
      name: "তানভীর",
      gender: "male",
      hairStyle: "curly",
      hasMustache: false,
      shirtColor: "#DCE3EA",
      skinTone: "#EBB699",
      voice: "Fenrir",
    },
    {
      id: "c4",
      name: "রহমান স্যার",
      gender: "male",
      hairStyle: "bald",
      hasMustache: false,
      shirtColor: "#6C768F",
      skinTone: "#D99B7C",
      voice: "Charon",
    },
  ];

  const officeSpec = detectEnvironmentSpecFromText("অফিস মিটিং", "office");

  const scenes: VideoScene[] = [
    {
      id: makeId("sc"),
      heading: "অফিস মিটিং",
      caption: "রাফি: আমাদের নতুন প্রজেক্টটা এই সপ্তাহেই শুরু করতে হবে, সবাই প্রস্তুত তো?",
      durationSec: 5,
      environment: "office",
      environmentSpec: officeSpec,
      speakerId: "c1",
      action: "pointing",
      presentCharacterIds: ["c1", "c2", "c3", "c4"],
    },
    {
      id: makeId("sc"),
      heading: "পরিকল্পনা আলোচনা",
      caption: "রহমান স্যার: ভালো কথা রাফি, তবে বাজেট আর সময়টা আগে ঠিক করে নেওয়া জরুরি।",
      durationSec: 5,
      environment: "office",
      environmentSpec: officeSpec,
      speakerId: "c4",
      action: "thinking",
      presentCharacterIds: ["c1", "c2", "c3", "c4"],
    },
    {
      id: makeId("sc"),
      heading: "দলের সিদ্ধান্ত",
      caption: "তানভীর: দারুণ আইডিয়া! আমরা সবাই মিলে কাজ করলে সময়ের আগেই শেষ হবে।",
      durationSec: 4.5,
      environment: "office",
      environmentSpec: officeSpec,
      speakerId: "c3",
      action: "happy",
      presentCharacterIds: ["c1", "c2", "c3", "c4"],
    },
  ];

  return {
    title: "অফিসের নতুন প্রজেক্ট",
    characters,
    scenes,
  };
}

export function parseScriptToCartoon(raw: string): {
  characters: CartoonCharacter[];
  scenes: VideoScene[];
  environment: CartoonEnvironment;
} {
  const cleaned = raw.trim();
  if (!cleaned) {
    const def = getDefaultCartoonData();
    return {
      characters: def.characters,
      scenes: def.scenes,
      environment: "office",
    };
  }

  const globalSpec = detectEnvironmentSpecFromText(cleaned);
  const rawLines = cleaned
    .split(/\r?\n|(?<=[।?!])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  const charMap = new Map<string, CartoonCharacter>();
  const scenes: VideoScene[] = [];

  for (const line of rawLines.slice(0, 10)) {
    const colonIdx = line.indexOf(":");
    const bColonIdx = line.indexOf("ঃ");
    const splitIdx =
      colonIdx > 0 && colonIdx < 28
        ? colonIdx
        : bColonIdx > 0 && bColonIdx < 28
        ? bColonIdx
        : -1;

    let speakerName = "";
    let spoken = line;
    if (splitIdx > 0) {
      speakerName = line.slice(0, splitIdx).trim();
      const rest = line.slice(splitIdx + 1).trim();
      if (rest) spoken = rest;
    }

    if (speakerName && !charMap.has(speakerName) && charMap.size < 6) {
      charMap.set(speakerName, makeCharacter(speakerName, charMap.size));
    }

    const lineSpec = detectEnvironmentSpecFromText(line);
    const hasExplicitPlace = /অফিস|মিটিং|ক্যাফে|চা |কফি|স্কুল|ক্লাস|পার্ক|বাগান|গ্রাম|নদী|সমুদ্র|সৈকত|হাসপাতাল|লাইব্রেরি|রাস্তা|শহর|স্টুডিও|পডকাস্ট|বাসা|ঘর/.test(
      line
    );
    const spec: CartoonEnvironmentSpec = hasExplicitPlace ? lineSpec : {
      ...globalSpec,
      timeOfDay: /রাত|সন্ধ্যা|সকাল|ভোর/.test(line) ? lineSpec.timeOfDay : globalSpec.timeOfDay,
      weather: /বৃষ্টি|মেঘ/.test(line) ? lineSpec.weather : globalSpec.weather,
    };

    let action: CartoonAction = "talking";
    if (/!|দারুণ|খুশি|হাসি|বাহ|চমৎকার|ভালো/.test(spoken)) action = "happy";
    else if (/কেন|কীভাবে|হবে\?|সত্যি|অবাক|\?/.test(spoken)) action = "surprised";
    else if (/মনে হয়|চিন্তা|ভাব|হয়তো|কিন্তু|যদি/.test(spoken)) action = "thinking";
    else if (/তুমি|আপনি|ওই|এখন|শুরু|অবশ্যই|শোনো/.test(spoken)) action = "pointing";

    const speakerObj = speakerName ? charMap.get(speakerName) : undefined;
    scenes.push({
      id: makeId("sc"),
      heading: speakerName || spec.label,
      caption: speakerName ? `${speakerName}: ${spoken}` : spoken,
      durationSec: Math.max(3, Math.min(9, Math.ceil(spoken.length / 14))),
      environment: spec.base,
      environmentSpec: spec,
      speakerId: speakerObj?.id || "",
      action,
      presentCharacterIds: [],
    });
  }

  let characters = Array.from(charMap.values());
  if (characters.length === 0) {
    const fallbackNames =
      globalSpec.base === "park" || globalSpec.base === "village" || globalSpec.base === "beach"
        ? ["অর্ণব", "মিনা"]
        : globalSpec.base === "classroom"
        ? ["স্যার", "রাফি"]
        : globalSpec.base === "hospital"
        ? ["ডাক্তার", "রোগী"]
        : globalSpec.base === "cafe"
        ? ["রাফি", "কবির"]
        : globalSpec.base === "home"
        ? ["নওশীন", "রাফি"]
        : ["রাফি", "নওশীন"];
    characters = fallbackNames.map((nm, i) => makeCharacter(nm, i));
  }

  const allIds = characters.map((c) => c.id);
  const finalizedScenes = scenes.map((sc, i) => ({
    ...sc,
    speakerId: sc.speakerId || characters[i % characters.length].id,
    presentCharacterIds:
      sc.presentCharacterIds && sc.presentCharacterIds.length > 0 ? sc.presentCharacterIds : allIds,
  }));

  return {
    characters,
    scenes: finalizedScenes,
    environment: globalSpec.base,
  };
}

function darkenHex(hex: string, amount = 0.22): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#334155";
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `rgb(${r}, ${g}, ${b})`;
}

function lightenHex(hex: string, amount = 0.16): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#94A3B8";
  const r = Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) + (255 - parseInt(clean.slice(0, 2), 16)) * amount));
  const g = Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) + (255 - parseInt(clean.slice(2, 4), 16)) * amount));
  const b = Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) + (255 - parseInt(clean.slice(4, 6), 16)) * amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  timeOfDay: CartoonTimeOfDay,
  weather: CartoonWeather,
  t: number
) {
  const sky = ctx.createLinearGradient(x, y, x, y + h);
  if (timeOfDay === "night") {
    sky.addColorStop(0, "#0B152B");
    sky.addColorStop(0.6, "#162A4F");
    sky.addColorStop(1, "#2A4069");
  } else if (timeOfDay === "sunset" || timeOfDay === "evening") {
    sky.addColorStop(0, "#3B5B8C");
    sky.addColorStop(0.5, "#E08B6D");
    sky.addColorStop(1, "#FAD7A0");
  } else if (timeOfDay === "morning") {
    sky.addColorStop(0, "#5EB5E0");
    sky.addColorStop(0.65, "#C5E8F7");
    sky.addColorStop(1, "#FFF2CE");
  } else if (weather === "rain" || weather === "cloudy") {
    sky.addColorStop(0, "#53697D");
    sky.addColorStop(0.65, "#8EA2B3");
    sky.addColorStop(1, "#C6D3DC");
  } else {
    sky.addColorStop(0, "#1FB5B0");
    sky.addColorStop(0.55, "#5CE1C9");
    sky.addColorStop(0.85, "#E0EEF0");
    sky.addColorStop(1, "#C3CBE6");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(x, y, w, h);

  // Stars & crescent moon at night
  if (timeOfDay === "night") {
    ctx.fillStyle = "#FFFDE7";
    for (let i = 0; i < 18; i++) {
      const sx = x + ((i * 73) % Math.max(10, w));
      const sy = y + ((i * 41) % Math.max(10, h * 0.65));
      const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(t * 2 + i));
      ctx.globalAlpha = twinkle;
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 3 === 0 ? 2.4 : 1.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Crescent moon
    const mx = x + w * 0.78;
    const my = y + h * 0.24;
    ctx.fillStyle = "#FFF3C4";
    ctx.beginPath();
    ctx.arc(mx, my, Math.min(w, h) * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0E1D3B";
    ctx.beginPath();
    ctx.arc(mx + Math.min(w, h) * 0.032, my - Math.min(w, h) * 0.02, Math.min(w, h) * 0.072, 0, Math.PI * 2);
    ctx.fill();
  } else if (weather === "clear") {
    const sx = timeOfDay === "sunset" ? x + w * 0.5 : x + w * 0.8;
    const sy = timeOfDay === "sunset" ? y + h * 0.62 : y + h * 0.22;
    ctx.fillStyle = timeOfDay === "sunset" ? "#FFD166" : "#FFF1A8";
    ctx.beginPath();
    ctx.arc(sx, sy, Math.min(w, h) * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  // Clouds
  if (weather === "cloudy" || weather === "rain" || timeOfDay === "day" || timeOfDay === "morning") {
    ctx.fillStyle =
      weather === "rain" || weather === "cloudy"
        ? "rgba(92, 108, 122, 0.78)"
        : "rgba(255, 255, 255, 0.82)";
    for (let i = 0; i < 3; i++) {
      const cx = x + (((i * 0.36 * w + t * 14) % (w + 160)) - 60);
      const cy = y + h * (0.16 + (i % 2) * 0.11);
      const r = Math.min(w, h) * 0.07;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.arc(cx + r * 0.9, cy - r * 0.22, r * 1.15, 0, Math.PI * 2);
      ctx.arc(cx + r * 1.9, cy + r * 0.05, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSkylineWindow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  blindRatio: number,
  spec: CartoonEnvironmentSpec,
  t: number
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  drawSkyBackdrop(ctx, x, y, w, h, spec.timeOfDay, spec.weather, t);

  // Skyline silhouettes
  ctx.fillStyle = spec.timeOfDay === "night" ? "#0E1626" : "#8C91C9";
  const bw = w / 11;
  const heights = [0.42, 0.56, 0.34, 0.68, 0.45, 0.78, 0.52, 0.39, 0.62, 0.46, 0.55];
  heights.forEach((hr, idx) => {
    const bh = h * hr * 0.58;
    const bx = x + idx * bw;
    ctx.fillRect(bx, y + h - bh, bw + 1, bh);
    if (idx === 5) {
      ctx.fillRect(bx + bw * 0.32, y + h - bh - 14, bw * 0.36, 14);
      ctx.fillRect(bx + bw * 0.45, y + h - bh - 26, bw * 0.1, 14);
    }
    if (spec.timeOfDay === "night" && idx % 2 === 0) {
      ctx.fillStyle = "#FBE9A6";
      ctx.fillRect(bx + bw * 0.3, y + h - bh + 12, bw * 0.25, 8);
      ctx.fillStyle = "#0E1626";
    }
  });

  // Glass reflections
  ctx.fillStyle = spec.timeOfDay === "night" ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.28)";
  ctx.beginPath();
  ctx.moveTo(x + w * 0.14, y + h);
  ctx.lineTo(x + w * 0.24, y + h);
  ctx.lineTo(x + w * 0.45, y);
  ctx.lineTo(x + w * 0.35, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#6B7278";
  ctx.fillRect(x + w * 0.48, y, 8, h);

  // Venetian blinds
  const blindsH = h * blindRatio;
  const slatCount = Math.max(4, Math.floor(blindsH / 16));
  const slatH = blindsH / slatCount;
  for (let i = 0; i < slatCount; i++) {
    const sy = y + i * slatH;
    ctx.fillStyle = i % 2 === 0 ? "#ECEAE1" : "#E1DDD2";
    ctx.fillRect(x - 6, sy, w + 12, slatH - 1.5);
    ctx.strokeStyle = "#8C897F";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x - 6, sy + slatH - 1.5);
    ctx.lineTo(x + w + 6, sy + slatH - 1.5);
    ctx.stroke();
  }

  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = "#EAE7DD";
  ctx.fillRect(x - 8, y - 4, w + 16, 10);
  ctx.strokeRect(x - 8, y - 4, w + 16, 10);
}

function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  spec: CartoonEnvironmentSpec,
  w: number,
  h: number,
  t: number
): { tableY: number; hasTable: boolean } {
  const s = w / 1280;
  const env = spec.base;
  const isSeated = spec.seating === "seated";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (env === "office") {
    ctx.fillStyle = spec.timeOfDay === "night" ? "#26344B" : spec.wallColor || "#F0F0A8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = spec.timeOfDay === "night" ? "#1C273A" : "#F8F8F0";
    ctx.fillRect(0, 0, w, h * 0.14);
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2, 2.5 * s);
    ctx.beginPath();
    ctx.moveTo(0, h * 0.14);
    ctx.lineTo(w, h * 0.14);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(w * 0.9, h * 0.14);
    ctx.lineTo(w, h * 0.04);
    ctx.moveTo(w * 0.9, h * 0.14);
    ctx.lineTo(w * 0.9, h * 0.85);
    ctx.stroke();

    drawSkylineWindow(ctx, w * 0.02, h * 0.2, w * 0.35, h * 0.44, 0.56, spec, t);
    drawSkylineWindow(ctx, w * 0.4, h * 0.2, w * 0.41, h * 0.46, 0.44, spec, t);

    // Filing cabinet
    ctx.fillStyle = "#7D8587";
    ctx.fillRect(w * 0.85, h * 0.43, w * 0.11, h * 0.42);
    ctx.strokeRect(w * 0.85, h * 0.43, w * 0.11, h * 0.42);
    ctx.fillStyle = "#3E8EDE";
    ctx.fillRect(w * 0.84, h * 0.4, w * 0.115, h * 0.018);
    ctx.strokeRect(w * 0.84, h * 0.4, w * 0.115, h * 0.018);

    return { tableY: h * 0.72, hasTable: isSeated };
  }

  if (env === "village") {
    drawSkyBackdrop(ctx, 0, 0, w, h * 0.62, spec.timeOfDay, spec.weather, t);

    // Distant green trees line & hills
    ctx.fillStyle = spec.timeOfDay === "night" ? "#1E3A2F" : "#4A9E4A";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.58);
    ctx.quadraticCurveTo(w * 0.2, h * 0.44, w * 0.45, h * 0.56);
    ctx.quadraticCurveTo(w * 0.72, h * 0.42, w, h * 0.56);
    ctx.lineTo(w, h * 0.68);
    ctx.lineTo(0, h * 0.68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // River band
    ctx.fillStyle = spec.timeOfDay === "night" ? "#1B3B5F" : "#3E9FD9";
    ctx.fillRect(0, h * 0.62, w, h * 0.16);
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    ctx.lineTo(w, h * 0.62);
    ctx.stroke();

    // Gentle boat drifting on river
    const bx = w * 0.5 + Math.sin(t * 0.55) * 40 * s;
    ctx.fillStyle = "#6E472B";
    ctx.beginPath();
    ctx.moveTo(bx - 56 * s, h * 0.67);
    ctx.quadraticCurveTo(bx, h * 0.71, bx + 56 * s, h * 0.67);
    ctx.lineTo(bx + 42 * s, h * 0.65);
    ctx.lineTo(bx - 42 * s, h * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Foreground grassy bank
    ctx.fillStyle = spec.timeOfDay === "night" ? "#21402B" : "#62B052";
    ctx.fillRect(0, h * 0.73, w, h * 0.27);
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.73);
    ctx.lineTo(w, h * 0.73);
    ctx.stroke();

    // Hut on the left
    ctx.fillStyle = spec.timeOfDay === "night" ? "#6D563B" : "#C99F6D";
    ctx.fillRect(w * 0.05, h * 0.5, w * 0.16, h * 0.14);
    ctx.strokeRect(w * 0.05, h * 0.5, w * 0.16, h * 0.14);
    ctx.fillStyle = spec.timeOfDay === "night" ? "#4F3F2E" : "#B87333";
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h * 0.5);
    ctx.lineTo(w * 0.13, h * 0.41);
    ctx.lineTo(w * 0.24, h * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    return { tableY: h * 0.76, hasTable: false };
  }

  if (env === "beach") {
    drawSkyBackdrop(ctx, 0, 0, w, h * 0.58, spec.timeOfDay, spec.weather, t);
    // Ocean waves
    ctx.fillStyle = spec.timeOfDay === "night" ? "#103254" : "#1C9CD6";
    ctx.fillRect(0, h * 0.56, w, h * 0.2);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3 * s;
    for (let i = 0; i < 4; i++) {
      const wy = h * (0.6 + i * 0.04);
      const shift = Math.sin(t * 2 + i) * 18 * s;
      ctx.beginPath();
      ctx.moveTo(w * 0.1 + shift, wy);
      ctx.quadraticCurveTo(w * 0.5 + shift, wy - 8 * s, w * 0.9 + shift, wy);
      ctx.stroke();
    }
    // Warm sand beach
    ctx.fillStyle = spec.timeOfDay === "night" ? "#8E7A5B" : "#F3D39C";
    ctx.fillRect(0, h * 0.73, w, h * 0.27);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.73);
    ctx.lineTo(w, h * 0.73);
    ctx.stroke();
    return { tableY: h * 0.76, hasTable: false };
  }

  if (env === "hospital") {
    ctx.fillStyle = spec.timeOfDay === "night" ? "#213647" : "#E3F2F6";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#4DA6B5";
    ctx.fillRect(0, h * 0.62, w, h * 0.04);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.strokeRect(w * 0.08, h * 0.18, w * 0.2, h * 0.24);
    // Medical cross badge
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(w * 0.08, h * 0.18, w * 0.2, h * 0.24);
    ctx.strokeRect(w * 0.08, h * 0.18, w * 0.2, h * 0.24);
    ctx.fillStyle = "#DC2626";
    ctx.fillRect(w * 0.165, h * 0.23, w * 0.03, h * 0.14);
    ctx.fillRect(w * 0.125, h * 0.275, w * 0.11, h * 0.05);

    drawSkylineWindow(ctx, w * 0.6, h * 0.18, w * 0.3, h * 0.34, 0.25, spec, t);
    return { tableY: h * 0.72, hasTable: isSeated };
  }

  if (env === "library") {
    ctx.fillStyle = spec.timeOfDay === "night" ? "#282221" : "#EADAC2";
    ctx.fillRect(0, 0, w, h);
    // Tall wooden bookshelves packed with colorful books
    const bookColors = ["#3E8EDE", "#2E8B57", "#C85A53", "#D9A441", "#6C768F", "#8A7DB8"];
    [0.05, 0.38, 0.71].forEach((bxr) => {
      const bx = w * bxr;
      const bw = w * 0.24;
      ctx.fillStyle = "#6E4A2E";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4 * s;
      ctx.fillRect(bx, h * 0.16, bw, h * 0.56);
      ctx.strokeRect(bx, h * 0.16, bw, h * 0.56);
      for (let shelf = 0; shelf < 3; shelf++) {
        const sy = h * (0.28 + shelf * 0.14);
        ctx.fillStyle = "#4F331E";
        ctx.fillRect(bx + 8 * s, sy, bw - 16 * s, 8 * s);
        for (let b = 0; b < 7; b++) {
          ctx.fillStyle = bookColors[(b + shelf) % bookColors.length];
          ctx.fillRect(bx + 14 * s + b * 36 * s, sy - 42 * s, 26 * s, 42 * s);
          ctx.strokeRect(bx + 14 * s + b * 36 * s, sy - 42 * s, 26 * s, 42 * s);
        }
      }
    });
    return { tableY: h * 0.72, hasTable: true };
  }

  if (env === "cafe") {
    ctx.fillStyle = spec.timeOfDay === "night" ? "#2B2220" : "#F5DFC2";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#8B5E3C";
    ctx.fillRect(0, h * 0.55, w, h * 0.45);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.55);
    ctx.lineTo(w, h * 0.55);
    ctx.stroke();
    drawSkylineWindow(ctx, w * 0.25, h * 0.18, w * 0.5, h * 0.36, 0.2, spec, t);

    [0.16, 0.5, 0.84].forEach((xr) => {
      const lx = w * xr;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5 * s;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h * 0.14);
      ctx.stroke();
      const glow = ctx.createRadialGradient(lx, h * 0.18, 6, lx, h * 0.2, 110 * s);
      glow.addColorStop(0, "rgba(255, 224, 130, 0.42)");
      glow.addColorStop(1, "rgba(255, 224, 130, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, h * 0.2, 110 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#2E3A46";
      ctx.beginPath();
      ctx.moveTo(lx - 32 * s, h * 0.16);
      ctx.quadraticCurveTo(lx, h * 0.08, lx + 32 * s, h * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    return { tableY: h * 0.72, hasTable: true };
  }

  if (env === "park") {
    drawSkyBackdrop(ctx, 0, 0, w, h * 0.65, spec.timeOfDay, spec.weather, t);
    ctx.fillStyle = spec.timeOfDay === "night" ? "#21402B" : "#88CC82";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.66);
    ctx.quadraticCurveTo(w * 0.25, h * 0.45, w * 0.55, h * 0.63);
    ctx.quadraticCurveTo(w * 0.82, h * 0.46, w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = spec.timeOfDay === "night" ? "#1A3323" : "#5DA85A";
    ctx.fillRect(0, h * 0.66, w, h * 0.34);
    ctx.fillStyle = spec.timeOfDay === "night" ? "#615946" : "#E8D5AE";
    ctx.fillRect(0, h * 0.78, w, h * 0.14);

    const drawTree = (tx: number, ty: number, scale: number) => {
      const sway = Math.sin(t * 1.4 + tx * 0.01) * 4 * s;
      ctx.fillStyle = "#7D5234";
      ctx.strokeStyle = INK;
      ctx.fillRect(tx - 14 * scale * s, ty - 110 * scale * s, 28 * scale * s, 118 * scale * s);
      ctx.strokeRect(tx - 14 * scale * s, ty - 110 * scale * s, 28 * scale * s, 118 * scale * s);
      ctx.fillStyle = spec.timeOfDay === "night" ? "#1E4726" : "#3E9144";
      ctx.beginPath();
      ctx.arc(tx + sway, ty - 135 * scale * s, 60 * scale * s, 0, Math.PI * 2);
      ctx.arc(tx - 38 * scale * s + sway, ty - 105 * scale * s, 42 * scale * s, 0, Math.PI * 2);
      ctx.arc(tx + 40 * scale * s + sway, ty - 105 * scale * s, 44 * scale * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawTree(w * 0.12, h * 0.68, 1.05);
    drawTree(w * 0.88, h * 0.68, 1.15);
    return { tableY: h * 0.77, hasTable: false };
  }

  if (env === "classroom") {
    ctx.fillStyle = spec.timeOfDay === "night" ? "#263238" : "#F4EFE1";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#24543F";
    ctx.strokeStyle = "#8C5E35";
    ctx.lineWidth = 10 * s;
    ctx.fillRect(w * 0.16, h * 0.15, w * 0.68, h * 0.42);
    ctx.strokeRect(w * 0.16, h * 0.15, w * 0.68, h * 0.42);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.strokeRect(w * 0.16, h * 0.15, w * 0.68, h * 0.42);
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.font = `600 ${Math.round(30 * s)}px "Hind Siliguri", sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("ক  খ  গ  ঘ  ·  আজকের পাঠ", w * 0.5, h * 0.3);
    return { tableY: h * 0.73, hasTable: true };
  }

  if (env === "doorway") {
    const isNight = spec.timeOfDay === "night";
    ctx.fillStyle = isNight ? "#1E283A" : "#D4D8DF";
    ctx.fillRect(0, 0, w, h);

    // Corridor ceiling beam & tile floor
    ctx.fillStyle = isNight ? "#141C29" : "#BEC4CE";
    ctx.fillRect(0, 0, w, h * 0.11);
    ctx.fillStyle = isNight ? "#2B323E" : "#9FA7B2";
    ctx.fillRect(0, h * 0.77, w, h * 0.23);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.77);
    ctx.lineTo(w, h * 0.77);
    ctx.stroke();

    // Hallway balcony window showing rain/night sky outside!
    drawSkylineWindow(ctx, w * 0.06, h * 0.18, w * 0.24, h * 0.38, 0.12, spec, t);

    // Flat main wooden door on right-center with frame, peephole, lock & warm glow
    const dx = w * 0.43;
    const dy = h * 0.19;
    const dw = w * 0.2;
    const dh = h * 0.58;
    // Frame
    ctx.fillStyle = "#4A311E";
    ctx.fillRect(dx - 12 * s, dy - 12 * s, dw + 24 * s, dh + 12 * s);
    ctx.strokeRect(dx - 12 * s, dy - 12 * s, dw + 24 * s, dh + 12 * s);
    // Door panel
    ctx.fillStyle = isNight ? "#5D3A24" : "#805030";
    ctx.fillRect(dx, dy, dw, dh);
    ctx.strokeRect(dx, dy, dw, dh);
    // Subtle inner panels
    ctx.strokeStyle = "#3E2616";
    ctx.strokeRect(dx + 22 * s, dy + 24 * s, dw - 44 * s, dh * 0.36);
    ctx.strokeRect(dx + 22 * s, dy + dh * 0.48, dw - 44 * s, dh * 0.38);
    ctx.strokeStyle = INK;
    // Warm light sliver beneath door
    ctx.fillStyle = "rgba(255, 224, 130, 0.55)";
    ctx.fillRect(dx + 4 * s, dy + dh - 6 * s, dw - 8 * s, 6 * s);
    // Peephole, nameplate & doorknob
    ctx.fillStyle = "#D4AF37";
    ctx.beginPath();
    ctx.arc(dx + dw * 0.5, dy + dh * 0.28, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dx + dw - 24 * s, dy + dh * 0.54, 9 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#E8E2D0";
    ctx.fillRect(dx + dw * 0.32, dy + dh * 0.14, dw * 0.36, 22 * s);
    ctx.strokeRect(dx + dw * 0.32, dy + dh * 0.14, dw * 0.36, 22 * s);

    // Doormat
    ctx.fillStyle = "#6B4E35";
    ctx.beginPath();
    ctx.roundRect(dx + 18 * s, h * 0.785, dw - 36 * s, 26 * s, 6 * s);
    ctx.fill();
    ctx.stroke();

    // Warm corridor wall sconce light above door
    const lx = dx + dw * 0.5;
    const ly = h * 0.125;
    const glow = ctx.createRadialGradient(lx, ly, 8 * s, lx, ly + 80 * s, 240 * s);
    glow.addColorStop(0, "rgba(255, 224, 145, 0.42)");
    glow.addColorStop(1, "rgba(255, 224, 145, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly + 60 * s, 240 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFF1B8";
    ctx.beginPath();
    ctx.arc(lx, ly, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Potted corridor plant on right
    ctx.fillStyle = "#A05A3B";
    ctx.fillRect(w * 0.81, h * 0.66, 46 * s, 58 * s);
    ctx.strokeRect(w * 0.81, h * 0.66, 46 * s, 58 * s);
    ctx.fillStyle = "#3A8247";
    ctx.beginPath();
    ctx.ellipse(w * 0.828, h * 0.62, 16 * s, 32 * s, -0.25, 0, Math.PI * 2);
    ctx.ellipse(w * 0.85, h * 0.61, 16 * s, 34 * s, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    return { tableY: h * 0.77, hasTable: false };
  }

  if (env === "bedroom") {
    const isNight = spec.timeOfDay === "night";
    ctx.fillStyle = isNight ? "#21263B" : "#E4DFF0";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = isNight ? "#2E2522" : "#A07A57";
    ctx.fillRect(0, h * 0.74, w, h * 0.26);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    drawSkylineWindow(ctx, w * 0.58, h * 0.17, w * 0.3, h * 0.36, 0.18, spec, t);

    // Bed with headboard, blanket & pillow
    ctx.fillStyle = "#6E4A2E";
    ctx.fillRect(w * 0.08, h * 0.5, w * 0.42, h * 0.26);
    ctx.strokeRect(w * 0.08, h * 0.5, w * 0.42, h * 0.26);
    ctx.fillStyle = "#F5F7FA";
    ctx.fillRect(w * 0.11, h * 0.55, w * 0.13, h * 0.08);
    ctx.strokeRect(w * 0.11, h * 0.55, w * 0.13, h * 0.08);
    ctx.fillStyle = isNight ? "#3E5D82" : "#5B9BD5";
    ctx.fillRect(w * 0.1, h * 0.61, w * 0.38, h * 0.13);
    ctx.strokeRect(w * 0.1, h * 0.61, w * 0.38, h * 0.13);

    // Bedside lamp
    const lx = w * 0.53;
    const glow = ctx.createRadialGradient(lx, h * 0.48, 8 * s, lx, h * 0.5, 130 * s);
    glow.addColorStop(0, "rgba(255, 224, 130, 0.42)");
    glow.addColorStop(1, "rgba(255, 224, 130, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, h * 0.5, 130 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#F5D78E";
    ctx.beginPath();
    ctx.moveTo(lx - 20 * s, h * 0.52);
    ctx.lineTo(lx - 10 * s, h * 0.46);
    ctx.lineTo(lx + 10 * s, h * 0.46);
    ctx.lineTo(lx + 20 * s, h * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    return { tableY: h * 0.74, hasTable: isSeated };
  }

  if (env === "kitchen") {
    const isNight = spec.timeOfDay === "night";
    ctx.fillStyle = isNight ? "#292D36" : "#F3EAE0";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = isNight ? "#3D3129" : "#9E785B";
    ctx.fillRect(0, h * 0.56, w, h * 0.44);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    ctx.strokeRect(0, h * 0.56, w, h * 0.44);
    drawSkylineWindow(ctx, w * 0.1, h * 0.18, w * 0.28, h * 0.3, 0.18, spec, t);
    // Wall cabinets
    ctx.fillStyle = "#D4B89B";
    ctx.fillRect(w * 0.52, h * 0.16, w * 0.38, h * 0.22);
    ctx.strokeRect(w * 0.52, h * 0.16, w * 0.38, h * 0.22);
    // Kettle on counter
    ctx.fillStyle = "#C85A53";
    ctx.beginPath();
    ctx.roundRect(w * 0.65, h * 0.48, 48 * s, 44 * s, 10 * s);
    ctx.fill();
    ctx.stroke();
    return { tableY: h * 0.72, hasTable: isSeated };
  }

  if (env === "home") {
    ctx.fillStyle = spec.timeOfDay === "night" ? "#232F42" : "#DCEBD9";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#9C714A";
    ctx.fillRect(0, h * 0.76, w, h * 0.24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4 * s;
    drawSkylineWindow(ctx, w * 0.1, h * 0.18, w * 0.32, h * 0.38, 0.16, spec, t);
    ctx.fillStyle = "#7EA8D4";
    ctx.fillRect(w * 0.085, h * 0.17, w * 0.045, h * 0.44);
    ctx.strokeRect(w * 0.085, h * 0.17, w * 0.045, h * 0.44);
    ctx.fillRect(w * 0.39, h * 0.17, w * 0.045, h * 0.44);
    ctx.strokeRect(w * 0.39, h * 0.17, w * 0.045, h * 0.44);

    ctx.fillStyle = "#8C5E35";
    ctx.fillRect(w * 0.62, h * 0.2, w * 0.22, h * 0.22);
    ctx.strokeRect(w * 0.62, h * 0.2, w * 0.22, h * 0.22);
    ctx.fillStyle = "#9DD3F0";
    ctx.fillRect(w * 0.635, h * 0.218, w * 0.19, h * 0.184);
    return { tableY: h * 0.72, hasTable: isSeated };
  }

  if (env === "street") {
    drawSkyBackdrop(ctx, 0, 0, w, h * 0.72, spec.timeOfDay, spec.weather, t);
    const colors = ["#7E94B3", "#95A4C4", "#6D83A1", "#B0A7C7", "#7D9AA8", "#9CAAB8"];
    for (let i = 0; i < 6; i++) {
      const bx = i * (w / 6);
      const bh = h * (0.34 + ((i * 7) % 4) * 0.08);
      ctx.fillStyle = spec.timeOfDay === "night" ? "#1E293B" : colors[i];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4 * s;
      ctx.fillRect(bx, h * 0.7 - bh, w / 6 + 2, bh);
      ctx.strokeRect(bx, h * 0.7 - bh, w / 6 + 2, bh);
      ctx.fillStyle = spec.timeOfDay === "night" ? "#FDE047" : "#FBE9A6";
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          ctx.fillRect(bx + 26 * s + c * 64 * s, h * 0.7 - bh + 28 * s + r * 52 * s, 28 * s, 28 * s);
        }
      }
    }
    ctx.fillStyle = "#C9C5BA";
    ctx.fillRect(0, h * 0.7, w, h * 0.14);
    ctx.fillStyle = "#48515C";
    ctx.fillRect(0, h * 0.84, w, h * 0.16);
    return { tableY: h * 0.76, hasTable: false };
  }

  // studio
  ctx.fillStyle = "#16243A";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#213654";
  ctx.lineWidth = 2 * s;
  for (let gx = 0; gx < w; gx += 76 * s) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, h * 0.75);
    ctx.stroke();
  }
  ctx.fillStyle = "#38BDF8";
  ctx.fillRect(w * 0.08, h * 0.16, w * 0.84, 6 * s);
  return { tableY: h * 0.72, hasTable: true };
}

function drawWeatherAndProps(
  ctx: CanvasRenderingContext2D,
  spec: CartoonEnvironmentSpec,
  w: number,
  h: number,
  tableY: number,
  hasTable: boolean,
  t: number
) {
  const s = w / 1280;
  ctx.strokeStyle = INK;

  // Ceiling fan prop for indoor rooms
  if (spec.props.includes("fan") && ["home", "office", "classroom"].includes(spec.base)) {
    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0);
    ctx.lineTo(w * 0.5, h * 0.09);
    ctx.stroke();
    const bladeLen = 92 * s * Math.cos(t * 7);
    ctx.lineWidth = 7 * s;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - bladeLen, h * 0.09);
    ctx.lineTo(w * 0.5 + bladeLen, h * 0.09);
    ctx.stroke();
    ctx.restore();
  }

  // Wall clock
  if (spec.props.includes("clock") && ["office", "home", "classroom", "hospital"].includes(spec.base)) {
    const cx = w * 0.9;
    const cy = h * 0.22;
    ctx.fillStyle = "#FFFFFF";
    ctx.lineWidth = 2.5 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, 28 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - 16 * s);
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 12 * s, cy + 4 * s);
    ctx.stroke();
  }

  // Tabletop props
  if (hasTable) {
    if (spec.props.includes("laptop")) {
      const lx = w * 0.36;
      ctx.fillStyle = "#94A3B8";
      ctx.lineWidth = 2.4 * s;
      ctx.fillRect(lx, tableY - 38 * s, 58 * s, 38 * s);
      ctx.strokeRect(lx, tableY - 38 * s, 58 * s, 38 * s);
      ctx.fillStyle = "#38BDF8";
      ctx.fillRect(lx + 4 * s, tableY - 34 * s, 50 * s, 30 * s);
    }
    if (spec.props.includes("teacup") || spec.base === "cafe") {
      [0.29, 0.62].forEach((xr) => {
        const cx = w * xr;
        ctx.fillStyle = "#F5F7FA";
        ctx.lineWidth = 2.2 * s;
        ctx.fillRect(cx - 12 * s, tableY - 22 * s, 24 * s, 22 * s);
        ctx.strokeRect(cx - 12 * s, tableY - 22 * s, 24 * s, 22 * s);
        // Gentle steam curl
        ctx.strokeStyle = "rgba(255,255,255,0.65)";
        ctx.lineWidth = 2 * s;
        const steam = Math.sin(t * 4 + xr * 10) * 4 * s;
        ctx.beginPath();
        ctx.moveTo(cx, tableY - 26 * s);
        ctx.quadraticCurveTo(cx + steam, tableY - 38 * s, cx - steam * 0.5, tableY - 50 * s);
        ctx.stroke();
        ctx.strokeStyle = INK;
      });
    }
    if (spec.props.includes("books") && spec.base !== "library") {
      ctx.fillStyle = "#3E8EDE";
      ctx.lineWidth = 2 * s;
      ctx.fillRect(w * 0.54, tableY - 14 * s, 52 * s, 14 * s);
      ctx.strokeRect(w * 0.54, tableY - 14 * s, 52 * s, 14 * s);
      ctx.fillStyle = "#E07A5F";
      ctx.fillRect(w * 0.55, tableY - 26 * s, 44 * s, 12 * s);
      ctx.strokeRect(w * 0.55, tableY - 26 * s, 44 * s, 12 * s);
    }
  }

  // Animated rain overlay!
  if (spec.weather === "rain" || spec.props.includes("rain")) {
    ctx.save();
    ctx.strokeStyle =
      spec.timeOfDay === "night" ? "rgba(186, 230, 253, 0.55)" : "rgba(224, 242, 254, 0.72)";
    ctx.lineWidth = 2 * s;
    for (let i = 0; i < 65; i++) {
      const rx = ((i * 97 + t * 180) % (w + 120)) - 60;
      const ry = ((i * 61 + t * 760) % (h + 80)) - 40;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 12 * s, ry + 28 * s);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTableForeground(
  ctx: CanvasRenderingContext2D,
  env: CartoonEnvironment,
  w: number,
  h: number,
  tableY: number,
  hasTable: boolean
) {
  if (!hasTable) return;
  const s = w / 1280;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, 2.8 * s);

  const tableLeft = env === "office" ? w * 0.06 : w * 0.05;
  const tableW = env === "office" ? w * 0.7 : w * 0.9;
  const tableColor = env === "studio" ? "#24354F" : env === "cafe" ? "#7C5234" : "#8D6E63";
  const tableFront = env === "studio" ? "#1B283D" : env === "cafe" ? "#633F26" : "#6D524A";

  ctx.fillStyle = tableColor;
  ctx.beginPath();
  ctx.roundRect(tableLeft, tableY, tableW, 24 * s, 4 * s);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = tableFront;
  ctx.fillRect(tableLeft + 18 * s, tableY + 24 * s, tableW - 36 * s, h - tableY);
  ctx.strokeRect(tableLeft + 18 * s, tableY + 24 * s, tableW - 36 * s, h - tableY);

  if (env === "studio") {
    [0.34, 0.66].forEach((xr) => {
      const mx = w * xr;
      ctx.fillStyle = "#121B28";
      ctx.fillRect(mx - 4 * s, tableY - 46 * s, 8 * s, 46 * s);
      ctx.fillStyle = "#38BDF8";
      ctx.beginPath();
      ctx.roundRect(mx - 12 * s, tableY - 76 * s, 24 * s, 36 * s, 10 * s);
      ctx.fill();
      ctx.stroke();
    });
  }
}

function drawChairBack(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, w: number) {
  const s = (w / 1280) * scale;
  ctx.save();
  ctx.fillStyle = "#52635D";
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, 3 * s);
  ctx.beginPath();
  ctx.roundRect(x - 62 * s, y - 55 * s, 124 * s, 165 * s, [38 * s, 38 * s, 12 * s, 12 * s]);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#34403C";
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.roundRect(x - 50 * s, y - 42 * s, 100 * s, 140 * s, 26 * s);
  ctx.stroke();
  ctx.restore();
}

function drawCartoonCharacter(
  ctx: CanvasRenderingContext2D,
  char: CartoonCharacter,
  opts: {
    x: number;
    y: number;
    scale: number;
    facing: 1 | -1;
    isSpeaking: boolean;
    mouthLevel: number; // REAL audio amplitude 0..1!
    action: CartoonAction;
    t: number;
    canvasW: number;
    seed: number;
    showChairBehind?: boolean;
    standing?: boolean;
  }
) {
  const { x, y, scale, facing, isSpeaking, mouthLevel, action, t, canvasW, seed, showChairBehind, standing } = opts;
  const s = (canvasW / 1280) * scale;

  const breath = Math.sin(t * 2.4 + seed) * 2.6 * s;
  const talkBob = isSpeaking ? mouthLevel * 6.5 * s : 0;
  const headTilt = isSpeaking ? Math.sin(t * 6.5) * 0.04 * (0.3 + mouthLevel) : Math.sin(t * 1.4 + seed) * 0.015;
  const blink = Math.sin(t * 0.85 + seed * 2.1) > 0.965;

  if (showChairBehind) {
    drawChairBack(ctx, x, y + 60 * s, scale * 0.95, canvasW);
  }

  ctx.save();
  ctx.translate(x, y + breath - talkBob);
  ctx.scale(facing, 1);
  ctx.strokeStyle = INK;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1.8, 3 * s);

  // Legs for standing characters outdoors!
  if (standing) {
    ctx.fillStyle = "#2A3441";
    ctx.fillRect(-30 * s, 108 * s, 24 * s, 128 * s);
    ctx.strokeRect(-30 * s, 108 * s, 24 * s, 128 * s);
    ctx.fillRect(6 * s, 108 * s, 24 * s, 128 * s);
    ctx.strokeRect(6 * s, 108 * s, 24 * s, 128 * s);
    // Shoes
    ctx.fillStyle = "#11161D";
    ctx.beginPath();
    ctx.roundRect(-30 * s, 226 * s, 34 * s, 16 * s, 8 * s);
    ctx.roundRect(6 * s, 226 * s, 38 * s, 16 * s, 8 * s);
    ctx.fill();
    ctx.stroke();
  }

  const shirtDark = darkenHex(char.shirtColor, 0.2);
  const shirtLight = lightenHex(char.shirtColor, 0.14);

  if (char.hairStyle === "long") {
    ctx.fillStyle = "#1E2228";
    ctx.beginPath();
    ctx.roundRect(-56 * s, -158 * s, 96 * s, 165 * s, 32 * s);
    ctx.fill();
    ctx.stroke();
  }

  // Torso
  ctx.fillStyle = char.shirtColor;
  ctx.beginPath();
  ctx.moveTo(-46 * s, 118 * s);
  ctx.quadraticCurveTo(-54 * s, 18 * s, -22 * s, -8 * s);
  ctx.lineTo(28 * s, -4 * s);
  ctx.quadraticCurveTo(54 * s, 26 * s, 44 * s, 118 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = shirtDark;
  ctx.beginPath();
  ctx.moveTo(-44 * s, 115 * s);
  ctx.quadraticCurveTo(-50 * s, 22 * s, -22 * s, -4 * s);
  ctx.lineTo(-10 * s, -2 * s);
  ctx.quadraticCurveTo(-24 * s, 36 * s, -20 * s, 115 * s);
  ctx.closePath();
  ctx.fill();

  // Collar
  ctx.fillStyle = shirtLight;
  ctx.beginPath();
  ctx.moveTo(-16 * s, -14 * s);
  ctx.lineTo(20 * s, -8 * s);
  ctx.lineTo(14 * s, 18 * s);
  ctx.lineTo(-10 * s, 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Neck
  ctx.fillStyle = char.skinTone;
  ctx.fillRect(-16 * s, -52 * s, 28 * s, 48 * s);
  ctx.strokeRect(-16 * s, -52 * s, 28 * s, 48 * s);

  // Head
  ctx.save();
  ctx.translate(0, -104 * s);
  ctx.rotate(headTilt);

  if (char.hairStyle === "bun") {
    ctx.fillStyle = "#1E2228";
    ctx.beginPath();
    ctx.arc(-44 * s, -26 * s, 22 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = char.skinTone;
  ctx.beginPath();
  ctx.roundRect(-36 * s, -54 * s, 76 * s, 102 * s, [38 * s, 36 * s, 32 * s, 34 * s]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = darkenHex(char.skinTone, 0.14);
  ctx.beginPath();
  ctx.roundRect(-34 * s, -36 * s, 22 * s, 76 * s, 14 * s);
  ctx.fill();

  // Nose
  ctx.fillStyle = char.skinTone;
  ctx.beginPath();
  ctx.moveTo(30 * s, -8 * s);
  ctx.quadraticCurveTo(50 * s, 2 * s, 32 * s, 14 * s);
  ctx.fill();
  ctx.stroke();

  // Ear
  ctx.fillStyle = char.skinTone;
  ctx.beginPath();
  ctx.ellipse(-20 * s, -2 * s, 11 * s, 15 * s, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (char.hairStyle !== "bald") {
    ctx.fillStyle = "#22262C";
    ctx.beginPath();
    if (char.hairStyle === "curly") {
      ctx.arc(-22 * s, -48 * s, 24 * s, 0, Math.PI * 2);
      ctx.arc(2 * s, -56 * s, 26 * s, 0, Math.PI * 2);
      ctx.arc(24 * s, -46 * s, 20 * s, 0, Math.PI * 2);
      ctx.arc(-34 * s, -28 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (char.hairStyle === "swept") {
      ctx.moveTo(-38 * s, -12 * s);
      ctx.quadraticCurveTo(-46 * s, -68 * s, 4 * s, -66 * s);
      ctx.quadraticCurveTo(44 * s, -64 * s, 38 * s, -34 * s);
      ctx.quadraticCurveTo(22 * s, -44 * s, 6 * s, -36 * s);
      ctx.lineTo(-10 * s, -18 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.moveTo(-38 * s, -10 * s);
      ctx.quadraticCurveTo(-42 * s, -64 * s, 2 * s, -62 * s);
      ctx.quadraticCurveTo(40 * s, -62 * s, 38 * s, -32 * s);
      ctx.quadraticCurveTo(18 * s, -46 * s, -8 * s, -32 * s);
      ctx.lineTo(-12 * s, -14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
    ctx.beginPath();
    ctx.ellipse(-6 * s, -38 * s, 16 * s, 7 * s, -0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrow
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, 3.2 * s);
  const browLift = action === "surprised" ? -8 * s : action === "thinking" ? -3 * s : 0;
  ctx.beginPath();
  if (action === "worried" || action === "sad") {
    ctx.moveTo(4 * s, -23 * s);
    ctx.quadraticCurveTo(18 * s, -31 * s, 32 * s, -34 * s);
  } else {
    ctx.moveTo(4 * s, -28 * s + browLift);
    ctx.quadraticCurveTo(18 * s, -34 * s + browLift, 32 * s, -27 * s + browLift);
  }
  ctx.stroke();

  // Eye
  if (blink) {
    ctx.beginPath();
    ctx.moveTo(10 * s, -12 * s);
    ctx.lineTo(26 * s, -12 * s);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.ellipse(
      18 * s,
      -12 * s,
      9 * s,
      action === "surprised" || action === "worried" ? 9.5 * s : 7 * s,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(21 * s, -12 * s, action === "worried" ? 2.8 * s : 3.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  if (char.hasMustache) {
    ctx.fillStyle = "#1E2228";
    ctx.beginPath();
    ctx.ellipse(26 * s, 18 * s, 14 * s, 6 * s, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // REAL AUDIO LIP-SYNC MOUTH!
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.8, 2.5 * s);
  if (isSpeaking && mouthLevel > 0.12) {
    const openH = (2.5 + mouthLevel * 12) * s;
    const openW = (7 + mouthLevel * 4.5) * s;
    ctx.fillStyle = "#7A1F2B";
    ctx.beginPath();
    ctx.ellipse(22 * s, 28 * s, openW, openH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (mouthLevel > 0.35) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(22 * s - openW * 0.65, 28 * s - openH * 0.65, openW * 1.3, 4.5 * s);
    }
  } else if (action === "happy") {
    ctx.beginPath();
    ctx.arc(18 * s, 23 * s, 11 * s, 0.18, Math.PI * 0.85);
    ctx.stroke();
  } else if (action === "sad" || action === "worried") {
    ctx.beginPath();
    ctx.arc(20 * s, 35 * s, 10 * s, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(14 * s, 28 * s);
    ctx.lineTo(30 * s, 26 * s);
    ctx.stroke();
  }

  ctx.restore(); // end head

  // Animated Gesture Arm
  const armGesture =
    isSpeaking && (action === "pointing" || action === "talking" || action === "surprised")
      ? Math.sin(t * 5.2) * 0.08 * (0.35 + mouthLevel)
      : action === "thinking"
      ? -0.22
      : 0;

  ctx.save();
  ctx.translate(10 * s, 18 * s);
  if (action === "pointing" && isSpeaking) {
    ctx.rotate(-0.08 + armGesture);
    ctx.fillStyle = char.shirtColor;
    ctx.beginPath();
    ctx.moveTo(-12 * s, -14 * s);
    ctx.lineTo(118 * s, 2 * s);
    ctx.lineTo(116 * s, 26 * s);
    ctx.lineTo(-14 * s, 22 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = char.skinTone;
    ctx.beginPath();
    ctx.roundRect(114 * s, -2 * s, 32 * s, 24 * s, 8 * s);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(138 * s, 1 * s, 34 * s, 10 * s, 5 * s);
    ctx.fill();
    ctx.stroke();
  } else if (isSpeaking) {
    ctx.rotate(0.18 + armGesture);
    ctx.fillStyle = char.shirtColor;
    ctx.beginPath();
    ctx.roundRect(-12 * s, -10 * s, 96 * s, 28 * s, 14 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = char.skinTone;
    ctx.beginPath();
    ctx.arc(88 * s, 4 * s, 14 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = char.shirtColor;
    ctx.beginPath();
    ctx.roundRect(-16 * s, 2 * s, 68 * s, 26 * s, 12 * s);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = char.skinTone;
    ctx.beginPath();
    ctx.arc(54 * s, 16 * s, 13 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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

export function drawCartoonFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    scene: VideoScene;
    characters: CartoonCharacter[];
    t: number;
    localTime: number;
    localDur: number;
    totalProgress: number;
    speechAmplitude: number; // REAL audio amplitude 0..1
    hasRealAudio: boolean;
    isPlaying: boolean;
    animation: string;
    logoImg: HTMLImageElement | null;
  }
): void {
  const {
    scene,
    characters,
    t,
    localTime,
    localDur,
    totalProgress,
    speechAmplitude,
    hasRealAudio,
    isPlaying,
    animation,
    logoImg,
  } = opts;
  const s = w / 1280;

  const spec: CartoonEnvironmentSpec =
    scene.environmentSpec || detectEnvironmentSpecFromText(scene.caption, scene.environment);

  const isNarration = scene.speechType === "narration";
  const presentList =
    scene.presentCharacterIds && scene.presentCharacterIds.length > 0
      ? characters.filter((c) => scene.presentCharacterIds!.includes(c.id))
      : characters;
  const cast = (presentList.length > 0 ? presentList : characters).slice(0, 6);
  const speaker = !isNarration
    ? cast.find((c) => c.id === scene.speakerId) || cast[0]
    : undefined;
  const action: CartoonAction = scene.action || "talking";

  // Subtle cinematic camera framing based on scene.cameraShot
  const shotProgress = Math.min(1, Math.max(0, localTime / Math.max(1, localDur)));
  const camZoom =
    scene.cameraShot === "closeup"
      ? 1.1 + shotProgress * 0.05
      : scene.cameraShot === "medium"
      ? 1.03 + shotProgress * 0.04
      : 1 + shotProgress * 0.03;

  ctx.save();
  const focusX = w * 0.5;
  const focusY = h * 0.52;
  ctx.translate(focusX, focusY);
  ctx.scale(camZoom, camZoom);
  ctx.translate(-focusX, -focusY);

  const { tableY, hasTable } = drawEnvironment(ctx, spec, w, h, t);
  const isStanding = !hasTable || spec.seating === "standing";

  const activeMouthLevel = hasRealAudio
    ? speechAmplitude
    : isPlaying
    ? 0.25 + 0.6 * Math.abs(Math.sin(t * 11))
    : 0;

  const slots: Array<{ x: number; y: number; scale: number; facing: 1 | -1; chair: boolean }> = [];
  const count = cast.length;
  const baseY = hasTable ? tableY - 72 * s : h * 0.54;

  if (count === 1) {
    slots.push({ x: w * 0.5, y: baseY, scale: 1.18, facing: 1, chair: hasTable });
  } else if (count === 2) {
    slots.push(
      { x: w * 0.28, y: baseY, scale: 1.06, facing: 1, chair: hasTable },
      { x: w * 0.72, y: baseY, scale: 1.06, facing: -1, chair: hasTable }
    );
  } else if (count === 3) {
    slots.push(
      { x: w * 0.22, y: baseY + 6 * s, scale: 0.96, facing: 1, chair: hasTable },
      { x: w * 0.5, y: baseY - 10 * s, scale: 0.92, facing: 1, chair: hasTable },
      { x: w * 0.77, y: baseY, scale: 1.04, facing: -1, chair: hasTable }
    );
  } else if (count === 4) {
    slots.push(
      { x: w * 0.72, y: baseY - 4 * s, scale: 1.08, facing: -1, chair: hasTable },
      { x: w * 0.16, y: baseY + 12 * s, scale: 0.92, facing: 1, chair: hasTable },
      { x: w * 0.31, y: baseY - 22 * s, scale: 0.8, facing: 1, chair: hasTable },
      { x: w * 0.45, y: baseY + 14 * s, scale: 0.96, facing: 1, chair: hasTable }
    );
  } else {
    const startX = w * 0.12;
    const span = w * 0.76;
    for (let i = 0; i < count; i++) {
      const ratio = count > 1 ? i / (count - 1) : 0.5;
      slots.push({
        x: startX + ratio * span,
        y: baseY + (i % 2 === 0 ? 4 : -16) * s,
        scale: i % 2 === 0 ? 0.9 : 0.8,
        facing: ratio > 0.52 ? -1 : 1,
        chair: hasTable,
      });
    }
  }

  const paired = cast.map((char, i) => ({ char, slot: slots[i], index: i }));
  paired.sort((a, b) => a.slot.scale - b.slot.scale);

  let speakerHeadX = w * 0.5;
  let speakerHeadY = baseY - 170 * s;

  for (const { char, slot, index } of paired) {
    const isSpeaking = Boolean(speaker && char.id === speaker.id);
    drawCartoonCharacter(ctx, char, {
      x: slot.x,
      y: slot.y,
      scale: slot.scale,
      facing: slot.facing,
      isSpeaking,
      mouthLevel: isSpeaking ? activeMouthLevel : 0,
      action: isSpeaking ? action : spec.mood === "tense" || spec.mood === "sad" ? "worried" : "talking",
      t,
      canvasW: w,
      seed: index * 1.7 + 0.5,
      showChairBehind: slot.chair,
      standing: isStanding,
    });
    if (isSpeaking) {
      speakerHeadX = slot.x;
      speakerHeadY = slot.y - 176 * slot.scale * s;
    }
  }

  drawTableForeground(ctx, spec.base, w, h, tableY, hasTable);
  drawWeatherAndProps(ctx, spec, w, h, tableY, hasTable, t);

  ctx.restore(); // end camera zoom

  // Emotional mood lighting overlay for cinematic atmosphere
  if (spec.mood === "tense" || spec.mood === "mystery" || spec.mood === "sad") {
    const vignette = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(
      1,
      spec.mood === "tense"
        ? "rgba(8, 18, 36, 0.48)"
        : spec.mood === "mystery"
        ? "rgba(10, 14, 30, 0.44)"
        : "rgba(12, 20, 34, 0.36)"
    );
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  // Character name pills
  ctx.save();
  ctx.font = `600 ${Math.round(Math.max(12, 16 * s))}px "Hind Siliguri", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const { char, slot } of paired) {
    const isSpeaking = Boolean(speaker && char.id === speaker.id);
    const labelY = hasTable ? tableY + 42 * s : h * 0.82;
    const tw = ctx.measureText(char.name).width + 20 * s;
    ctx.fillStyle = isSpeaking ? "#38BDF8" : "rgba(12, 22, 39, 0.8)";
    ctx.beginPath();
    ctx.roundRect(slot.x - tw / 2, labelY - 14 * s, tw, 28 * s, 14 * s);
    ctx.fill();
    ctx.fillStyle = isSpeaking ? "#04111F" : "#E8F1FC";
    ctx.fillText(char.name, slot.x, labelY + 1 * s);
  }
  ctx.restore();

  // Speech Bubble (for dialogue) OR Sleek Narration Bar (for narrator/description scenes)
  const rawCaption = scene.caption.trim();
  const colonIdx = rawCaption.indexOf(":");
  const displayCaption =
    colonIdx > 0 && colonIdx < 28 ? rawCaption.slice(colonIdx + 1).trim() : rawCaption;
  let visibleCaption = displayCaption;
  if (animation === "typewriter") {
    const charRatio = Math.min(1, localTime / Math.max(0.8, localDur * 0.82));
    visibleCaption = displayCaption.slice(0, Math.ceil(displayCaption.length * charRatio));
  }

  const enterAlpha = Math.min(1, localTime / 0.25);
  if (visibleCaption && enterAlpha > 0.05) {
    ctx.save();
    ctx.globalAlpha = enterAlpha;
    if (isNarration) {
      const fontSize = Math.round(Math.max(15, 23 * s));
      ctx.font = `600 ${fontSize}px "Hind Siliguri", sans-serif`;
      const maxBarW = w * 0.86;
      const lines = wrapLines(ctx, visibleCaption, maxBarW - 44 * s).slice(0, 2);
      const lineH = fontSize * 1.44;
      const bh = lines.length * lineH + 22 * s;
      const bw = Math.min(maxBarW, Math.max(...lines.map((l) => ctx.measureText(l).width), 220 * s) + 48 * s);
      const bx = (w - bw) / 2;
      const by = h - bh - 28 * s;
      ctx.fillStyle = "rgba(8, 16, 29, 0.88)";
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = Math.max(1.5, 2 * s);
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 14 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F1F7FF";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, w / 2, by + 11 * s + lineH * idx + lineH / 2);
      });
    } else {
      const fontSize = Math.round(Math.max(15, 24 * s));
      ctx.font = `700 ${fontSize}px "Hind Siliguri", sans-serif`;
      const maxBubbleW = Math.min(w * 0.64, 640 * s);
      const lines = wrapLines(ctx, visibleCaption, maxBubbleW - 44 * s).slice(0, 3);
      const lineH = fontSize * 1.42;
      const longestLine = Math.max(...lines.map((l) => ctx.measureText(l).width), 140 * s);
      const bw = Math.min(maxBubbleW, longestLine + 48 * s);
      const bh = lines.length * lineH + 26 * s;
      const bx = Math.max(24 * s, Math.min(w - bw - 24 * s, speakerHeadX - bw / 2));
      const by = Math.max(66 * s, Math.min(speakerHeadY - bh - 34 * s, h * 0.14));

      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 3 * s);
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 20 * s);
      ctx.fill();
      ctx.stroke();

      const tailX = Math.max(bx + 28 * s, Math.min(bx + bw - 28 * s, speakerHeadX));
      ctx.beginPath();
      ctx.moveTo(tailX - 12 * s, by + bh - 2 * s);
      ctx.lineTo(tailX + 2 * s, by + bh + 22 * s);
      ctx.lineTo(tailX + 14 * s, by + bh - 2 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      ctx.fillRect(tailX - 10 * s, by + bh - 5 * s, 22 * s, 7 * s);

      ctx.fillStyle = "#101820";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      lines.forEach((ln, idx) => {
        ctx.fillText(ln, bx + bw / 2, by + 13 * s + lineH * idx + lineH / 2);
      });
    }
    ctx.restore();
  }

  // Brand corner badge + Live Environment Label badge
  ctx.save();
  const lSize = Math.round(Math.min(w, h) * 0.05);
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(22 * s, 18 * s, lSize, lSize, 9 * s);
    ctx.clip();
    ctx.drawImage(logoImg, 22 * s, 18 * s, lSize, lSize);
    ctx.restore();
  }
  ctx.fillStyle = "rgba(12, 22, 39, 0.78)";
  ctx.beginPath();
  ctx.roundRect(22 * s + lSize + 8 * s, 18 * s + 4 * s, 182 * s, lSize - 8 * s, 8 * s);
  ctx.fill();
  ctx.font = `600 ${Math.round(Math.max(11, 14 * s))}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = "#E8F1FC";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("Smiling Kuro Studio", 22 * s + lSize + 18 * s, 18 * s + lSize / 2);

  // Environment description top-right
  ctx.font = `600 ${Math.round(Math.max(11, 14 * s))}px "Hind Siliguri", sans-serif`;
  const envText = spec.label;
  const envW = ctx.measureText(envText).width + 24 * s;
  ctx.fillStyle = "rgba(12, 22, 39, 0.78)";
  ctx.beginPath();
  ctx.roundRect(w - envW - 22 * s, 22 * s, envW, lSize - 8 * s, 8 * s);
  ctx.fill();
  ctx.fillStyle = "#7DD3FC";
  ctx.textAlign = "center";
  ctx.fillText(envText, w - envW / 2 - 22 * s, 18 * s + lSize / 2);
  ctx.restore();

  // Progress bar
  const pBarY = h - 12 * s;
  ctx.fillStyle = "rgba(12, 22, 39, 0.55)";
  ctx.fillRect(0, pBarY, w, 12 * s);
  ctx.fillStyle = "#38BDF8";
  ctx.fillRect(0, pBarY, w * Math.max(0.01, Math.min(1, totalProgress)), 12 * s);
}

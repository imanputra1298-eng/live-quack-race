import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { initializeAuth, getAuth, browserSessionPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

export {
  ref, onValue, get, set, update, increment, serverTimestamp,
  onDisconnect, push, child, remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyC8el0AUcrdDRwvZ3csoKtWhfTQRoY-p_s",
  authDomain: "mini-games-32666.firebaseapp.com",
  databaseURL: "https://mini-games-32666-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "mini-games-32666",
  storageBucket: "mini-games-32666.firebasestorage.app",
  messagingSenderId: "823777015015",
  appId: "1:823777015015:web:0b6bc4cd5aba0081721e42",
  measurementId: "G-0MH4TZ2XEL"
};

export const MODES = {
  SELF_PACED: "self-paced",
  CLASSIC: "classic"
};

export const MAX_TEAMS = 20;
export const AUTO_ADVANCE_DELAY_MS = 1100;
export const SPEECH_DISPLAY_MS = 3800;
export const DURATION = 20;
export const DRIFT = 1.5;
export const BASE_POINTS = 90;
export const SPEED_BONUS_MAX = 50;
export const FINISH_PER_Q = 140;
export const SYNC_BONUS = 20;
export const STREAK_BONUS = [0, 0, 10, 20, 30, 50];

// 20 warna berbeda untuk maksimal 20 tim
export const COLORS = [
  "#ffd23f", "#ff6b6b", "#4cc9f0", "#ff9f1c", "#c77dff",
  "#80ed99", "#ff85c0", "#f8fafc", "#f97316", "#ef4444",
  "#22c55e", "#a855f7", "#ec4899", "#eab308", "#14b8a6",
  "#6366f1", "#84cc16", "#fb7185", "#d97706", "#94a3b8"
];

export const OPTION_COLORS = [
  "#ef4444", // A - Merah Arcade
  "#3b82f6", // B - Biru Elektrik
  "#f59e0b", // C - Kuning Emas
  "#10b981"  // D - Hijau Zamrud
];

export const TEAM_PRESETS = [
  "Nugget", "Toffee", "Maple", "Bebek Kilat", "Quack Squad",
  "Golden Duck", "Aqua Nitro", "Kwek Legend", "Turbo Pond", "Wave Riders",
  "Super Paruh", "Duck Force", "Splash Hero", "River King", "Pebble Duck",
  "Mango Quack", "Bubble Jet", "Rapid Wing", "Captain Bill", "Sunny Duck"
];

// Balon ucapan di lintasan balap
export const SPEECH_QUOTES = {
  fast: [
    "Cuma segitu doang soalnya? Gampang banget!",
    "Maaf ya yang di belakang, debu kami kena mata nggak?",
    "Otaknya masih encer nih, belum panas sama sekali!",
    "Minggir-minggir, jalur khusus orang pintar mau lewat!",
    "Tolong kasih soal yang lebih susah dong, ngantuk nih!"
  ],
  mid: [
    "Duh, kepencet eh malah bener!",
    "Maaf nggak sengaja pinter, jangan iri ya!",
    "Cuma hoki kok ini, seriusan deh...",
    "Lagi merem aja bisa jawab, apalagi melek?",
    "Astaga, ternyata gampang banget ya kalau mikir!"
  ],
  teammateWrong: [
    "Waduh, beban tim bertambah satu!",
    "Yakin itu bukan kepencet?",
    "Gak apa-apa, yang penting berpartisipasi... walau salah.",
    "Bebek kita mundur teratur gara-gara kamu, bro!",
    "Sinyal aman, tapi otaknya agak nge-lag ya?",
    "Tolong ya, ini kerja tim, bukan kerja bakti.",
    "Aduh, nyangkut di soal segampang itu?",
    "Pencetnya pakai mata merem ya?"
  ],
  opponentWrong: [
    "Zonk!",
    "Tetot! ❌",
    "Halu!",
    "Salah woy!",
    "Ngantuk?",
    "Yakin?"
  ]
};

export function getCorrectSpeechTier(remainingRatio) {
  const ratio = Number(remainingRatio);
  if (!Number.isFinite(ratio)) return null;
  if (ratio > 0.7) return "fast";
  if (ratio > 0.5) return "mid";
  return null;
}

export function pickSpeechQuote(category, excludeText = "") {
  const list = SPEECH_QUOTES[category];
  if (!Array.isArray(list) || list.length === 0) return "";
  if (list.length === 1) return list[0];
  const candidates = excludeText ? list.filter(t => t !== excludeText) : list;
  const pool = candidates.length > 0 ? candidates : list;
  return pool[randomInt(pool.length)];
}

export const OPTION_LETTERS = ["A", "B", "C", "D"];
export const OPTION_SHAPES = ["▲", "◆", "●", "■"];
export const REACTIONS = ["🦆", "🔥", "😂", "👏", "😱", "⚡"];

export let db = null;
export let uid = null;

let offset = 0;
let connected = false;
let initPromise = null;
let metaListenersBound = false;
const connListeners = new Set();

export const isOnline = () => connected;
export const getServerTimeOffset = () => offset;

export function onConnectionChange(cb) {
  if (typeof cb !== "function") return () => {};
  connListeners.add(cb);
  cb(connected);
  return () => connListeners.delete(cb);
}

export async function init({ silent = false } = {}) {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const hasApp = getApps().length > 0;
      const app = hasApp ? getApp() : initializeApp(firebaseConfig);
      const auth = hasApp
        ? getAuth(app)
        : initializeAuth(app, { persistence: browserSessionPersistence });

      await auth.authStateReady();
      const user = auth.currentUser || (await signInAnonymously(auth)).user;
      uid = user.uid;
      db = getDatabase(app);

      if (!metaListenersBound) {
        metaListenersBound = true;
        onValue(ref(db, ".info/serverTimeOffset"), snap => {
          const val = Number(snap.val());
          offset = Number.isFinite(val) ? val : 0;
        });
        onValue(ref(db, ".info/connected"), snap => {
          connected = Boolean(snap.val());
          connListeners.forEach(fn => {
            try { fn(connected); } catch (_) {}
          });
        });
      }

      return { db, uid };
    } catch (e) {
      initPromise = null;
      const msg =
        "Gagal terhubung ke Firebase.\n" +
        "Pastikan Anonymous Auth dan Realtime Database aktif.\n\n" +
        "Detail: " + (e?.message || e);
      console.error("[Live Quack Race]", msg, e);
      if (!silent && typeof window !== "undefined" && typeof window.alert === "function") {
        window.alert(msg);
      }
      throw new Error(msg);
    }
  })();

  return initPromise;
}

export const now = () => Date.now() + offset;

// ========== SKOR, JARAK & PERINGKAT ==========
export function calcPlayerScore(remaining, duration = DURATION, isFever = false) {
  const safeRem = Number.isFinite(Number(remaining)) ? Number(remaining) : 0;
  const safeDur = Number.isFinite(Number(duration)) && Number(duration) > 0 ? Number(duration) : DURATION;
  const ratio = Math.max(0, Math.min(1, safeRem / safeDur));
  const raw = BASE_POINTS + SPEED_BONUS_MAX * ratio;
  return Math.round(raw * (isFever ? 2 : 1));
}

export function getStreakBonus(streak) {
  const s = Math.max(0, Math.floor(Number(streak) || 0));
  if (s < 2) return 0;
  return STREAK_BONUS[Math.min(s, STREAK_BONUS.length - 1)];
}

export function score(remaining, streak, duration = DURATION, isFever = false) {
  return calcPlayerScore(remaining, duration, isFever) + getStreakBonus(streak);
}

export function calcDistanceGain({ playerGain = 0, teamStreak = 0, memberCount = 1, syncBonus = 0 } = {}) {
  const safeGain = Math.max(0, Number(playerGain) || 0);
  const safeMembers = Math.max(1, Math.floor(Number(memberCount) || 1));
  const safeSync = Math.max(0, Number(syncBonus) || 0);
  if (safeGain <= 0) return 0;
  return Math.round(((safeGain + getStreakBonus(teamStreak) + safeSync) / safeMembers) * 10) / 10;
}

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

export function safeColor(color, fallback = "#ffd23f") {
  const c = String(color || "").trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(c) ? c : fallback;
}

export function isLightColor(hex) {
  const c = safeColor(hex, "#ffd23f").slice(1);
  const full = c.length === 3 ? c.split("").map(ch => ch + ch).join("") : c;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62;
}

export function rank(teams) {
  return Object.entries(teams || {})
    .filter(([, t]) => t && typeof t === "object")
    .sort(([, a], [, b]) => {
      const distDiff = (Number(b.distance) || 0) - (Number(a.distance) || 0);
      if (Math.abs(distDiff) > 0.001) return distDiff;
      const streakDiff = (Number(b.streak) || 0) - (Number(a.streak) || 0);
      if (streakDiff !== 0) return streakDiff;
      return String(a.name || "").localeCompare(String(b.name || ""), "id");
    });
}

// ========== VISUAL BEBEK BERKOSTUM & ARENA SUNGAI ==========
const ACCESSORIES = [
  // 0: Mahkota Emas Kerajaan + Kerah Merah
  `<path d="M29 15 L31 5.5 L37 11 L43 3.5 L49 11 L54 5.5 L53 16 Z" fill="#fbbf24" stroke="#1e293b" stroke-width="1.7" stroke-linejoin="round"/>
   <rect x="29.5" y="13.8" width="23" height="2.8" rx="1" fill="#f59e0b" stroke="#1e293b" stroke-width="1"/>
   <circle cx="43" cy="9.8" r="1.7" fill="#ef4444"/>
   <circle cx="33.5" cy="11.2" r="1.05" fill="#38bdf8"/>
   <circle cx="51" cy="11.2" r="1.05" fill="#38bdf8"/>
   <path d="M30 33 Q42 36 53 32 L54 36 Q42 40 29 37 Z" fill="#b91c1c" stroke="#1e293b" stroke-width="1.2"/>`,
  // 1: Bajak Laut (Topi Tricorne + Penutup Mata + Rompi)
  `<path d="M22 18 Q36 2 55 15 L52 21 Q38 15 24 21 Z" fill="#292524" stroke="#111827" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M28 16 Q40 12 51 16" fill="none" stroke="#fbbf24" stroke-width="1.4" stroke-linecap="round"/>
   <circle cx="40" cy="11.5" r="2.05" fill="#f8fafc"/>
   <line x1="34" y1="21" x2="53" y2="23.5" stroke="#0f172a" stroke-width="1.6"/>
   <circle cx="46.5" cy="23.5" r="3.9" fill="#0f172a"/>
   <path d="M18 35 Q36 42 54 35 L52 44 Q34 49 18 42 Z" fill="#44403c" stroke="#1c1917" stroke-width="1.4"/>`,
  // 2: Kostum Dino / Naga Hijau
  `<path d="M23 28 Q24 8 44 9 Q57 10 56 23 Q48 16 39 17 Q32 18 32 30 Z" fill="#4d7c59" stroke="#1e3a2f" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M27 16 L24 12 L29 12 Z M32 11 L30 6.5 L35 9 Z M39 9 L39 4.5 L43 8 Z" fill="#86efac" stroke="#1e3a2f" stroke-width="1.1"/>
   <path d="M11 36 Q24 31 35 36 Q33 47 20 47 Z" fill="#3f6a4b" stroke="#1e3a2f" stroke-width="1.2" opacity="0.9"/>`,
  // 3: Topi Kapten Pelaut & Dasi
  `<path d="M27 16.5 Q42 3.5 55 15.5 Z" fill="#f8fafc" stroke="#1e293b" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M28 14.5 h26 v4.2 h-26 Z" fill="#1d4ed8" stroke="#1e293b" stroke-width="1.3"/>
   <circle cx="42" cy="16.5" r="1.4" fill="#fbbf24"/>
   <path d="M46 18.7 h11.5 q1 1.7 -1.5 2.7 h-10 Z" fill="#0f172a"/>
   <path d="M44 33 L49 38 L45 43 L41 38 Z" fill="#1d4ed8" stroke="#1e293b" stroke-width="1.1"/>`,
  // 4: Bebek Kristal / Bintang Perak Berkilau
  `<g opacity="0.95">
     <circle cx="33" cy="21" r="1.6" fill="#ffffff"/>
     <circle cx="38" cy="17.5" r="1.3" fill="#e0f2fe"/>
     <circle cx="29" cy="36" r="1.5" fill="#ffffff"/>
     <circle cx="41" cy="40" r="1.7" fill="#fef08a"/>
     <circle cx="22" cy="32" r="1.2" fill="#f0abfc"/>
     <path d="M47 6 L48.4 9.6 L52 11 L48.4 12.4 L47 16 L45.6 12.4 L42 11 L45.6 9.6 Z" fill="#ffffff" stroke="#38bdf8" stroke-width="0.9"/>
     <path d="M23 19 L23.9 21.3 L26.2 22.2 L23.9 23.1 L23 25.4 L22.1 23.1 L19.8 22.2 L22.1 21.3 Z" fill="#e0f2fe"/>
   </g>`,
  // 5: Topi Koboi / Petualang & Scarf Merah
  `<path d="M24 18 Q39 13 56 18 Q50 22 41 21 Q29 22 24 18 Z" fill="#292524" stroke="#0f172a" stroke-width="1.5"/>
   <path d="M31 17 Q35 6 43 7 Q49 6 50 17 Z" fill="#44403c" stroke="#0f172a" stroke-width="1.5"/>
   <rect x="31" y="13.8" width="19" height="2.8" rx="1" fill="#f59e0b"/>
   <path d="M35 33 L48 33 L46 39 L37 39 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1"/>`,
  // 6: Topi Caping / Petualang Sungai
  `<path d="M19 19 L42 6 L60 19 Q42 23 19 19 Z" fill="#a16207" stroke="#422006" stroke-width="1.6" stroke-linejoin="round"/>
   <line x1="27" y1="19" x2="42" y2="7" stroke="#ca8a04" stroke-width="1.1" opacity="0.8"/>
   <line x1="36" y1="20" x2="42" y2="7" stroke="#ca8a04" stroke-width="1.1" opacity="0.8"/>
   <line x1="47" y1="20" x2="42" y2="7" stroke="#ca8a04" stroke-width="1.1" opacity="0.8"/>
   <line x1="54" y1="19" x2="42" y2="7" stroke="#ca8a04" stroke-width="1.1" opacity="0.8"/>
   <path d="M33 34 Q42 38 51 34 L50 38 Q42 42 34 38 Z" fill="#0f766e" stroke="#134e4a" stroke-width="1.1"/>`,
  // 7: Headphone Gaming & Bandana Merah
  `<path d="M27 17.5 q15 -3 29 0 v3.5 q-14 -2 -29 0 Z" fill="#ef4444" stroke="#12343b" stroke-width="1.2"/>
   <path d="M29 24.5 Q29 8.2 42 8.2 Q55 8.2 55 21" fill="none" stroke="#1e293b" stroke-width="3.1" stroke-linecap="round"/>
   <rect x="29.5" y="19.8" width="7.2" height="10.4" rx="3.4" fill="#1e293b" stroke="#22c55e" stroke-width="1.6"/>
   <circle cx="33.1" cy="25" r="1.9" fill="#4ade80"/>`
];

export function duckSVG(color = "#ffd23f", variant = 0) {
  const fill = safeColor(color, "#ffd23f");
  const idx = Math.abs(Math.floor(Number(variant) || 0)) % ACCESSORIES.length;
  const acc = ACCESSORIES[idx];
  const isLight = isLightColor(fill);
  const strokeColor = isLight ? "#0f172a" : "#152b3c";
  const wingFill = isLight ? "rgba(148,163,184,0.34)" : "rgba(255,255,255,0.28)";

  return `<svg class="duck-svg" viewBox="0 0 74 58" width="100%" height="100%" aria-hidden="true">
    <ellipse cx="36" cy="52" rx="23" ry="4" fill="rgba(7,34,54,0.36)"/>
    <ellipse cx="35" cy="52.5" rx="26.5" ry="2.7" fill="none" stroke="rgba(255,255,255,0.58)" stroke-width="1.4" stroke-dasharray="10 6"/>
    <g class="duck-body">
      <path d="M9 30 Q11 23 16 26 Q18 33 27 32 Q25 12 43 12 Q60 13 58 32 Q63 39 59 46 Q52 52 39 52 H27 Q11 51 9 36 Z"
            fill="${fill}" stroke="${strokeColor}" stroke-width="2.3" stroke-linejoin="round"/>
      <path d="M13 42 Q26 49 54 44 Q49 51 38 51 H27 Q16 50 13 42 Z"
            fill="#0f172a" fill-opacity="0.14"/>
      <path d="M32 16.6 Q42 13 50 17"
            fill="none" stroke="#ffffff" stroke-opacity="0.56" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M56 23 Q70 22 69 28 Q63 31 55 29 Z"
            fill="#f97316" stroke="${strokeColor}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M55 29 Q63 31 67 29 Q63 34 54 31 Z"
            fill="#ea580c" stroke="${strokeColor}" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M59 25 Q64 24.4 66 26"
            fill="none" stroke="#fed7aa" stroke-width="1.15" stroke-linecap="round"/>
      <circle cx="47.5" cy="23.5" r="3.4" fill="#0f172a"/>
      <circle cx="48.7" cy="22.1" r="1.25" fill="#ffffff"/>
      <circle cx="46.4" cy="24.6" r="0.55" fill="#ffffff" opacity="0.82"/>
      <ellipse cx="41.8" cy="29.8" rx="3.1" ry="2" fill="#fb7185" opacity="0.56"/>
      <g class="duck-wing">
        <path d="M20 37 Q32 32.5 44 39 Q40 46.5 28 45.5 Q20 44.5 20 37 Z"
              fill="${wingFill}" stroke="${strokeColor}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M25 40 Q32 42.5 39 40"
              fill="none" stroke="${strokeColor}" stroke-width="1.4" stroke-linecap="round" opacity="0.52"/>
      </g>
      ${acc}
    </g>
  </svg>`;
}

// Alias backward-compatibility
export const duck = duckSVG;

// Latar tepian sungai (rumput, pagar putih, tebing tanah, alang-alang, dermaga kayu & perahu)
export function riverBackdropSVG(idPrefix = "rv", compact = false) {
  const safePrefix = String(idPrefix || "rv").replace(/[^a-zA-Z0-9_-]/g, "") || "rv";
  const gGrass = `${safePrefix}_grass`;
  const gDirt = `${safePrefix}_dirt`;
  const gWood = `${safePrefix}_wood`;

  const fencePosts = [];
  for (let x = 20; x < 1000; x += 65) {
    fencePosts.push(`<rect x="${x}" y="2" width="5" height="18" rx="1" fill="#f8fafc" opacity="0.92"/>`);
  }

  const reeds = compact
    ? `<g stroke="#365314" stroke-width="3" fill="none" stroke-linecap="round">
         <path d="M70 90 Q66 56 60 44 M78 90 Q82 54 89 46"/>
         <path d="M290 90 Q286 58 281 48 M520 90 Q526 52 534 44"/>
         <path d="M910 90 Q904 54 898 46 M918 90 Q926 60 932 50"/>
       </g>`
    : `<g stroke="#365314" stroke-width="2.8" fill="none" stroke-linecap="round">
         <path d="M44 96 Q38 62 32 48 M52 96 Q54 58 62 42 M60 96 Q68 68 74 56"/>
         <path d="M196 95 Q192 66 186 54 M206 95 Q210 60 218 46 M215 95 Q222 70 229 58"/>
         <path d="M358 94 Q354 66 347 52 M368 94 Q374 62 381 48"/>
         <path d="M518 96 Q512 64 504 50 M528 96 Q532 58 540 44 M536 96 Q546 70 554 58"/>
         <path d="M675 95 Q671 64 664 52 M684 95 Q689 58 696 46"/>
         <path d="M884 96 Q879 62 872 48 M893 96 Q898 56 906 42 M902 96 Q910 68 918 56"/>
       </g>
       <g fill="#4d7c0f" opacity="0.9">
         <ellipse cx="48" cy="95" rx="18" ry="5"/>
         <ellipse cx="204" cy="95" rx="20" ry="5"/>
         <ellipse cx="364" cy="94" rx="15" ry="4.5"/>
         <ellipse cx="527" cy="95" rx="22" ry="5"/>
         <ellipse cx="680" cy="95" rx="16" ry="4.5"/>
         <ellipse cx="894" cy="95" rx="19" ry="5"/>
       </g>`;

  const pier = compact
    ? `<g transform="translate(728, 70)">
         <rect x="6" y="34" width="5" height="22" fill="#451a03"/>
         <rect x="52" y="34" width="5" height="22" fill="#451a03"/>
         <polygon points="10,4 58,4 74,40 0,40" fill="url(#${gWood})" stroke="#451a03" stroke-width="1.6"/>
         <line x1="8" y1="13" x2="62" y2="13" stroke="#78350f" stroke-width="1.3"/>
         <line x1="5" y1="22" x2="66" y2="22" stroke="#78350f" stroke-width="1.3"/>
         <line x1="2" y1="31" x2="70" y2="31" stroke="#78350f" stroke-width="1.3"/>
       </g>`
    : `<g transform="translate(720, 74)">
         <rect x="10" y="38" width="6" height="34" rx="1" fill="#451a03"/>
         <rect x="68" y="38" width="6" height="34" rx="1" fill="#451a03"/>
         <polygon points="14,2 68,2 86,44 -2,44" fill="url(#${gWood})" stroke="#451a03" stroke-width="2"/>
         <line x1="11" y1="11" x2="72" y2="11" stroke="#78350f" stroke-width="1.5"/>
         <line x1="7" y1="20" x2="76" y2="20" stroke="#78350f" stroke-width="1.5"/>
         <line x1="3" y1="29" x2="80" y2="29" stroke="#78350f" stroke-width="1.5"/>
         <line x1="0" y1="37" x2="83" y2="37" stroke="#78350f" stroke-width="1.5"/>
         <g transform="translate(76, 12) rotate(14)">
           <path d="M0 10 Q24 0 52 10 L44 26 Q22 30 6 25 Z" fill="#e2e8f0" stroke="#475569" stroke-width="1.6"/>
           <path d="M8 12 Q24 6 42 12 L38 22 Q22 25 11 21 Z" fill="#94a3b8"/>
           <line x1="20" y1="10" x2="18" y2="23" stroke="#64748b" stroke-width="2.2"/>
           <line x1="32" y1="10" x2="31" y2="23" stroke="#64748b" stroke-width="2.2"/>
         </g>
       </g>`;

  return `<svg class="river-bank-svg" viewBox="0 0 1000 135" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="${gGrass}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#84cc16"/>
        <stop offset="100%" stop-color="#4d7c0f"/>
      </linearGradient>
      <linearGradient id="${gDirt}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#a8805c"/>
        <stop offset="52%" stop-color="#825f41"/>
        <stop offset="100%" stop-color="#533923"/>
      </linearGradient>
      <linearGradient id="${gWood}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#d6a56e"/>
        <stop offset="100%" stop-color="#9a6b3d"/>
      </linearGradient>
    </defs>

    <rect x="0" y="0" width="1000" height="32" fill="url(#${gGrass})"/>
    <rect x="0" y="6" width="1000" height="3.2" fill="#f8fafc" opacity="0.9"/>
    <rect x="0" y="13" width="1000" height="2.6" fill="#e2e8f0" opacity="0.82"/>
    ${fencePosts.join("")}

    <path d="M0 24 Q140 19 290 25 T620 22 T1000 24 L1000 96 L0 96 Z" fill="url(#${gDirt})"/>
    <path d="M0 26 Q180 21 360 28 T760 23 T1000 27" fill="none" stroke="#65a30d" stroke-width="5" opacity="0.72"/>

    <ellipse cx="130" cy="56" rx="22" ry="6" fill="#6b4a2f" opacity="0.4"/>
    <ellipse cx="420" cy="64" rx="28" ry="7" fill="#6b4a2f" opacity="0.35"/>
    <ellipse cx="640" cy="48" rx="18" ry="5" fill="#d6b493" opacity="0.28"/>
    <ellipse cx="835" cy="68" rx="26" ry="6" fill="#6b4a2f" opacity="0.4"/>

    <path d="M0 89 Q120 96 250 91 T530 95 T800 90 T1000 94 L1000 104 L0 104 Z" fill="#3f6212" opacity="0.6"/>
    <path d="M0 95 Q160 101 340 96 T700 99 T1000 95 L1000 135 L0 135 Z" fill="rgba(255,255,255,0.18)"/>

    ${reeds}
    ${pier}
  </svg>`;
}

// Kedalaman Y & skala bebek (adaptif hingga 20 tim)
export function getDuckDepthStyle(idx, total, compact = false) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const ratio = safeTotal === 1 ? 0.5 : Math.max(0, Math.min(1, idx / (safeTotal - 1)));
  const isSmall = safeTotal <= 3;
  const isMega = safeTotal > 12;
  const isCrowded = safeTotal > 8;

  const topMin = compact
    ? (isSmall ? 48 : isCrowded ? 38 : 42)
    : (isSmall ? 44 : isCrowded ? 32 : 36);
  const topMax = compact
    ? (isSmall ? 76 : isCrowded ? 86 : 80)
    : (isSmall ? 74 : isCrowded ? 87 : 82);

  const scaleMin = compact
    ? (isMega ? 0.56 : isCrowded ? 0.66 : 0.86)
    : (isMega ? 0.62 : isCrowded ? 0.72 : 0.84);
  const scaleMax = compact
    ? (isMega ? 0.72 : isCrowded ? 0.84 : 1.06)
    : (isMega ? 0.82 : isCrowded ? 0.92 : 1.08);

  const topPct = topMin + ratio * (topMax - topMin);
  const scale = scaleMin + ratio * (scaleMax - scaleMin);
  return { topPct, scale, zBase: 10 + Math.round(ratio * 24) };
}

// Pemetaan jarak ke koridor renang horizontal agar tidak keluar batas tepi sungai
export function getTrackPercent(distance, maxDist) {
  const safeMax = Math.max(1, Number(maxDist) || FINISH_PER_Q);
  const safeDist = Math.max(0, Number(distance) || 0);
  const norm = Math.max(0, Math.min(1, safeDist / safeMax));
  return 7 + norm * 82;
}

// Hindari nameplate terpotong di sisi kiri/kanan arena
export function computeTagAlign(pct) {
  const p = Number(pct) || 0;
  if (p < 14) return "tag-align-left";
  if (p > 84) return "tag-align-right";
  return "";
}

// Hindari balon ucapan terpotong di sisi kiri/kanan arena
export function computeSpeechAlign(pct) {
  const p = Number(pct) || 0;
  if (p < 22) return "speech-align-left";
  if (p > 74) return "speech-align-right";
  return "";
}

export const SAMPLE = [
  { q: "Apa ibu kota Australia?", options: ["Sydney", "Canberra", "Melbourne", "Perth"], answer: 1, timeLimit: 15 },
  { q: "Planet terbesar di tata surya kita?", options: ["Jupiter", "Saturnus", "Bumi", "Neptunus"], answer: 0, timeLimit: 15 },
  { q: "Lambang kimia untuk emas adalah?", options: ["Ag", "Fe", "Au", "Cu"], answer: 2, timeLimit: 15 },
  { q: "Tahun proklamasi kemerdekaan Indonesia?", options: ["1942", "1949", "1950", "1945"], answer: 3, timeLimit: 15 },
  { q: "Samudra terluas di dunia adalah?", options: ["Hindia", "Pasifik", "Atlantik", "Arktik"], answer: 1, timeLimit: 15 },
  { q: "Berapa hasil dari 12 × 8 − 6?", options: ["84", "96", "90", "88"], answer: 2, timeLimit: 20 }
];

// ========== CSV PARSER (Format KMI / Blooket, koma/titik koma/tab, BOM, multiline) ==========
export function parseKMICSVDetailed(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "");
  if (!clean.trim()) return { questions: [], warnings: ["File CSV kosong."] };

  const delimiter = detectDelimiter(clean);
  const rows = parseCSVRows(clean, delimiter);
  const questions = [];
  const warnings = [];

  if (rows.length === 0) return { questions, warnings: ["File CSV kosong."] };

  const headerMap = detectHeaderMap(rows);
  const startIdx = headerMap ? headerMap.headerRowIdx + 1 : 0;

  for (let i = startIdx; i < rows.length; i++) {
    const cols = rows[i];
    if (cols.every(c => !String(c || "").trim())) continue;

    let qCol, optCols, timeCol, correctCol;
    if (headerMap) {
      ({ qCol, optCols, timeCol, correctCol } = headerMap);
    } else if (cols.length === 7 && !/^\d+$/.test(String(cols[0] || "").trim())) {
      qCol = 0; optCols = [1, 2, 3, 4]; timeCol = 5; correctCol = 6;
    } else {
      qCol = 1; optCols = [2, 3, 4, 5]; timeCol = 6; correctCol = 7;
    }

    const minCols = Math.max(qCol, optCols[1] ?? 3) + 1;
    if (cols.length < minCols) {
      warnings.push(`Baris ${i + 1}: kolom kurang (${cols.length}), dilewati.`);
      continue;
    }

    const qText = String(cols[qCol] ?? "").trim();
    if (!qText) {
      warnings.push(`Baris ${i + 1}: teks soal kosong, dilewati.`);
      continue;
    }

    const indexedOptions = optCols
      .map((colIdx, pos) => ({ origNum: pos + 1, text: String(cols[colIdx] ?? "").trim() }))
      .filter(item => item.text.length > 0);

    if (indexedOptions.length < 2) {
      warnings.push(`Baris ${i + 1}: minimal 2 pilihan jawaban, dilewati.`);
      continue;
    }

    const options = indexedOptions.map(item => item.text);

    const timeParsed = parseInt(String(cols[timeCol] ?? "").trim(), 10);
    const timeLimit = Number.isFinite(timeParsed) && timeParsed > 0
      ? Math.max(5, Math.min(300, timeParsed))
      : DURATION;

    const rawCorrect = String(cols[correctCol] ?? "").trim();
    let correctIdx = -1;

    const numMatches = rawCorrect.match(/\d+/g);
    if (numMatches && numMatches.length > 0) {
      if (numMatches.length > 1) {
        warnings.push(`Baris ${i + 1}: terdeteksi lebih dari 1 kunci ("${rawCorrect}"), digunakan opsi pertama.`);
      }
      const targetNum = parseInt(numMatches[0], 10);
      correctIdx = indexedOptions.findIndex(item => item.origNum === targetNum);
    }

    if (correctIdx < 0) {
      const letterPos = OPTION_LETTERS.indexOf(rawCorrect.toUpperCase());
      if (letterPos >= 0) {
        correctIdx = indexedOptions.findIndex(item => item.origNum === letterPos + 1);
      }
    }

    if (correctIdx < 0 && rawCorrect.length > 0) {
      const lowerCorrect = rawCorrect.toLowerCase();
      correctIdx = options.findIndex(opt => opt.toLowerCase() === lowerCorrect);
    }

    if (correctIdx < 0 || correctIdx >= options.length) {
      warnings.push(`Baris ${i + 1}: kunci jawaban tidak valid ("${rawCorrect}"), diset ke ${OPTION_LETTERS[0]}.`);
      correctIdx = 0;
    }

    questions.push({
      q: qText,
      options,
      answer: correctIdx,
      timeLimit
    });
  }

  return { questions, warnings };
}

export function parseKMICSV(text) {
  return parseKMICSVDetailed(text).questions;
}

function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0).slice(0, 5);
  const sample = lines.join("\n");
  let commas = 0, semis = 0, tabs = 0, inQuotes = false;

  for (let i = 0; i < sample.length; i++) {
    const ch = sample[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === ",") commas++;
      else if (ch === ";") semis++;
      else if (ch === "\t") tabs++;
    }
  }

  if (tabs > commas && tabs > semis) return "\t";
  return semis > commas ? ";" : ",";
}

function detectHeaderMap(rows) {
  const limit = Math.min(rows.length, 5);
  for (let r = 0; r < limit; r++) {
    const cols = rows[r].map(c => String(c || "").toLowerCase().trim());
    const joined = cols.join(" ");

    const hasQ = cols.some(c =>
      c.length <= 35 && (
        c.includes("question text") || c === "question" || c === "pertanyaan" || c === "soal" || c === "teks soal"
      )
    );
    const hasAns = cols.some(c =>
      c.length <= 35 && (
        c.includes("correct") || c.includes("kunci") || c.includes("jawaban benar") ||
        c.includes("answer 1") || c.includes("opsi 1") || c.includes("pilihan 1")
      )
    );

    if (hasQ || (hasAns && cols.length >= 6)) {
      const qIdx = cols.findIndex(c =>
        c.length <= 35 && (
          c.includes("question text") || c === "question" || c === "pertanyaan" || c === "soal" || c === "teks soal"
        )
      );
      const optIdxs = [];
      for (let n = 1; n <= 4; n++) {
        const letter = String.fromCharCode(96 + n);
        const rx = new RegExp(`^(answer|ans|opsi|pilihan|option)\\s*${n}\\b`);
        const found = cols.findIndex(c => rx.test(c) || c === letter);
        if (found >= 0) optIdxs.push(found);
      }
      const timeIdx = cols.findIndex(c => c.length <= 35 && (c.includes("time") || c.includes("waktu") || c.includes("durasi")));
      const correctIdxCol = cols.findIndex(c =>
        c.length <= 35 && (c.includes("correct") || c.includes("kunci") || c.includes("jawaban benar"))
      );

      const fallbackBase = qIdx === 0 ? 0 : 1;
      return {
        headerRowIdx: r,
        qCol: qIdx >= 0 ? qIdx : fallbackBase,
        optCols: optIdxs.length >= 2 ? optIdxs : [fallbackBase + 1, fallbackBase + 2, fallbackBase + 3, fallbackBase + 4],
        timeCol: timeIdx >= 0 ? timeIdx : fallbackBase + 5,
        correctCol: correctIdxCol >= 0 ? correctIdxCol : fallbackBase + 6
      };
    }

    if (joined.includes("question #") || (cols[0] === "no" && cols.length >= 7)) {
      return { headerRowIdx: r, qCol: 1, optCols: [2, 3, 4, 5], timeCol: 6, correctCol: 7 };
    }
  }
  return null;
}

function parseCSVRows(text, delimiter) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = "";
      } else if (ch === "\r" && next === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// ========== UTILITAS ROOM, TIM, WAKTU ==========
function randomInt(max) {
  try {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % max;
    }
  } catch (_) {}
  return Math.floor(Math.random() * max);
}

export function generateRoomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars.charAt(randomInt(chars.length));
  return code;
}

export function generateTeamId() {
  const suffix = Array.from({ length: 8 }, () => randomInt(36).toString(36)).join("");
  return `team_${suffix}`;
}

export function getTeamShortId(teamId) {
  return String(teamId || "").slice(-4).toUpperCase() || "----";
}

export function getPlayerJoinURL(roomCode) {
  const cleanCode = encodeURIComponent(String(roomCode || "").trim().toUpperCase());
  try {
    return new URL(`player.html?room=${cleanCode}`, window.location.href).href;
  } catch (_) {
    return `player.html?room=${cleanCode}`;
  }
}

export function formatTime(seconds) {
  const num = Number(seconds);
  const s = Number.isFinite(num) ? Math.max(0, Math.floor(num)) : 0;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

export function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ========== WEB AUDIO SFX (tanpa file eksternal) ==========
let audioCtx = null;
let muted = false;

try {
  muted = localStorage.getItem("lqr_muted") === "1";
} catch (_) {}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("lqr_muted", muted ? "1" : "0"); } catch (_) {}
  if (!muted) {
    unlockAudio();
    playSound("pop");
  }
  return muted;
}

export function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch (_) {}
}

function tone(freq, dur, type = "sine", vol = 0.14, endFreq = null, delay = 0) {
  if (muted) return;
  try {
    if (!audioCtx) unlockAudio();
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.onended = () => {
      try { osc.disconnect(); gain.disconnect(); } catch (_) {}
    };
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  } catch (_) {}
}

export function playSound(kind) {
  if (muted) return;
  switch (kind) {
    case "quack":
      tone(660, 0.09, "sawtooth", 0.08, 330, 0);
      tone(540, 0.08, "square", 0.045, 250, 0.025);
      tone(740, 0.12, "sawtooth", 0.075, 370, 0.12);
      break;
    case "pop":
      tone(520, 0.07, "sine", 0.12, 780);
      break;
    case "join":
      tone(494, 0.08, "triangle", 0.11, 659, 0);
      tone(740, 0.12, "triangle", 0.11, 880, 0.06);
      break;
    case "reaction":
      tone(600, 0.05, "sine", 0.07, 940);
      break;
    case "select":
      tone(440, 0.08, "triangle", 0.12, 660);
      break;
    case "lock":
      tone(392, 0.07, "triangle", 0.12, 523.25, 0);
      tone(659.25, 0.11, "sine", 0.1, null, 0.06);
      break;
    case "tick":
      tone(880, 0.05, "square", 0.045, 620);
      break;
    case "urgent":
      tone(988, 0.08, "square", 0.065, 740);
      break;
    case "countdown":
      tone(523.25, 0.16, "triangle", 0.16, 480);
      break;
    case "go":
      tone(523.25, 0.12, "triangle", 0.15, null, 0);
      tone(659.25, 0.12, "triangle", 0.15, null, 0.08);
      tone(783.99, 0.12, "triangle", 0.15, null, 0.16);
      tone(1046.5, 0.35, "triangle", 0.18, null, 0.24);
      break;
    case "correct":
      tone(523.25, 0.11, "triangle", 0.15, null, 0);
      tone(659.25, 0.11, "triangle", 0.15, null, 0.09);
      tone(783.99, 0.22, "triangle", 0.16, null, 0.18);
      break;
    case "wrong":
      tone(290, 0.16, "sawtooth", 0.08, 220, 0);
      tone(220, 0.28, "sawtooth", 0.08, 160, 0.13);
      break;
    case "streak":
      tone(587.33, 0.08, "triangle", 0.13, null, 0);
      tone(783.99, 0.08, "triangle", 0.13, null, 0.07);
      tone(987.77, 0.18, "triangle", 0.15, 1174.66, 0.14);
      break;
    case "reveal":
      tone(440, 0.1, "triangle", 0.13, null, 0);
      tone(554.37, 0.1, "triangle", 0.13, null, 0.08);
      tone(659.25, 0.22, "triangle", 0.14, null, 0.16);
      break;
    case "overtake":
      tone(392, 0.09, "sine", 0.13, 587, 0);
      tone(587, 0.11, "sine", 0.13, 880, 0.08);
      tone(880, 0.18, "triangle", 0.13, 1174, 0.16);
      break;
    case "fever":
      tone(587.33, 0.1, "square", 0.075, null, 0);
      tone(739.99, 0.1, "square", 0.075, null, 0.09);
      tone(880, 0.1, "square", 0.075, null, 0.18);
      tone(1174.66, 0.35, "triangle", 0.16, null, 0.27);
      break;
    case "finish":
      tone(523.25, 0.1, "triangle", 0.14, null, 0);
      tone(659.25, 0.1, "triangle", 0.14, null, 0.08);
      tone(783.99, 0.12, "triangle", 0.15, null, 0.16);
      tone(987.77, 0.14, "triangle", 0.15, null, 0.25);
      tone(1046.5, 0.36, "triangle", 0.17, null, 0.34);
      break;
    case "win": {
      const notes = [523.25, 659.25, 783.99, 659.25, 783.99, 1046.5];
      const times = [0, 0.12, 0.24, 0.36, 0.48, 0.62];
      notes.forEach((n, i) => tone(n, i === 5 ? 0.55 : 0.14, "triangle", 0.16, null, times[i]));
      break;
    }
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", unlockAudio, { once: true, passive: true });
}

// ========== CONFETTI CANVAS (AMAN RE-TRIGGER & RETINA DPR) ==========
const confettiStates = new WeakMap();

export function launchConfetti(canvas, durationMs = 4500, options = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const prev = confettiStates.get(canvas);
  if (prev) {
    cancelAnimationFrame(prev.rafId);
    window.removeEventListener("resize", prev.onResize);
  }

  let vw = window.innerWidth;
  let vh = window.innerHeight;

  const onResize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vw = window.innerWidth;
    vh = window.innerHeight;
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  onResize();
  window.addEventListener("resize", onResize);

  const palette = options.colors || ["#ffd23f", "#ef4444", "#3b82f6", "#10b981", "#c77dff", "#ff85c0", "#ffffff"];
  const count = options.particleCount || 140;
  const shapes = ["rect", "circle", "ribbon"];

  const pieces = Array.from({ length: count }, () => ({
    x: Math.random() * vw,
    y: -24 - Math.random() * vh * 0.55,
    w: 6 + Math.random() * 8,
    h: 5 + Math.random() * 8,
    vx: (Math.random() - 0.5) * 4.2,
    vy: 2.6 + Math.random() * 4.6,
    wobble: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.24,
    shape: shapes[Math.floor(Math.random() * shapes.length)],
    color: palette[Math.floor(Math.random() * palette.length)]
  }));

  const state = { rafId: 0, onResize };
  confettiStates.set(canvas, state);

  const start = performance.now();
  const frame = t => {
    const elapsed = t - start;
    ctx.clearRect(0, 0, vw, vh);
    const fade = elapsed > durationMs - 1000 ? Math.max(0, (durationMs - elapsed) / 1000) : 1;
    ctx.globalAlpha = fade;

    let alive = false;
    for (const p of pieces) {
      p.wobble += 0.08;
      p.x += p.vx + Math.sin(p.wobble) * 0.9;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y < vh + 36) alive = true;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === "ribbon") {
        ctx.fillRect(-p.w * 0.9, -p.h * 0.25, p.w * 1.8, p.h * 0.5);
      } else {
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }

    if (elapsed < durationMs && alive) {
      state.rafId = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, vw, vh);
      window.removeEventListener("resize", onResize);
      confettiStates.delete(canvas);
    }
  };
  state.rafId = requestAnimationFrame(frame);
}

// ========== CSV HELPERS ==========
function safeCsvText(v) {
  const s = String(v ?? "");
  return /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
}

function csvEscape(v) {
  const s = String(v ?? "");
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function safeFilename(name) {
  return String(name || "export").replace(/[^a-zA-Z0-9._-]/g, "_");
}

function triggerDownload(filename, content) {
  const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeFilename(filename);
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function downloadCSVTemplate() {
  const lines = [
    ["Question #", "Question Text", "Answer 1", "Answer 2", "Answer 3", "Answer 4", "Time Limit (sec)", "Correct Answer(s)"],
    [1, "Apa ibu kota Indonesia?", "Bandung", "Jakarta", "Surabaya", "Medan", 15, 2],
    [2, "Hasil dari 15 + 27 adalah?", "40", "41", "42", "43", 20, 3],
    [3, "Gunung tertinggi di Pulau Jawa?", "Semeru", "Merapi", "Bromo", "Salak", 15, 1],
    [4, "Benar atau Salah: Bumi mengelilingi Matahari.", "Benar", "Salah", "", "", 10, 1]
  ].map(r => r.map(csvEscape).join(","));
  triggerDownload("template_soal_quack_race.csv", lines.join("\r\n"));
}

export function exportResultsCSV(roomCode, sortedTeams, players, playerStats, streaks) {
  const safeCode = safeFilename(roomCode || "ROOM");
  const validTeams = (sortedTeams || []).filter(([id, t]) => id && t);
  const lines = [];

  lines.push(`HASIL LIVE QUACK RACE - ROOM ${safeCode}`);
  lines.push("");
  lines.push(["Peringkat", "Nama Tim", "Jarak (m)", "Streak Akhir"].map(csvEscape).join(","));
  validTeams.forEach(([id, t], idx) => {
    lines.push([idx + 1, safeCsvText(t.name || id), Math.round(Number(t.distance) || 0), streaks?.[id] || 0].map(csvEscape).join(","));
  });

  lines.push("");
  lines.push(["Nama Pemain", "Tim", "Skor Total", "Benar", "Total Jawab", "Akurasi (%)", "Rata-rata Waktu (detik)"].map(csvEscape).join(","));
  const teamNameMap = Object.fromEntries(validTeams.map(([id, t]) => [id, t.name || id]));

  Object.entries(players || {})
    .filter(([, p]) => p && typeof p === "object")
    .map(([pUid, p]) => {
      const st = playerStats?.[pUid] || {};
      const answered = Number(st.answered) || 0;
      const correct = Number(st.correct) || 0;
      const totalTime = Number(st.totalTime) || 0;
      const acc = answered > 0 ? Math.round((correct / answered) * 100) : 0;
      const avg = answered > 0 ? (totalTime / answered).toFixed(2) : "-";
      return {
        name: p.name || "Pemain",
        team: teamNameMap[p.teamId] || "-",
        score: Number(st.score) || 0,
        correct,
        answered,
        acc,
        avg
      };
    })
    .sort((a, b) => b.score - a.score)
    .forEach(r => {
      lines.push([safeCsvText(r.name), safeCsvText(r.team), Math.round(r.score), r.correct, r.answered, `${r.acc}%`, r.avg].map(csvEscape).join(","));
    });

  triggerDownload(`hasil_quack_race_${safeCode}.csv`, lines.join("\r\n"));
}
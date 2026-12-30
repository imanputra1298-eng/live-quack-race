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

export const DURATION = 20;
export const DRIFT = 1.5;
export const BASE_POINTS = 90;
export const SPEED_BONUS_MAX = 50;
export const FINISH_PER_Q = 140;
export const SYNC_BONUS = 20;
export const STREAK_BONUS = [0, 0, 10, 20, 30, 50];

export const COLORS = [
  "#ffd23f", "#ff6b6b", "#4cc9f0", "#ff9f1c",
  "#c77dff", "#80ed99", "#ff85c0", "#f8fafc"
];

export const OPTION_COLORS = [
  "#ef4444", // A - Merah Arcade
  "#3b82f6", // B - Biru Elektrik
  "#f59e0b", // C - Kuning Emas
  "#10b981"  // D - Hijau Zamrud
];

export const TEAM_PRESETS = [
  "Bebek Kilat", "Quack Squad", "Golden Duck", "Turbo Pond",
  "Super Paruh", "Wave Riders", "Aqua Nitro", "Kwek Legend"
];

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

// ========== SKOR & PERINGKAT ==========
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

export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[c]));

export function safeColor(color, fallback = "#ffd23f") {
  const c = String(color || "").trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(c) ? c : fallback;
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

// ========== VISUAL BEBEK SVG (UPGRADED + BEBAS KONFLIK ID) ==========
const ACCESSORIES = [
  // 0: Mahkota Emas
  `<path d="M29 15 L31 6 L37 11 L43 4 L49 11 L54 6 L53 16 Z" fill="#fbbf24" stroke="#12343b" stroke-width="1.8" stroke-linejoin="round"/>
   <rect x="29.5" y="14" width="23" height="2.8" rx="1" fill="#f59e0b" stroke="#12343b" stroke-width="1.1"/>
   <circle cx="43" cy="10.2" r="1.7" fill="#ef4444"/>
   <circle cx="33.5" cy="11.5" r="1.1" fill="#38bdf8"/>
   <circle cx="51" cy="11.5" r="1.1" fill="#38bdf8"/>`,
  // 1: Kacamata Hitam Sporty
  `<line x1="29" y1="22.5" x2="40" y2="22.5" stroke="#0f172a" stroke-width="2" stroke-linecap="round"/>
   <rect x="40" y="19.5" width="14.5" height="7.6" rx="3" fill="#0f172a" stroke="#e2e8f0" stroke-width="1.2"/>
   <path d="M42.8 21.2 L46 25.4 M46.4 21 L48.3 23.4" stroke="#38bdf8" stroke-width="1.35" stroke-linecap="round" opacity="0.88"/>`,
  // 2: Pita Merah
  `<path d="M31 14.5 L22.5 10 L24.5 20.5 Z M31 14.5 L39.5 9.5 L38 20 Z" fill="#ef4444" stroke="#12343b" stroke-width="1.5" stroke-linejoin="round"/>
   <circle cx="31" cy="15" r="2.8" fill="#fb7185" stroke="#12343b" stroke-width="1.4"/>`,
  // 3: Topi Kapten
  `<path d="M28 16 Q42 4 54 15 Z" fill="#f8fafc" stroke="#12343b" stroke-width="1.7" stroke-linejoin="round"/>
   <path d="M29 14.5 h25 v4.2 h-25 Z" fill="#1d4ed8" stroke="#12343b" stroke-width="1.4"/>
   <circle cx="42" cy="16.6" r="1.4" fill="#fbbf24"/>
   <path d="M46 18.7 h11 q1.2 1.6 -1.5 2.7 h-9.5 Z" fill="#0f172a"/>`,
  // 4: Bandana Ninja / Api
  `<path d="M27 16.8 q15 -3.5 29.2 0 v4 q-14.2 -2.4 -29.2 0 Z" fill="#ef4444" stroke="#12343b" stroke-width="1.3"/>
   <path d="M27.2 18.2 q-7 1.5 -10.8 -2.4 l2.4 6.4 q4.4 -1.4 8.4 -1 Z" fill="#dc2626" stroke="#12343b" stroke-width="1.3" stroke-linejoin="round"/>
   <rect x="40.5" y="15.7" width="9.5" height="3.1" rx="1" fill="#e2e8f0" stroke="#12343b" stroke-width="1"/>`,
  // 5: Topi Pesta
  `<path d="M32 15.5 L41 2.2 L50 15 Z" fill="#a855f7" stroke="#12343b" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M35 11.2 L46.5 9.8 M37.5 7.5 L44.2 6.8" stroke="#facc15" stroke-width="1.8" stroke-linecap="round"/>
   <circle cx="41" cy="2.5" r="2.6" fill="#facc15" stroke="#12343b" stroke-width="1.2"/>`,
  // 6: Helm Balap Aero
  `<path d="M25.5 22.5 Q27.5 7.5 44 8.8 Q56 10 56 21.8 Q44.5 18.5 25.5 22.5 Z" fill="#0f172a" fill-opacity="0.92" stroke="#38bdf8" stroke-width="1.8" stroke-linejoin="round"/>
   <path d="M34 10.5 Q42 10 47 16" fill="none" stroke="#f8fafc" stroke-width="2" stroke-linecap="round" opacity="0.75"/>
   <path d="M44.5 14 Q54.5 14.8 55.2 20.6 Q49 19.6 44.5 18.6 Z" fill="#38bdf8" fill-opacity="0.72"/>`,
  // 7: Headphone Gaming
  `<path d="M29 24.5 Q29 8.2 42 8.2 Q55 8.2 55 21" fill="none" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
   <rect x="29.5" y="19.8" width="7.2" height="10.4" rx="3.4" fill="#1e293b" stroke="#22c55e" stroke-width="1.6"/>
   <circle cx="33.1" cy="25" r="1.9" fill="#4ade80"/>`
];

export function duckSVG(color = "#ffd23f", variant = 0) {
  const fill = safeColor(color, "#ffd23f");
  const idx = Math.abs(Math.floor(Number(variant) || 0)) % ACCESSORIES.length;
  const acc = ACCESSORIES[idx];

  return `<svg class="duck-svg" viewBox="0 0 72 56" width="100%" height="100%" aria-hidden="true">
    <ellipse cx="36" cy="51.5" rx="23" ry="3.8" fill="rgba(15,23,42,0.28)"/>
    <ellipse cx="36" cy="52" rx="16" ry="1.8" fill="rgba(125,211,252,0.25)"/>
    <g class="duck-body">
      <path d="M10 30 Q12 24 16 26 Q18 33 27 32 Q25 13 43 13 Q59 14 57 32 Q62 39 58 45 Q52 51 39 51 H27 Q12 50 10 36 Z"
            fill="${fill}" stroke="#12343b" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M14 42 Q26 48 53 43 Q48 50 38 50 H27 Q17 49 14 42 Z"
            fill="#0f172a" fill-opacity="0.11"/>
      <path d="M32.5 17.2 Q41.5 13.8 49.5 17.6"
            fill="none" stroke="#ffffff" stroke-opacity="0.48" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M55 23 Q69 22 68 28 Q62 31 54 29 Z"
            fill="#f97316" stroke="#12343b" stroke-width="2" stroke-linejoin="round"/>
      <path d="M54 29 Q62 31 66 29 Q62 34 53 31 Z"
            fill="#ea580c" stroke="#12343b" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M58 25 Q63 24.4 65 26"
            fill="none" stroke="#fed7aa" stroke-width="1.15" stroke-linecap="round"/>
      <circle cx="47" cy="23.5" r="3.4" fill="#0f172a"/>
      <circle cx="48.2" cy="22.2" r="1.2" fill="#ffffff"/>
      <circle cx="45.9" cy="24.6" r="0.55" fill="#ffffff" opacity="0.82"/>
      <ellipse cx="41.5" cy="29.6" rx="3.1" ry="2" fill="#fb7185" opacity="0.58"/>
      <g class="duck-wing">
        <path d="M21 37 Q32 33 43 39 Q39 46 28 45 Q21 44 21 37 Z"
              fill="rgba(255,255,255,0.22)" stroke="#12343b" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M26 40 Q32 42 38 40"
              fill="none" stroke="#12343b" stroke-width="1.45" stroke-linecap="round" opacity="0.55"/>
      </g>
      ${acc}
    </g>
  </svg>`;
}

// Alias backward-compatibility untuk index.html lama
export const duck = duckSVG;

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

    // Penentuan pemetaan kolom (dinamis dari header atau fallback 8/7 kolom)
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

    // Simpan nomor asli opsi (1-based) agar kunci jawaban tidak bergeser saat ada opsi kosong di tengah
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

    // 1. Cek angka 1-4 (termasuk format "1,3" pada template multi-jawaban)
    const numMatches = rawCorrect.match(/\d+/g);
    if (numMatches && numMatches.length > 0) {
      if (numMatches.length > 1) {
        warnings.push(`Baris ${i + 1}: terdeteksi lebih dari 1 kunci ("${rawCorrect}"), digunakan opsi pertama.`);
      }
      const targetNum = parseInt(numMatches[0], 10);
      correctIdx = indexedOptions.findIndex(item => item.origNum === targetNum);
    }

    // 2. Cek huruf A-D
    if (correctIdx < 0) {
      const letterPos = OPTION_LETTERS.indexOf(rawCorrect.toUpperCase());
      if (letterPos >= 0) {
        correctIdx = indexedOptions.findIndex(item => item.origNum === letterPos + 1);
      }
    }

    // 3. Cek kecocokan teks persis (case-insensitive)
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
      c.includes("question text") || c === "question" || c.includes("pertanyaan") || c === "soal"
    );
    const hasAns = cols.some(c =>
      c.includes("correct") || c.includes("kunci") || c.includes("jawaban benar") ||
      c.includes("answer 1") || c.includes("opsi 1") || c.includes("pilihan 1")
    );

    if (hasQ || (hasAns && cols.length >= 6)) {
      const qIdx = cols.findIndex(c =>
        c.includes("question text") || c === "question" || c === "pertanyaan" || c === "soal"
      );
      const optIdxs = [];
      for (let n = 1; n <= 4; n++) {
        const letter = String.fromCharCode(96 + n);
        const rx = new RegExp(`^(answer|ans|opsi|pilihan|option)\\s*${n}\\b`);
        const found = cols.findIndex(c => rx.test(c) || c === letter);
        if (found >= 0) optIdxs.push(found);
      }
      const timeIdx = cols.findIndex(c => c.includes("time") || c.includes("waktu") || c.includes("durasi"));
      const correctIdxCol = cols.findIndex(c =>
        c.includes("correct") || c.includes("kunci") || c.includes("jawaban benar")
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
    lines.push([idx + 1, t.name || id, Math.round(Number(t.distance) || 0), streaks?.[id] || 0].map(csvEscape).join(","));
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
      lines.push([r.name, r.team, Math.round(r.score), r.correct, r.answered, `${r.acc}%`, r.avg].map(csvEscape).join(","));
    });

  triggerDownload(`hasil_quack_race_${safeCode}.csv`, lines.join("\r\n"));
}
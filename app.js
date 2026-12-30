import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { initializeAuth, browserSessionPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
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

export const DURATION = 20, DRIFT = 2;
export let db, uid;
let offset = 0;

export async function init() {
  try {
    const app = initializeApp(firebaseConfig);
    const auth = initializeAuth(app, { persistence: browserSessionPersistence });
    await auth.authStateReady();
    uid = (auth.currentUser || (await signInAnonymously(auth)).user).uid;
    db = getDatabase(app);
    onValue(ref(db, ".info/serverTimeOffset"), s => offset = s.val() || 0);
  } catch (e) {
    alert("Gagal terhubung ke Firebase.\n" + e.message);
    throw e;
  }
}

export const now = () => Date.now() + offset;

export function score(remaining, streak) {
  const base = 50 + 50 * Math.max(0, Math.min(1, remaining / DURATION));
  return base + [0, 0, 10, 20, 30, 50][Math.min(streak, 5)];
}

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export const rank = teams => Object.entries(teams || {}).sort((a, b) => b[1].distance - a[1].distance);

export const COLORS = ["#ffd23f","#ff6b6b","#f7f7ff","#ff9f1c","#c77dff","#80ed99","#ff85c0","#8ecae6"];

export const duckSVG = color => `<svg viewBox="0 0 64 48" width="100%" height="100%">
  <path d="M6 24q8 6 18 4q-2-20 16-20q15 2 12 20q8 14-14 18H24Q8 44 6 24z" fill="${color}" stroke="#12343b" stroke-width="2.5"/>
  <path d="M51 16q12 0 11 6q-5 5-12 2z" fill="#f77f00" stroke="#12343b" stroke-width="2"/>
  <circle cx="43" cy="17" r="3" fill="#12343b"/>
  <path d="M19 32q10 9 22 0" fill="none" stroke="#12343b" stroke-width="2.5"/>
</svg>`;

export const SAMPLE = [
  { q: "Apa ibu kota Australia?", options: ["Sydney","Canberra","Melbourne","Perth"], answer: 1 },
  { q: "Planet terbesar di tata surya?", options: ["Jupiter","Saturnus","Bumi","Neptunus"], answer: 0 },
  { q: "Lambang kimia emas?", options: ["Ag","Fe","Au","Cu"], answer: 2 },
  { q: "Tahun proklamasi kemerdekaan Indonesia?", options: ["1942","1949","1950","1945"], answer: 3 },
  { q: "Samudra terluas di dunia?", options: ["Hindia","Pasifik","Atlantik","Arktik"], answer: 1 }
];

// ========== CSV PARSER (Format KMI Blooket) ==========
export function parseKMICSV(text) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const questions = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const cols = parseCSVLine(lines[i]);
    if (cols.length < 8) continue;
    const qText = cols[1]?.trim();
    if (!qText) continue;
    const options = [cols[2], cols[3], cols[4], cols[5]]
      .map(s => (s || '').trim()).filter(s => s.length > 0);
    if (options.length < 2) continue;
    const timeLimit = parseInt(cols[6]) || 20;
    const correctAnswer = parseInt(cols[7]) - 1;
    questions.push({
      q: qText,
      options: options,
      answer: Math.max(0, Math.min(3, correctAnswer)),
      timeLimit: Math.max(5, Math.min(300, timeLimit))
    });
  }
  return questions;
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
      else { inQuotes = !inQuotes; }
    } else if (char === ',' && !inQuotes) {
      result.push(current); current = '';
    } else { current += char; }
  }
  result.push(current);
  return result;
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
  return code;
}

export function generateTeamId() {
  return 'team_' + Math.random().toString(36).substr(2, 9);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
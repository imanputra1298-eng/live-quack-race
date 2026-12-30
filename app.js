import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { initializeAuth, browserSessionPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, onValue } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
export { ref, onValue, get, set, update, increment, serverTimestamp, onDisconnect } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// GANTI dengan konfigurasi project Firebase Anda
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
    alert("Gagal terhubung ke Firebase. Periksa firebaseConfig di app.js.\n" + e.message);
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
export const duck = color => `<svg viewBox="0 0 64 48" width="100%" height="100%">
<path d="M6 24q8 6 18 4q-2-20 16-20q15 2 12 20q8 14-14 18H24Q8 44 6 24z" fill="${color}" stroke="#12343b" stroke-width="2.5"/>
<path d="M51 16q12 0 11 6q-5 5-12 2z" fill="#f77f00" stroke="#12343b" stroke-width="2"/>
<circle cx="43" cy="17" r="3" fill="#12343b"/><path d="M19 32q10 9 22 0" fill="none" stroke="#12343b" stroke-width="2.5"/></svg>`;

export const SAMPLE = [
  { q: "Apa ibu kota Australia?", options: ["Sydney","Canberra","Melbourne","Perth"], answer: 1 },
  { q: "Planet terbesar di tata surya?", options: ["Jupiter","Saturnus","Bumi","Neptunus"], answer: 0 },
  { q: "Lambang kimia emas?", options: ["Ag","Fe","Au","Cu"], answer: 2 },
  { q: "Tahun proklamasi kemerdekaan Indonesia?", options: ["1942","1949","1950","1945"], answer: 3 },
  { q: "Samudra terluas di dunia?", options: ["Hindia","Pasifik","Atlantik","Arktik"], answer: 1 }
];

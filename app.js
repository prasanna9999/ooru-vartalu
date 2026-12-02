import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, setDoc, deleteDoc, onSnapshot, query, where, updateDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, ADMIN_EMAILS } from "./firebase-config.js";

const CATS = ["పంచాయతీ", "వ్యవసాయం", "వాతావరణం", "విద్య", "ఆరోగ్యం", "కార్యక్రమాలు", "ఇతరాలు"];
const MANDALS = ["కోట", "వాకాడు", "చిట్టమూరు", "సూళ్లూరుపేట"];
const day = 86400000, now = Date.now();
const SAMPLES = [
  { id: "s1", sample: 1, cat: "పంచాయతీ", title: "ఆదివారం ఉదయం 10 గంటలకు గ్రామసభ", body: "పంచాయతీ కార్యాలయం వద్ద గ్రామసభ జరుగుతుంది. తాగునీటి సరఫరా, వీధి దీపాలు, సిమెంట్ రోడ్డు పనులపై చర్చ ఉంటుంది. గ్రామస్తులందరూ హాజరు కావాలని సర్పంచ్ కోరారు.", author: "పంచాయతీ కార్యదర్శి", t: now - 2 * 3600000 },
  { id: "s2", sample: 1, cat: "వ్యవసాయం", title: "శనగ విత్తనాలు రైతు సేవా కేంద్రంలో అందుబాటులో", body: "సబ్సిడీపై శనగ విత్తనాలు రేపటి నుంచి రైతు సేవా కేంద్రంలో ఇస్తారు. ఆధార్ కార్డు, పట్టాదారు పాస్‌బుక్ తీసుకురావాలి.", author: "వ్యవసాయ అధికారి", t: now - 20 * 3600000 },
  { id: "s3", sample: 1, cat: "వాతావరణం", title: "రెండు రోజులు తేలికపాటి వర్షాలు", body: "ఈ వారం చివరి వరకు చిరుజల్లులు పడే అవకాశం ఉంది. కోసిన పంటను కల్లాల్లో కప్పి ఉంచుకోవాలని రైతులకు సూచన.", author: "రాజు", t: now - 1 * day - 5 * 3600000 },
  { id: "s4", sample: 1, cat: "ఆరోగ్యం", title: "ఉచిత కంటి పరీక్షల శిబిరం", body: "బుధవారం ప్రాథమిక పాఠశాలలో ఉదయం 9 నుంచి మధ్యాహ్నం 1 వరకు కంటి పరీక్షలు, అవసరమైన వారికి ఉచిత కళ్లద్దాలు ఇస్తారు.", author: "ఆశా కార్యకర్త లక్ష్మి", t: now - 2 * day },
  { id: "s5", sample: 1, cat: "కార్యక్రమాలు", title: "సంక్రాంతి ముగ్గుల పోటీ నమోదు ప్రారంభం", body: "మహిళలకు ముగ్గుల పోటీ జరుగుతుంది. పేర్లు యువజన సంఘం వద్ద నమోదు చేసుకోవచ్చు. ప్రథమ బహుమతి ₹2,000.", author: "యువజన సంఘం", t: now - 3 * day },
  { id: "s6", sample: 1, cat: "విద్య", title: "పాఠశాలకు కొత్త గ్రంథాలయం", body: "ఉన్నత పాఠశాలలో 500 పుస్తకాలతో గ్రంథాలయం ప్రారంభమైంది. పూర్వ విద్యార్థులు పుస్తకాలు విరాళంగా ఇవ్వవచ్చు.", author: "ప్రధానోపాధ్యాయులు", t: now - 5 * day }
];
const THUMB = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>';

const $ = (id) => document.getElementById(id);
const configured = !String(firebaseConfig.apiKey).startsWith("PASTE");
let app, auth, db;
let user = null, isAdmin = false;
let postsA = [], postsB = [], unsubs = [], reacts = {}, comms = {};
let active = "అన్నీ", open = {}, drafts = {}, pending = false, photoData = "";
let firstPostsSnapshot = true;
function showBreakingPopup(post) {
  const modal = $("breakingPopup"), title = $("breakingPopupTitle"), body = $("breakingPopupBody"), mandal = $("breakingPopupMandal");
  if (!modal || !post) return;
  title.textContent = post.title || "తాజా బ్రేకింగ్ న్యూస్";
  body.textContent = post.body || "";
  mandal.textContent = post.mandal ? post.mandal + " మండలం" : "మన ప్రాంతం";
  modal.hidden = false;
}


if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "ఇప్పుడే";
  if (m < 60) return m + " నిమిషాల క్రితం";
  const h = Math.round(m / 60);
  if (h < 24) return h + " గంటల క్రితం";
  return Math.round(h / 24) + " రోజుల క్రితం";
}
function allPosts() { const m = {}; postsA.concat(postsB).forEach((p) => { m[p.id] = p; }); return Object.keys(m).map((k) => m[k]); }
const meId = () => (user ? user.uid : null);
const canInteract = () => configured && !!user;
function note(t) { $("note").textContent = t; }
function setNote() {
  if (!configured) return note("Firebase ఇంకా సెట్ చేయలేదు. firebase-config.js లో మీ వివరాలు పెట్టండి. ఇవి నమూనా వార్తలు మాత్రమే.");
  note(user ? "ఇక్కడ రాసిన వార్తలు ఈ యాప్ వాడే అందరికీ కనిపిస్తాయి. “నమూనా” గుర్తు ఉన్నవి ఉదాహరణలు."
            : "వార్తలు చదవడానికి లాగిన్ అవసరం లేదు. వార్త రాయడానికి, వ్యాఖ్య పెట్టడానికి, ఇష్టం నొక్కడానికి Google తో లాగిన్ అవ్వండి.");
}
function setAuthUi() {
  $("auth").textContent = user ? "లాగౌట్" : "Google తో లాగిన్";
  $("role").hidden = !user;
  $("adminDashboard").hidden = !isAdmin;
  $("role").textContent = user ? (isAdmin ? "అడ్మిన్" : "సభ్యుడు") : "";
  if (user && !$("author").value) $("author").value = user.displayName || "";
  setNote();
}

async function login() {
  const p = new GoogleAuthProvider();

  try {
    await signInWithRedirect(auth, p);
  } catch (e) {
    note("Login Error: " + (e.code || e.message));
    console.error("Google Login Error:", e);
  }
}

  

// ---- writes (one at a time) ----
let wq = Promise.resolve();
const fail = () => note("సేవ్ కాలేదు. ఇంటర్నెట్ చూసి మళ్లీ ప్రయత్నించండి.");
function saveReacts() { const u = user.uid; wq = wq.then(() => setDoc(doc(db, "reactions", u), { r: reacts[u] || {} })).catch(fail); }
function saveComments(owner) { wq = wq.then(() => setDoc(doc(db, "comments", owner), { items: comms[owner] || [] })).catch(fail); }

function counts(pid) {
  let up = 0, dn = 0;
  Object.keys(reacts).forEach((k) => { const v = (reacts[k] || {})[pid]; if (v === 1) up++; else if (v === -1) dn++; });
  return { up, dn, mine: (reacts[meId()] || {})[pid] };
}
function commentsFor(pid) {
  const out = [];
  Object.keys(comms).forEach((o) => (comms[o] || []).forEach((c) => { if (c.postId === pid) out.push({ owner: o, c }); }));
  return out.sort((a, b) => a.c.t - b.c.t);
}

// ---- render ----
function render(force) {
  const ae = document.activeElement;
  if (force !== true && ae && ae.getAttribute && ae.getAttribute("data-draft")) { pending = true; return; }
  pending = false;
  const q = $("q").value.trim().toLowerCase();
  const posts = allPosts();
  const list = posts.concat(posts.filter((p) => p.approved !== false).length < 3 ? SAMPLES : []).filter((p) =>
    (active === "అన్నీ" || p.cat === active) && (!q || (p.title + " " + p.body + " " + p.author + " " + (p.mandal || "")).toLowerCase().indexOf(q) > -1)
  ).sort((a, b) => b.t - a.t);
  const ci = canInteract();
  $("feed").innerHTML = list.length ? list.map((p) => {
    const c = counts(p.id), cl = commentsFor(p.id), id = esc(p.id), isOpen = !!open[p.id];
    let panel = "";
    if (isOpen) {
      panel = '<div class="comments">' + cl.map((x) => {
        const del = (x.owner === meId() || isAdmin) ? '<button class="link" data-delc="' + esc(x.c.id) + '" data-owner="' + esc(x.owner) + '">తొలగించండి</button>' : "";
        const who = x.owner === meId() ? "మీరు" : (x.c.name || "గ్రామస్తుడు");
        return '<div class="cm"><div class="who"><span>' + esc(who) + " · " + ago(x.c.t) + "</span>" + del + "</div><p>" + esc(x.c.text) + "</p></div>";
      }).join("") + (ci
        ? '<form class="cm-form" data-form="' + id + '"><input maxlength="300" data-draft="' + id + '" placeholder="మీ వ్యాఖ్య రాయండి…" aria-label="వ్యాఖ్య" value="' + esc(drafts[p.id] || "") + '"><button class="btn" type="submit">పంపండి</button></form>'
        : '<p class="count">వ్యాఖ్య రాయడానికి Google తో లాగిన్ అవ్వండి.</p>') + "</div>";
    }
    const canDel = !p.sample && configured && user && (isAdmin || p.uid === user.uid);
    return '<article style="margin-bottom:.9rem"><div class="meta"><span class="tag">' + esc(p.cat) + "</span><span class="tag mandal-tag">📍 " + esc(p.mandal || 'మండలం పేర్కొనలేదు') + "</span><span>" + ago(p.t) + "</span>" +
      (p.sample ? '<span class="sample">నమూనా</span>' : "") + (p.approved === false ? '<span class="sample">ఆమోదం కోసం వేచి ఉంది</span>' : "") + "</div>" +
      (p.breaking ? '<div style="background:#d00000;color:white;padding:8px 12px;border-radius:6px;font-weight:bold;margin-bottom:10px;">🔴 BREAKING NEWS</div>' : '') +
      "<h3>" + esc(p.title) + "</h3>" +
      (p.img && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(p.img) ? '<img class="photo" loading="lazy" alt="" src="' + p.img + '">' : "") +
      "<p>" + esc(p.body) + "</p>" +
      '<div class="foot"><span>రాసినవారు: ' + esc(p.author) + "</span>" +
      "<span>" + (p.approved === false && isAdmin ? '<button class="link ok" data-approve="' + id + '">ఆమోదించండి</button> ' : "") +
      (canDel ? '<button class="link" data-del="' + id + '">తొలగించండి</button>' : "") + "</span></div>" +
      '<div class="actions">' +
        '<button class="react" data-react="1" data-id="' + id + '" aria-pressed="' + (c.mine === 1) + '" aria-label="ఇష్టం"' + (ci ? "" : " disabled") + ">" + THUMB + "<span>" + c.up + "</span></button>" +
        '<button class="react down" data-react="-1" data-id="' + id + '" aria-pressed="' + (c.mine === -1) + '" aria-label="ఇష్టం లేదు"' + (ci ? "" : " disabled") + ">" + THUMB + "<span>" + c.dn + "</span></button>" +
        '<button class="cm-toggle" data-cm="' + id + '" aria-expanded="' + isOpen + '">వ్యాఖ్యలు (' + cl.length + ")</button>" +
      "</div>" + panel + "</article>";
  }).join("") : '<p class="empty">వార్తలు ఏవీ కనిపించలేదు.</p>';
}

// ---- UI wiring ----
const chips = $("chips");
["అన్నీ"].concat(CATS).forEach((c) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "chip"; b.textContent = c;
  b.setAttribute("aria-pressed", c === active);
  b.onclick = () => { active = c; Array.from(chips.children).forEach((x) => x.setAttribute("aria-pressed", x.textContent === c)); render(true); };
  chips.appendChild(b);
});
CATS.forEach((c) => { const o = document.createElement("option"); o.textContent = c; $("cat").appendChild(o); });
$("today").textContent = new Date().toLocaleDateString("te-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
$("q").oninput = () => render(true);

const feed = $("feed");
feed.addEventListener("click", (e) => {
  const t = e.target.closest ? e.target.closest("button") : null;
  if (!t) return;
  let id;
  if ((id = t.getAttribute("data-approve"))) { if (isAdmin) updateDoc(doc(db, "posts", id), { approved: true }).catch(fail); return; }
  if ((id = t.getAttribute("data-del"))) { deleteDoc(doc(db, "posts", id)).catch(fail); return; }
  if (t.hasAttribute("data-react")) {
    if (!canInteract()) return;
    const pid = t.getAttribute("data-id"), v = Number(t.getAttribute("data-react")), me = user.uid;
    const m = (reacts[me] = reacts[me] || {});
    if (m[pid] === v) delete m[pid]; else m[pid] = v;
    saveReacts(); render(true); return;
  }
  if ((id = t.getAttribute("data-cm"))) { open[id] = !open[id]; render(true); return; }
  if ((id = t.getAttribute("data-delc"))) {
    const o = t.getAttribute("data-owner");
    comms[o] = (comms[o] || []).filter((c) => c.id !== id);
    saveComments(o); render(true);
  }
});
feed.addEventListener("input", (e) => { const d = e.target.getAttribute && e.target.getAttribute("data-draft"); if (d) drafts[d] = e.target.value; });
feed.addEventListener("submit", (e) => {
  e.preventDefault();
  const pid = e.target.getAttribute("data-form"), text = (drafts[pid] || "").trim();
  if (!pid || !text || !canInteract()) return;
  const me = user.uid, arr = (comms[me] = comms[me] || []);
  arr.push({ id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), postId: pid, text, t: Date.now(), name: (user.displayName || "").slice(0, 40) });
  drafts[pid] = "";
  saveComments(me); render(true);
});
feed.addEventListener("focusout", () => setTimeout(() => { if (pending) render(); }, 300));

const form = $("compose"), toggle = $("toggle");
function showForm(openIt) {
  form.hidden = !openIt; toggle.setAttribute("aria-expanded", openIt);
  if (openIt) { $("title").focus(); form.scrollIntoView({ block: "nearest" }); }
}
toggle.onclick = () => {
  if (!configured) return note("Firebase ఇంకా సెట్ చేయలేదు.");
  if (!user) return login();
  showForm(form.hidden);
};
$("auth").onclick = () => { if (!configured) return setNote(); if (user) signOut(auth); else login(); };
function clearPhoto() { photoData = ""; $("preview").hidden = true; $("preview").removeAttribute("src"); $("photo").value = ""; }

$("adminDashboard").onclick = () => {
  if (!isAdmin) return;
  window.location.href = "admin.html";
};
const closeBreakingPopup = $("closeBreakingPopup");
if (closeBreakingPopup) closeBreakingPopup.onclick = () => { $("breakingPopup").hidden = true; };
const breakingPopup = $("breakingPopup");
if (breakingPopup) breakingPopup.addEventListener("click", (e) => { if (e.target === breakingPopup) breakingPopup.hidden = true; });


  
$("cancel").onclick = () => { form.reset(); clearPhoto(); $("count").textContent = "0 / 600"; showForm(false); };
$("body").oninput = function () { $("count").textContent = this.value.length + " / 600"; };
$("photo").onchange = function () {
  const f = this.files && this.files[0];
  if (!f) { clearPhoto(); return; }
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const k = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    let q = 0.8, d = c.toDataURL("image/jpeg", q);
    while (d.length > 170000 && q > 0.35) { q -= 0.1; d = c.toDataURL("image/jpeg", q); }
    URL.revokeObjectURL(url);
    photoData = d; $("preview").src = d; $("preview").hidden = false;
  };
  img.onerror = () => { URL.revokeObjectURL(url); clearPhoto(); };
  img.src = url;
};
form.onsubmit = (e) => {
  e.preventDefault();
  if (!canInteract()) return;
  const selectedMandal = $("mandal").value;
  if (!MANDALS.includes(selectedMandal)) { note("దయచేసి మండలం ఎంచుకోండి."); return; }
  const post = { mandal: selectedMandal, cat: $("cat").value, title: $("title").value.trim(), body: $("body").value.trim(), author: $("author").value.trim(), t: Date.now(), uid: user.uid, approved: isAdmin };
post.breaking = $("breaking").checked;

  if (photoData) post.img = photoData;
  addDoc(collection(db, "posts"), post).then(() => { if (!isAdmin) note("మీ వార్త అడ్మిన్ ఆమోదం తర్వాత అందరికీ కనిపిస్తుంది."); }).catch(() => note("వార్త సేవ్ కాలేదు. మళ్లీ ప్రయత్నించండి."));
  const keep = $("author").value;
  form.reset(); clearPhoto(); $("author").value = keep; $("count").textContent = "0 / 600";
  showForm(false); active = "అన్నీ";
  Array.from(chips.children).forEach((x) => x.setAttribute("aria-pressed", x.textContent === "అన్నీ"));
  $("q").value = ""; render(true); window.scrollTo({ top: 0 });
};

// ---- start ----
setAuthUi();
render(true);
if (configured) {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
  getRedirectResult(auth).catch(() => {});
  const bad = () => note("వార్తలు లోడ్ కాలేదు. ఇంటర్నెట్ చూడండి.");
  const toPosts = (snap) => snap.docs.map((x) => ({ ...x.data(), id: x.id }));
  function subscribePosts() {
    unsubs.forEach((f) => f()); unsubs = []; postsA = []; postsB = [];
    if (isAdmin) {
      // Admin: anni posts (ammodinchaniva kuda).
      unsubs.push(onSnapshot(collection(db, "posts"), (snap) => {
        if (!firstPostsSnapshot) snap.docChanges().forEach((change) => { const p = { ...change.doc.data(), id: change.doc.id }; if (change.type === "added" && p.breaking && p.approved !== false) showBreakingPopup(p); });
        firstPostsSnapshot = false;
        firstPostsSnapshot = false;
        postsA = toPosts(snap); render();
      }, bad));
    } else {
      unsubs.push(onSnapshot(query(collection(db, "posts"), where("approved", "==", true)), (snap) => {
        if (!firstPostsSnapshot) snap.docChanges().forEach((change) => { const p = { ...change.doc.data(), id: change.doc.id }; if (change.type === "added" && p.breaking) showBreakingPopup(p); });
        postsA = toPosts(snap); render();
      }, bad));
      // Members: tama own ammodinchani posts.
      if (user) unsubs.push(onSnapshot(query(collection(db, "posts"), where("uid", "==", user.uid)), (snap) => { postsB = toPosts(snap); render(); }, () => {}));
    }
  }
  onAuthStateChanged(auth, (u) => {
    user = u;
    isAdmin = !!(u && u.emailVerified && ADMIN_EMAILS.map((x) => x.toLowerCase()).includes((u.email || "").toLowerCase()));
    setAuthUi(); subscribePosts(); render(true);
  });
  onSnapshot(collection(db, "reactions"), (snap) => {
    reacts = {}; snap.docs.forEach((x) => { reacts[x.id] = (x.data() || {}).r || {}; }); render();
  }, () => {});
  onSnapshot(collection(db, "comments"), (snap) => {
    comms = {}; snap.docs.forEach((x) => { comms[x.id] = (x.data() || {}).items || []; }); render();
  }, () => {});
}

// ===== LIVE WEATHER FOR OORU VARTALU =====

const WEATHER_API = "https://api.open-meteo.com/v1/forecast";

function weatherName(code) {
  if (code === 0) return "ఆకాశం నిర్మలంగా ఉంది ☀️";
  if ([1, 2, 3].includes(code)) return "మేఘావృతం ☁️";
  if ([45, 48].includes(code)) return "పొగమంచు 🌫️";
  if ([51, 53, 55, 61, 63, 65].includes(code)) return "వర్షం 🌧️";
  if ([66, 67, 80, 81, 82].includes(code)) return "భారీ వర్షం 🌧️";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "మంచు కురుస్తోంది ❄️";
  if ([95, 96, 99].includes(code)) return "ఉరుములు, మెరుపులతో వర్షం ⛈️";
  return "వాతావరణ సమాచారం";
}

async function loadLiveWeather(lat, lon, target, place) {
  const box = document.getElementById(target);
  if (!box) return;

  box.textContent = "వాతావరణ వివరాలు లోడ్ అవుతున్నాయి...";

  try {
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
      hourly: "precipitation_probability,precipitation,temperature_2m",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum",
      forecast_days: "7",
      timezone: "auto"
    });

    const response = await fetch(WEATHER_API + "?" + params);
    if (!response.ok) throw new Error("Weather API error");

    const data = await response.json();
    const c = data.current;
    const h = data.hourly;
    const d = data.daily;

    const now = c.time;
    let start = h.time.findIndex(t => t >= now);
    if (start < 0) start = 0;

    let rainIndex = -1;
    for (let i = start; i < Math.min(start + 24, h.time.length); i++) {
      if (h.precipitation_probability[i] >= 40) {
        rainIndex = i;
        break;
      }
    }

    const rainText = rainIndex >= 0
      ? "🌧️ వర్షం వచ్చే అవకాశం: " +
        h.time[rainIndex].slice(11, 16) +
        " గంటలకు (" +
        h.precipitation_probability[rainIndex] + "%)"
      : "☀️ తదుపరి 24 గంటల్లో వర్ష సూచన తక్కువగా ఉంది";

    let forecast = "";
    for (let i = 0; i < d.time.length; i++) {
      forecast += `
        <div style="padding:10px;border-bottom:1px solid #ddd">
          <b>${d.time[i]}</b> 
          ${weatherName(d.weather_code[i])}<br>
          🌡️ ${d.temperature_2m_min[i]}°C -
          ${d.temperature_2m_max[i]}°C
          <br>🌧️ వర్ష అవకాశం:
          ${d.precipitation_probability_max[i]}%
        </div>`;
    }

    box.innerHTML = `
      <div style="padding:12px">
        <b>${place}</b>
        <h2>${c.temperature_2m}°C</h2>
        <b>${weatherName(c.weather_code)}</b>
        <p>🌡️ అనుభూతి: ${c.apparent_temperature}°C</p>
        <p>💧 తేమ: ${c.relative_humidity_2m}%</p>
        <p>💨 గాలి వేగం: ${c.wind_speed_10m} km/h</p>
        <p>${rainText}</p>
        <h3>📅 7 రోజుల వాతావరణం</h3>
        ${forecast}
        <small>చివరి అప్‌డేట్: ${c.time.replace("T", " ")}</small>
      </div>`;
  } catch (error) {
    box.textContent =
      "వాతావరణ సమాచారం ప్రస్తుతం అందుబాటులో లేదు. మళ్లీ ప్రయత్నించండి.";
  }
}

// Village weather using location search
async function loadVillageWeather() {
  const box = document.getElementById("villageWeather");
  if (!box) return;

  try {
    const geoURL =
      "https://geocoding-api.open-meteo.com/v1/search?name=" +
      encodeURIComponent("Unuguntapalem") +
      "&count=10&language=en&format=json";

    const response = await fetch(geoURL);
    const geo = await response.json();

    const places = geo.results || [];
    const village = places.find(p =>
      p.country_code === "IN" &&
      /andhra pradesh/i.test(p.admin1 || "") &&
      /kota/i.test((p.admin2 || "") + " " + (p.admin3 || ""))
    ) || places.find(p =>
      p.country_code === "IN" &&
      /andhra pradesh/i.test(p.admin1 || "")
    );

    if (!village) {
      box.textContent =
        "మన ఊరి Location గుర్తించబడలేదు. Coordinates అవసరం.";
      return;
    }

    loadLiveWeather(
      village.latitude,
      village.longitude,
      "villageWeather",
      "ఉనుగుంటపాలెం - కోట మండలం"
    );
  } catch (error) {
    box.textContent = "మన ఊరి వాతావరణం లోడ్ కాలేదు.";
  }
}

// User mobile location weather
const weatherButton = document.getElementById("getMyWeather");

if (weatherButton) {
  weatherButton.addEventListener("click", () => {
    const box = document.getElementById("myWeather");

    if (!navigator.geolocation) {
      box.textContent = "మీ మొబైల్ Location అందుబాటులో లేదు.";
      return;
    }

    box.textContent = "మీ Location తెలుసుకుంటున్నాం...";

    navigator.geolocation.getCurrentPosition(
      position => {
        loadLiveWeather(
          position.coords.latitude,
          position.coords.longitude,
          "myWeather",
          "మీ ప్రస్తుత ప్రాంతం"
        );
      },
      () => {
        box.textContent =
          "Location Permission ఇవ్వండి. తర్వాత మళ్లీ ప్రయత్నించండి.";
      },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  });
}

// Load village weather automatically
loadVillageWeather();

// ===== END LIVE WEATHER =====


import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider,
  signInWithPopup, signInWithRedirect, getRedirectResult, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, onSnapshot, doc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, ADMIN_EMAILS } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

let currentUser = null;
let adminOK = false;
let allPosts = [];
let filter = "all";
let stopPosts = null;

const categories = ["పంచాయతీ","వ్యవసాయం","వాతావరణం","విద్య","ఆరోగ్యం","కార్యక్రమాలు","ఇతరాలు"];
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
}[ch]));

function message(text, error=false) {
  $("message").textContent = text;
  $("message").classList.toggle("error", error);
  $("message").classList.remove("hidden");
}

function setSignedInUI() {
  $("user-label").textContent = currentUser ? (currentUser.email || "") : "లాగిన్ కాలేదు";
  $("login").classList.toggle("hidden", !!currentUser);
  $("logout").classList.toggle("hidden", !currentUser);
  $("dashboard").classList.toggle("hidden", !adminOK);
}

async function login() {
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err?.code === "auth/popup-blocked" ||
        err?.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
    } else if (err?.code !== "auth/popup-closed-by-user") {
      message("Login కాలేదు: " + (err.message || "మళ్లీ ప్రయత్నించండి"), true);
    }
  }
}

function subscribe() {
  if (stopPosts) stopPosts();
  stopPosts = onSnapshot(collection(db, "posts"), snapshot => {
    allPosts = snapshot.docs.map(d => ({ id:d.id, ...d.data() }));
    render();
  }, err => message("వార్తలు లోడ్ కాలేదు: " + err.message, true));
}

function render() {
  if (!adminOK) return;
  const total = allPosts.length;
  const pending = allPosts.filter(p => p.approved === false).length;
  $("total").textContent = total;
  $("pending").textContent = pending;
  $("approved").textContent = total - pending;

  const term = $("search").value.trim().toLowerCase();
  const rows = allPosts.filter(p => {
    const statusOK = filter === "all" ||
      (filter === "pending" ? p.approved === false : p.approved === true);
    const searchOK = !term || `${p.title||""} ${p.body||""} ${p.author||""}`.toLowerCase().includes(term);
    return statusOK && searchOK;
  }).sort((a,b) => (b.t||0) - (a.t||0));

  $("posts").innerHTML = rows.length ? rows.map(p => {
    const status = p.approved === false
      ? '<span class="pill pending">ఆమోదం కోసం వేచి ఉంది</span>'
      : '<span class="pill">ఆమోదించబడింది</span>';
    return `<article class="post" data-id="${esc(p.id)}">
      <div class="meta"><span>${esc(p.cat || "వర్గం లేదు")}</span>${status}<span>${esc(p.author || "పేరు లేదు")}</span></div>
      <h3>${esc(p.title || "")}</h3>
      <p>${esc(p.body || "")}</p>
      <div class="actions">
        ${p.approved === false
          ? '<button class="btn green" data-action="approve">ఆమోదించండి</button>'
          : '<button class="btn secondary" data-action="unapprove">Pending చేయండి</button>'}
        <button class="btn secondary" data-action="edit">Edit</button>
        <button class="btn danger" data-action="delete">Delete</button>
      </div>
      <form class="editor hidden">
        <div class="field"><label>శీర్షిక</label><input name="title" maxlength="90" required value="${esc(p.title || "")}"></div>
        <div class="field"><label>వర్గం</label><select name="cat">${categories.map(c => `<option ${c===p.cat?"selected":""}>${esc(c)}</option>`).join("")}</select></div>
        <div class="field"><label>వార్త వివరాలు</label><textarea name="body" maxlength="600" required>${esc(p.body || "")}</textarea></div>
        <div class="field"><label>రచయిత పేరు</label><input name="author" maxlength="40" required value="${esc(p.author || "")}"></div>
        <div class="actions"><button class="btn green" type="submit">మార్పులు సేవ్ చేయండి</button><button class="btn secondary" type="button" data-action="cancel">Cancel</button></div>
      </form>
    </article>`;
  }).join("") : '<div class="empty">ఈ ఫిల్టర్‌లో వార్తలు లేవు.</div>';
}

$("login").addEventListener("click", login);
$("logout").addEventListener("click", () => signOut(auth));
$("search").addEventListener("input", render);
document.querySelectorAll("[data-filter]").forEach(button => {
  button.addEventListener("click", () => {
    filter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach(b => b.classList.toggle("active", b===button));
    render();
  });
});

$("posts").addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const card = button.closest("[data-id]");
  const id = card?.dataset.id;
  const action = button.dataset.action;
  if (!id) return;
  try {
    if (action === "edit") card.querySelector(".editor").classList.remove("hidden");
    if (action === "cancel") card.querySelector(".editor").classList.add("hidden");
    if (action === "approve") await updateDoc(doc(db,"posts",id), {approved:true});
    if (action === "unapprove") await updateDoc(doc(db,"posts",id), {approved:false});
    if (action === "delete") {
      if (confirm("ఈ వార్తను శాశ్వతంగా తొలగించాలా?")) {
        await deleteDoc(doc(db,"posts",id));
        message("వార్త తొలగించబడింది.");
      }
    }
  } catch (err) {
    message("చర్య పూర్తి కాలేదు: " + err.message, true);
  }
});

$("posts").addEventListener("submit", async event => {
  if (!event.target.matches(".editor")) return;
  event.preventDefault();
  const form = event.target;
  const card = form.closest("[data-id]");
  const id = card.dataset.id;
  const data = {
    title: form.elements.title.value.trim(),
    cat: form.elements.cat.value,
    body: form.elements.body.value.trim(),
    author: form.elements.author.value.trim()
  };
  if (!data.title || !data.body || !data.author) {
    message("అన్ని వివరాలు తప్పనిసరిగా నమోదు చేయండి.", true);
    return;
  }
  try {
    await updateDoc(doc(db,"posts",id), data);
    message("వార్త వివరాలు విజయవంతంగా Update అయ్యాయి.");
  } catch (err) {
    message("Update కాలేదు. Firestore Rules మార్చారా? " + err.message, true);
  }
});

getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, user => {
  currentUser = user;
  adminOK = !!(user && user.emailVerified &&
    ADMIN_EMAILS.map(x => x.toLowerCase()).includes((user.email || "").toLowerCase()));
  setSignedInUI();

  if (adminOK) {
    $("status").textContent = "Admin access verified";
    message("Admin Login విజయవంతం. వార్తలను నిర్వహించవచ్చు.");
    subscribe();
  } else {
    if (stopPosts) stopPosts();
    stopPosts = null;
    allPosts = [];
    $("posts").innerHTML = "";
    if (user) {
      $("status").textContent = "Admin కాదు";
      message("ఈ Google Email‌కు Admin Permission లేదు లేదా Email Verify కాలేదు.", true);
    } else {
      $("status").textContent = "Admin login అవసరం";
      message("Admin email తో Google Login చేయండి.");
    }
  }
});

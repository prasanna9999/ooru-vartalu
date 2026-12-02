
import { firebaseConfig, ADMIN_EMAILS }
from "./firebase-config.js";

import {
 initializeApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
 getAuth, GoogleAuthProvider,
 signInWithPopup, signInWithRedirect,
 getRedirectResult, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
 getFirestore, collection, getDocs,
 doc, updateDoc, deleteDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);
const allowedEmails = ADMIN_EMAILS.map(x => x.toLowerCase());

let allPosts = [];
let allComments = [];

function isAdmin(user) {
 return !!(
  user &&
  user.emailVerified &&
  allowedEmails.includes((user.email || "").toLowerCase())
 );
}

$("loginBtn").onclick = async () => {
 try {
  const provider = new GoogleAuthProvider();
  await signInWithPopup(auth, provider);
 } catch(e) {
  if(e.code === "auth/popup-blocked" ||
     e.code === "auth/operation-not-supported-in-this-environment") {
    await signInWithRedirect(auth, new GoogleAuthProvider());
  } else {
    $("message").textContent = "Login Failed: " + e.message;
  }
 }
};

$("logout").onclick = () => signOut(auth);

getRedirectResult(auth).catch(console.error);

onAuthStateChanged(auth, async user => {
 if (!user) {
  showLogin();
  return;
 }

 if (!isAdmin(user)) {
  $("message").textContent = "మీకు Admin Permission లేదు.";
  await signOut(auth);
  showLogin();
  return;
 }

 $("login").style.display = "none";
 $("dashboard").style.display = "block";
 $("logout").style.display = "block";
 $("welcome").textContent = "Welcome Admin: " + user.email;

 await loadDashboard();
});

function showLogin() {
 $("login").style.display = "block";
 $("dashboard").style.display = "none";
 $("logout").style.display = "none";
}

async function loadDashboard() {
 try {
  const [postSnap, commentSnap] = await Promise.all([
   getDocs(collection(db,"posts")),
   getDocs(collection(db,"comments"))
  ]);

  allPosts = postSnap.docs.map(d => ({
   id:d.id, ...d.data()
  }));

  allComments = [];

  commentSnap.docs.forEach(d => {
   const items = d.data().items || [];
   items.forEach(c => {
    allComments.push({
     owner:d.id,
     ...c
    });
   });
  });

  const pendingPosts = allPosts.filter(p => p.approved === false);
  const approvedPosts = allPosts.filter(p => p.approved === true);

  $("total").textContent = allPosts.length;
  $("pending").textContent = pendingPosts.length;
  $("approved").textContent = approvedPosts.length;
  $("commentsCount").textContent = allComments.length;

  renderPosts(pendingPosts, "pendingList", true);
  renderPosts(allPosts, "allList", false);
  renderComments();

 } catch(e) {
  console.error(e);
  alert("Dashboard Error: " + e.message);
 }
}

function renderPosts(posts, target, showApprove) {
 const box = $(target);
 box.replaceChildren();

 if(!posts.length) {
  box.textContent = "వార్తలు ఏవీ లేవు.";
  return;
 }

 posts.sort((a,b)=>(b.t||0)-(a.t||0));

 posts.forEach(p => {
  const div = document.createElement("div");
  div.className = "post";

  const title = document.createElement("h3");
  title.textContent = p.title || "శీర్షిక లేదు";

  const body = document.createElement("p");
  body.textContent = p.body || "";

  const details = document.createElement("div");
  details.className = "muted";
  details.textContent =
   "వర్గం: " + (p.cat || "-") +
   " | రచయిత: " + (p.author || "-") +
   " | Status: " + (p.approved ? "Approved" : "Pending");

  div.append(title, body, details);

  const actions = document.createElement("div");
  actions.className = "actions";

  if(showApprove) {
   const approve = document.createElement("button");
   approve.className = "green";
   approve.textContent = "Approve";
   approve.onclick = () => approvePost(p.id);
   actions.append(approve);
  }

  const remove = document.createElement("button");
  remove.className = "red";
  remove.textContent = "Delete";
  remove.onclick = () => removePost(p.id);

  actions.append(remove);
  div.append(actions);
  box.append(div);
 });
}

async function approvePost(id) {
 if(!confirm("ఈ వార్తను Approve చేయాలా?")) return;

 try {
  await updateDoc(doc(db,"posts",id),{
   approved:true
  });
  await loadDashboard();
 } catch(e) {
  alert("Approve Failed: " + e.message);
 }
}

async function removePost(id) {
 if(!confirm("ఈ వార్తను శాశ్వతంగా Delete చేయాలా?")) return;

 try {
  await deleteDoc(doc(db,"posts",id));
  await loadDashboard();
 } catch(e) {
  alert("Delete Failed: " + e.message);
 }
}

function renderComments() {
 const box = $("commentList");
 box.replaceChildren();

 if(!allComments.length) {
  box.textContent = "Comments ఏవీ లేవు.";
  return;
 }

 allComments.forEach(c => {
  const div = document.createElement("div");
  div.className = "post";

  const content = document.createElement("p");
  content.textContent = c.text || "";

  const info = document.createElement("small");
  info.textContent = "User: " + c.owner;

  const btn = document.createElement("button");
  btn.className = "red";
  btn.textContent = "Delete Comment";

  btn.onclick = async () => {
   if(!confirm("ఈ Comment తొలగించాలా?")) return;

   try {
    const remaining = allComments
     .filter(x => !(x.owner === c.owner && x.id === c.id));

    const items = remaining
     .filter(x => x.owner === c.owner)
     .map(({owner,...item}) => item);

    await updateDoc(doc(db,"comments",c.owner),{
     items
    });

    await loadDashboard();
   } catch(e) {
    alert("Comment Delete Failed: " + e.message);
   }
  };

  div.append(content,info,btn);
  box.append(div);
 });
}

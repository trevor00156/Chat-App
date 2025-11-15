// src/App.jsx
import React, { useEffect, useRef, useState, useCallback } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updateProfile,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc as firestoreDoc,
  getDoc,
  setDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  where,
  getDocs,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";

/* ---------- FIREBASE CONFIG (keep yours) ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyBEy_vHotZUruYxPP-2VCqjPA6Y6LQ-j3w",
  authDomain: "realtime-chatapp-58f28.firebaseapp.com",
  projectId: "realtime-chatapp-58f28",
  storageBucket: "realtime-chatapp-58f28.firebasestorage.app",
  messagingSenderId: "678103032768",
  appId: "1:678103032768:web:d39800c4f423aa4c665e25",
  measurementId: "G-5T6YDCPQZS",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);
const provider = new GoogleAuthProvider();

/* ----------------- Helpers ----------------- */
function escapeHtml(str = "") {
  return str.replace(
    /[&<>\"']/g,
    (m) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[
        m
      ])
  );
}
const getAvatarUrl = (m, size = 64) =>
  m?.photoURL ||
  `https://ui-avatars.com/api/?name=${encodeURIComponent(
    m?.displayName || m?.email || "User"
  )}&background=6366F1&color=fff&size=${size}`;

function formatTime(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/* ----------------- Icons ----------------- */
const GlobeIcon = ({ className = "" }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="20"
    height="20"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="10"></circle>
    <path d="M2 12h20"></path>
    <path d="M12 2a15 15 0 0 1 0 20"></path>
  </svg>
);

const ChatIcon = ({ className = "" }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="20"
    height="20"
    aria-hidden="true"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
  </svg>
);

const ProfileIcon = ({ className = "" }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="20"
    height="20"
    aria-hidden="true"
  >
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
    <circle cx="12" cy="7" r="4"></circle>
  </svg>
);

const SignOutIcon = ({ className = "" }) => (
  <svg
    className={className}
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="20"
    height="20"
    aria-hidden="true"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
    <path d="M16 17l5-5-5-5"></path>
    <path d="M21 12H9"></path>
  </svg>
);

const SunIcon = ({ className = "" }) => (
  <svg
    className={className}
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="4"></circle>
    <path d="M12 2v2"></path>
    <path d="M12 20v2"></path>
    <path d="M4.9 4.9l1.4 1.4"></path>
    <path d="M17.7 17.7l1.4 1.4"></path>
    <path d="M2 12h2"></path>
    <path d="M20 12h2"></path>
    <path d="M4.9 19.1l1.4-1.4"></path>
    <path d="M17.7 6.3l1.4-1.4"></path>
  </svg>
);

const MoonIcon = ({ className = "" }) => (
  <svg
    className={className}
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"></path>
  </svg>
);

/* ----------------- Direct Messages (embedded) ----------------- */
function DirectMessagesInner({
  currentUser,
  view,
  setView,
  openProfile,
  profileOpen,
  signOut,
  getAvatarUrl,
  openConversationWith,
}) {
  const [convs, setConvs] = useState([]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [mobileShowConvs, setMobileShowConvs] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    if (!currentUser) return;
    const q = query(
      collection(db, "conversations"),
      where("participants", "array-contains", currentUser.uid),
      orderBy("updatedAt", "desc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setConvs(arr);
    });
    return unsub;
  }, [currentUser]);

  useEffect(() => {
    if (!activeConv) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, `conversations/${activeConv.id}/messages`),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setMessages(arr);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 40);
    });
    return unsub;
  }, [activeConv]);

  const findOrCreateConversation = useCallback(
    async (otherUid) => {
      if (!currentUser) return null;
      const q = query(
        collection(db, "conversations"),
        where("participants", "array-contains", currentUser.uid)
      );
      const snap = await getDocs(q);
      let conv = null;
      snap.forEach((d) => {
        const data = d.data();
        if (
          Array.isArray(data.participants) &&
          data.participants.includes(otherUid) &&
          data.participants.length === 2
        ) {
          conv = { id: d.id, ...data };
        }
      });
      if (conv) return conv;
      const docRef = await addDoc(collection(db, "conversations"), {
        participants: [currentUser.uid, otherUid],
        participantsMap: { [currentUser.uid]: true, [otherUid]: true },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
      });
      return { id: docRef.id, participants: [currentUser.uid, otherUid] };
    },
    [currentUser]
  );

  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!text?.trim() || !currentUser || !activeConv) return;
    const safe = escapeHtml(text.trim());
    const messagesRef = collection(db, `conversations/${activeConv.id}/messages`);
    await addDoc(messagesRef, {
      uid: currentUser.uid,
      text: safe,
      createdAt: serverTimestamp(),
    });
    const convRef = firestoreDoc(db, "conversations", activeConv.id);
    await updateDoc(convRef, {
      lastMessage: {
        text: safe,
        senderUid: currentUser.uid,
        createdAt: serverTimestamp(),
      },
      updatedAt: serverTimestamp(),
    });
    setText("");
  };

  const searchUsers = async (qStr) => {
    setSearch(qStr);
    if (!qStr.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const usersRef = collection(db, "users");
      const snap = await getDocs(usersRef);
      const results = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(
          (u) =>
            (u.displayName || u.email || "")
              .toLowerCase()
              .includes(qStr.toLowerCase()) && u.id !== currentUser.uid
        )
        .slice(0, 10);
      setSearchResults(results);
    } catch (err) {
      console.warn(err);
      setSearchResults([]);
    }
  };

  const openConversationLocally = async (other) => {
    const conv = await findOrCreateConversation(other.id || other.uid);
    setActiveConv(conv);
    setMobileShowConvs(false);
    openConversationWith && openConversationWith(other);
  };

  // Listen for external "open-conversation" events (fired by parent)
  useEffect(() => {
    const handler = (e) => {
      const conv = e?.detail?.conv;
      if (conv) setActiveConv(conv);
    };
    window.addEventListener("open-conversation", handler);
    return () => window.removeEventListener("open-conversation", handler);
  }, []);

  return (
    <div className="flex-1 flex min-h-0">
      {/* Sidebar (desktop) */}
      <aside
        className={`sidebar md:flex w-80 flex-col border-r`}
        style={{ background: "var(--card-bg)", color: "var(--text-color)" }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between border-b"
          style={{ borderColor: "rgba(0,0,0,0.06)" }}
        >
          <div>
            <div className="text-lg font-bold">Messages</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>
              Private conversations
            </div>
          </div>
        </div>

        <div className="p-3">
          <input
            value={search}
            onChange={(e) => searchUsers(e.target.value)}
            placeholder="Search people..."
            className="w-full p-2 border rounded bg-transparent"
            style={{ color: "var(--text-color)" }}
          />
          {searchResults.length > 0 && (
            <div className="mt-2 max-h-40 overflow-auto">
              {searchResults.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-3 p-2 hover:bg-gray-100 rounded cursor-pointer"
                  onClick={() => openConversationLocally(r)}
                >
                  <img src={getAvatarUrl(r, 48)} alt="avatar" className="w-8 h-8 rounded-full" />
                  <div>
                    <div className="text-sm font-medium">{r.displayName || r.email}</div>
                    <div className="text-xs" style={{ color: "var(--muted)" }}>{r.email}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-auto">{/* conversations list rendered here earlier */}</div>
      </aside>
    </div>
  );
}

/* ----------------- Members panel (count + dropdown) ----------------- */
function MembersPanel({ open, members = [], onClose, onOpenConversation }) {
  return (
    <div
      style={{
        position: "absolute",
        right: 90,
        top: 54,
        zIndex: 60,
        minWidth: 240,
        maxHeight: 320,
        overflow: "auto",
        background: "var(--card-bg)",
        color: "var(--text-color)",
        border: "1px solid rgba(0,0,0,0.08)",
        borderRadius: 10,
        boxShadow: "0 8px 24px rgba(2,6,23,0.2)",
        padding: 8,
        display: open ? "block" : "none",
      }}
      role="dialog"
      aria-label="Members"
    >
      <div style={{ padding: 8, fontWeight: 700 }}>Members ({members.length})</div>
      <div style={{ borderTop: "1px solid rgba(0,0,0,0.06)", marginTop: 8 }} />
      {members.length === 0 ? (
        <div style={{ padding: 12, color: "var(--muted)" }}>No members yet</div>
      ) : (
        members.map((u) => (
          <div
            key={u.id}
            onClick={() => onOpenConversation && onOpenConversation(u)}
            style={{ display: "flex", gap: 8, alignItems: "center", padding: 10, cursor: "pointer", borderRadius: 8 }}
          >
            <img src={getAvatarUrl(u, 48)} alt="avatar" style={{ width: 36, height: 36, borderRadius: 999 }} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{u.displayName || u.email}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>{u.email}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ----------------- Theme button ----------------- */
function ThemeButton({ isDark, onToggle }) {
  return (
    <button
      onClick={onToggle}
      title={isDark ? "Switch to light" : "Switch to dark"}
      className="p-2 rounded-md"
      style={{
        background: "var(--card-bg)",
        border: "1px solid rgba(0,0,0,0.06)",
        color: "var(--text-color)",
      }}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
      <span className="sr-only">Toggle theme</span>
    </button>
  );
}

/* ----------------- App (full) ----------------- */
export default function App() {
  const [view, setView] = useState("public");
  const [user, setUser] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileFile, setProfileFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("yappers-dark") === "true";
    } catch {
      return false;
    }
  });

  // members state (subscribes to users collection)
  const [members, setMembers] = useState([]);
  const [membersPanelOpen, setMembersPanelOpen] = useState(false);

  const messagesEndRef = useRef(null);

  // Apply CSS variables for theme whenever `dark` changes
  useEffect(() => {
    try {
      localStorage.setItem("yappers-dark", dark ? "true" : "false");
    } catch {}
    const root = document.documentElement;
    if (dark) {
      root.style.setProperty("--body-bg", "#071226");
      root.style.setProperty("--header-bg", "#0b1220");
      root.style.setProperty("--card-bg", "#0b1220");
      root.style.setProperty("--chat-bg", "#071226");
      root.style.setProperty("--input-bg", "#0b1220");
      root.style.setProperty("--text-color", "#e6eef8");
      root.style.setProperty("--muted", "#94a3b8");
      document.documentElement.classList.add("dark");
    } else {
      // explicit light mode values
      root.style.setProperty("--body-bg", "#f8fafc");
      root.style.setProperty("--header-bg", "#ffffff");
      root.style.setProperty("--card-bg", "#ffffff");
      root.style.setProperty("--chat-bg", "#f9fafb");
      root.style.setProperty("--input-bg", "#ffffff");
      root.style.setProperty("--text-color", "#0f172a");
      root.style.setProperty("--muted", "#6b7280");
      document.documentElement.classList.remove("dark");
    }
  }, [dark]);

  // Load Google font
  useEffect(() => {
    const id = "gfont-poppins";
    if (!document.getElementById(id)) {
      const link = document.createElement("link");
      link.id = id;
      link.rel = "stylesheet";
      link.href =
        "https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700;800&display=swap";
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    document.title = "Yappers!! — Realtime Chat";
  }, []);

  // Subscribe to users collection to populate members list and count
  useEffect(() => {
    const q = query(collection(db, "users"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setMembers(docs);
    });
    return unsub;
  }, []);

  // Auth listener (unchanged, minus presence heartbeat)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        setUser(null);
        return;
      }

      const userRef = firestoreDoc(db, "users", u.uid);
      try {
        const snapshot = await getDoc(userRef);
        if (snapshot.exists()) {
          const data = snapshot.data();
          setUser({
            uid: u.uid,
            email: u.email,
            displayName: data.displayName || u.displayName || u.email,
            photoURL: data.photoURL || u.photoURL || null,
          });
        } else {
          const initial = {
            displayName: u.displayName || u.email || "Anonymous",
            photoURL: u.photoURL || null,
            createdAt: serverTimestamp(),
            lastActive: serverTimestamp(),
          };
          await setDoc(userRef, initial);
          setUser({
            uid: u.uid,
            email: u.email,
            displayName: initial.displayName,
            photoURL: initial.photoURL,
          });
        }
      } catch (err) {
        console.error("Error loading user profile:", err);
        setUser({
          uid: u.uid,
          email: u.email,
          displayName: u.displayName || u.email,
          photoURL: u.photoURL || null,
        });
      }
    });
    return unsub;
  }, []);

  // Realtime public messages (only when view is public)
  useEffect(() => {
    if (view !== "public") return;
    const q = query(collection(db, "messages"), orderBy("createdAt", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setMessages(docs);
      setLoading(false);
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    });
    return unsub;
  }, [view]);

  // Sign in / out
  const signIn = async () => {
    try {
      await signInWithPopup(auth, provider);
    } catch (err) {
      console.error("Sign-in error", err);
      alert("Sign in failed: " + err.message);
    }
  };
  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
      setView("public");
    } catch (err) {
      console.error("Sign-out error", err);
    }
  };

  // Send public message
  const sendMessage = async (e) => {
    e?.preventDefault();
    if (!input.trim()) return;
    if (!user) return alert("Please sign in to send messages");
    try {
      await addDoc(collection(db, "messages"), {
        text: escapeHtml(input.trim()),
        uid: user.uid,
        displayName: user.displayName || user.email || "Anonymous",
        photoURL: user.photoURL || null,
        createdAt: serverTimestamp(),
      });
      setInput("");
    } catch (err) {
      console.error("Send message error", err);
      alert("Could not send message: " + err.message);
    }
  };

  // Delete public message
  const deleteMessage = async (id) => {
    try {
      await deleteDoc(firestoreDoc(db, "messages", id));
    } catch (err) {
      console.error("Error deleting message:", err);
    }
  };

  // Profile modal handlers
  const openProfile = () => {
    setProfileName(user?.displayName || "");
    setProfileFile(null);
    setProfileOpen(true);
  };

  const saveProfile = async () => {
    if (!user) return;
    setUploading(true);
    const userRef = firestoreDoc(db, "users", user.uid);
    try {
      if (profileFile && profileFile.size > 5 * 1024 * 1024) {
        alert("Please choose an image smaller than 5 MB.");
        setUploading(false);
        return;
      }

      let photoURL = user.photoURL || null;

      if (profileFile) {
        const filename = `${Date.now()}-${profileFile.name}`;
        const sRef = storageRef(storage, `profiles/${user.uid}/${filename}`);
        await uploadBytes(sRef, profileFile);
        photoURL = await getDownloadURL(sRef);
      }

      const newDisplayName = profileName?.trim() || user.displayName || user.email;

      await setDoc(userRef, { displayName: newDisplayName, photoURL, lastUpdated: serverTimestamp() }, { merge: true });

      try {
        if (auth.currentUser) {
          await updateProfile(auth.currentUser, { displayName: newDisplayName, photoURL: photoURL || null });
        }
      } catch (err) {
        console.warn("Could not update Firebase Auth profile:", err);
      }

      // Optional: update historic messages (limited)
      try {
        const msgsQ = query(collection(db, "messages"), where("uid", "==", user.uid));
        const snap = await getDocs(msgsQ);
        if (!snap.empty) {
          const batch = writeBatch(db);
          let count = 0;
          snap.forEach((d) => {
            if (count < 400) {
              batch.update(firestoreDoc(db, "messages", d.id), { displayName: newDisplayName, photoURL });
            }
            count++;
          });
          await batch.commit();
        }
      } catch (err) {
        console.warn("Could not update historic messages:", err);
      }

      setUser((prev) => ({ ...prev, displayName: newDisplayName, photoURL }));
      setProfileOpen(false);
      setProfileFile(null);
    } catch (err) {
      console.error("Error saving profile:", err);
      alert("Could not save profile: " + err.message);
    } finally {
      setUploading(false);
    }
  };

  // open or create conv when clicking a member
  const openConversationWith = async (other) => {
    if (!user) return;
    const q = query(collection(db, "conversations"), where("participants", "array-contains", user.uid));
    const snap = await getDocs(q);
    let conv = null;
    snap.forEach((d) => {
      const data = d.data();
      if (Array.isArray(data.participants) && data.participants.includes(other.id) && data.participants.length === 2) {
        conv = { id: d.id, ...data };
      }
    });
    if (!conv) {
      const docRef = await addDoc(collection(db, "conversations"), {
        participants: [user.uid, other.id],
        participantsMap: { [user.uid]: true, [other.id]: true },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: null,
      });
      conv = { id: docRef.id, participants: [user.uid, other.id] };
    }
    setView("dm");
    setMembersPanelOpen(false);
    window.dispatchEvent(new CustomEvent("open-conversation", { detail: { conv } }));
  };

  // If not signed in: show login card
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6" style={{ fontFamily: "'Poppins', sans-serif", background: "var(--body-bg)" }}>
        <div className="w-full max-w-md rounded-3xl shadow-2xl p-10 text-center" style={{ background: "var(--card-bg)", color: "var(--text-color)" }}>
          <div className="flex flex-col items-center">
            {/* <div className="w-14 h-14 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-2xl font-extrabold shadow-md mb-4"> </div> */}
            <h1 className="text-3xl font-extrabold text-indigo-600 mb-2">Yapp</h1>
            <p className="text-xs" style={{ color: "var(--muted)" }}></p>
            <button onClick={signIn} className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-lg font-semibold transition-transform transform hover:scale-105">
              Sign in with Google
            </button>
            <p className="text-xs" style={{ color: "var(--muted)", marginTop: 16 }}>Your messages sync in realtime once you sign in ✨</p>
            <div style={{ marginTop: 12 }}>
              <ThemeButton isDark={dark} onToggle={() => setDark((s) => !s)} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Main UI (logged-in)
  return (
    <div className="app-root min-h-screen h-screen flex flex-col" style={{ fontFamily: "'Poppins', sans-serif", background: "var(--body-bg)", color: "var(--text-color)" }}>
      <div className="app-card flex-1 flex flex-col">
        {/* Top nav */}
        <header className="flex items-center justify-between px-5 py-3 border-b" style={{ background: "var(--header-bg)", color: "var(--text-color)", borderColor: "rgba(0,0,0,0.06)" }}>
          <div className="flex items-center gap-4">
            {/* <div className="w-11 h-11 rounded-md bg-indigo-500 text-white flex items-center justify-center font-bold">RC</div> */}
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold" style={{ color: "var(--text-color)" }}>Yapp</h1>
              <div className="text-xs" style={{ color: "var(--muted)" }}></div>
            </div>
          </div>

          <div className="flex items-center gap-3" style={{ position: "relative" }}>
            <div className="flex items-center gap-1 rounded-md p-1" style={{ background: "transparent" }}>
              <button onClick={() => setView("public")} aria-pressed={view === "public"} title="Public chat" className={`p-2 rounded-md transition-colors focus:outline-none`} style={{ background: view === "public" ? "rgba(99,102,241,1)" : "transparent", color: view === "public" ? "#fff" : "var(--text-color)" }}>
                <GlobeIcon />
              </button>

              <button onClick={() => setView("dm")} aria-pressed={view === "dm"} title="Direct messages" className={`p-2 rounded-md transition-colors focus:outline-none`} style={{ background: view === "dm" ? "rgba(99,102,241,1)" : "transparent", color: view === "dm" ? "#fff" : "var(--text-color)" }}>
                <ChatIcon />
              </button>
            </div>

            {/* Members button showing count */}
            <button
              onClick={() => setMembersPanelOpen((s) => !s)}
              title="Members"
              className="p-2 rounded-md"
              style={{
                background: "var(--card-bg)",
                border: "1px solid rgba(0,0,0,0.06)",
                color: "var(--text-color)",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              <div style={{ fontWeight: 600 }}>{members.length}</div>
            </button>

            {/* Members panel dropdown */}
            <MembersPanel
              open={membersPanelOpen}
              members={members.filter((u) => u.id !== (user && user.uid))}
              onOpenConversation={(u) => openConversationWith(u)}
              onClose={() => setMembersPanelOpen(false)}
            />

            {/* Dark mode toggle */}
            <div style={{ marginLeft: 6 }}>
              <ThemeButton isDark={dark} onToggle={() => setDark((s) => !s)} />
            </div>

            <button onClick={openProfile} className="p-2 rounded-md" style={{ background: "var(--card-bg)", border: "1px solid rgba(0,0,0,0.06)", color: "var(--text-color)" }} title="Edit profile" aria-haspopup="dialog" aria-expanded={profileOpen ? "true" : "false"}>
              <ProfileIcon />
            </button>

            <button onClick={signOut} className="ml-2 p-2 rounded-md" style={{ background: "#ef4444", color: "#fff" }} title="Sign out" aria-label="Sign out">
              <SignOutIcon />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          {view === "public" ? (
            <div className="flex flex-col h-full">
              <main className="flex-1 overflow-y-auto p-4" style={{ background: "var(--chat-bg)" }}>
                {loading ? (
                  <div className="text-center" style={{ color: "var(--muted)", marginTop: 24 }}>Loading messages...</div>
                ) : (
                  <div className="space-y-4">
                    {messages.map((m) => {
                      const mine = user?.uid === m.uid;
                      return (
                        <div key={m.id} className={`flex items-start gap-3 ${mine ? "justify-end" : "justify-start"} group`}>
                          {!mine && <img src={getAvatarUrl(m, 64)} alt="avatar" className="w-9 h-9 rounded-full object-cover" />}
                          <div className={`max-w-[72%] p-3 rounded-xl shadow`} style={{ background: mine ? "rgba(99,102,241,1)" : "var(--card-bg)", color: mine ? "#fff" : "var(--text-color)" }}>
                            <div className="text-xs font-semibold mb-1" style={{ color: mine ? "rgba(255,255,255,0.9)" : "var(--text-color)" }}>{m.displayName}</div>
                            <div className="text-sm whitespace-pre-wrap break-words">{m.text}</div>
                          </div>
                          {mine && (
                            <>
                              <button onClick={() => deleteMessage(m.id)} className="ml-2 opacity-0 group-hover:opacity-100 transition-all" title="Delete message" aria-label="Delete message">
                                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="3 6 5 6 21 6"></polyline>
                                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                                  <path d="M10 11v6"></path>
                                  <path d="M14 11v6"></path>
                                  <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"></path>
                                </svg>
                              </button>
                              <img src={getAvatarUrl(m, 64)} alt="avatar" className="w-9 h-9 rounded-full object-cover" />
                            </>
                          )}
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </main>

              <form onSubmit={sendMessage} className="border-t p-4" style={{ background: "var(--card-bg)", borderTopColor: "rgba(0,0,0,0.06)" }}>
                <div className="flex gap-2 items-center">
                  <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Type a message... " className="flex-1 p-3 rounded-full border placeholder-gray-400 focus:outline-none" style={{ background: "var(--input-bg)", color: "var(--text-color)", caretColor: "var(--text-color)", border: "2px solid rgba(99,102,241,0.12)" }} />
                  <button type="submit" disabled={!input.trim()} className="px-4 py-2 rounded-full" style={{ background: "rgba(99,102,241,1)", color: "#fff", opacity: !input.trim() ? 0.6 : 1 }}>
                    Send
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="flex-1 flex">
              <DirectMessagesInner
                currentUser={user}
                view={view}
                setView={setView}
                openProfile={openProfile}
                profileOpen={profileOpen}
                signOut={signOut}
                getAvatarUrl={getAvatarUrl}
                openConversationWith={openConversationWith}
              />
            </div>
          )}
        </div>

        {/* Profile Modal */}
        {profileOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Edit profile dialog">
            <div className="absolute inset-0" onClick={() => setProfileOpen(false)} style={{ background: "rgba(0,0,0,0.6)" }} />

            <div className="relative w-full max-w-md rounded-2xl shadow-2xl z-60 overflow-hidden" style={{ background: "var(--card-bg)", color: "var(--text-color)", maxHeight: "85vh" }}>
              <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: "rgba(0,0,0,0.06)" }}>
                <h3 className="text-lg font-semibold">Edit profile</h3>
                <button onClick={() => setProfileOpen(false)} aria-label="Close profile" style={{ color: "var(--muted)" }}>✕</button>
              </div>

              <div className="p-6 overflow-auto" style={{ maxHeight: "calc(85vh - 120px)" }}>
                <label className="block text-sm mb-2" style={{ color: "var(--muted)" }}>Display name</label>
                <input value={profileName} onChange={(e) => setProfileName(e.target.value)} className="w-full p-3 border rounded mb-4 focus:outline-none" placeholder="Your display name" style={{ background: "var(--input-bg)", color: "var(--text-color)" }} />

                <label className="block text-sm mb-2" style={{ color: "var(--muted)" }}>Profile photo (optional)</label>
                <div className="flex items-center gap-3 mb-4">
                  <input id="profile-file" type="file" accept="image/*" onChange={(e) => setProfileFile(e.target.files?.[0] || null)} className="text-sm" />
                  {profileFile && <div className="text-xs" style={{ color: "var(--muted)" }}>Selected: {profileFile.name}</div>}
                </div>

                <div className="flex justify-end gap-3">
                  <button onClick={() => setProfileOpen(false)} className="px-4 py-2 rounded" style={{ background: "transparent", border: "1px solid rgba(0,0,0,0.06)", color: "var(--text-color)" }}>Cancel</button>
                  <button onClick={saveProfile} disabled={uploading} className="px-4 py-2 rounded" style={{ background: "rgba(99,102,241,1)", color: "#fff" }}>
                    {uploading ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import {
  MessageCircle, Search, Plus, Send, Phone, Video, Moon, Sun, LogOut, Users, X,
  CheckCheck, Menu, Settings, CircleUserRound, Archive, Star,
  Heart, Smile, Paperclip, Camera, Trash2, Edit3,
  Bell, Palette, PhoneCall, CircleDot, Reply
} from "lucide-react";
import { useAuth } from "./context/AuthContext";
import AuthPage from "./components/AuthPage";
import CallPanel from "./components/CallPanel";
import api from "./services/api";
import { getSocket } from "./services/socket";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const initials = (name = "User") => name.split(" ").map(x => x[0]).slice(0, 2).join("").toUpperCase();
const palettes = {
  pink: "from-pink-500 to-fuchsia-500", purple: "from-violet-500 to-purple-700",
  blue: "from-sky-500 to-blue-600", mint: "from-emerald-400 to-teal-600"
};
const wallpaperStyles = {
  pink: "linear-gradient(135deg,#fff1f7,#fffafd)", purple: "linear-gradient(135deg,#f3e8ff,#faf5ff)",
  blue: "linear-gradient(135deg,#eff6ff,#f8fafc)", mint: "linear-gradient(135deg,#ecfdf5,#f0fdfa)",
  sunset: "linear-gradient(135deg,#ffedd5,#fff7ed)", night: "linear-gradient(135deg,#21172b,#151b2a)"
};
const getSaved = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

export default function App() {
  const { user, loading, logout, updateUser } = useAuth();
  const [users, setUsers] = useState([]), [groups, setGroups] = useState([]), [statuses, setStatuses] = useState([]);
  const [active, setActive] = useState(null), [messages, setMessages] = useState([]), [text, setText] = useState("");
  const [search, setSearch] = useState(""), [messageSearch, setMessageSearch] = useState(""), [online, setOnline] = useState([]);
  const [dark, setDark] = useState(() => getSaved("pinkchat_dark", false));
  const [accent, setAccent] = useState(() => getSaved("pinkchat_accent", "pink"));
  const [tab, setTab] = useState("chats"), [typing, setTyping] = useState(false);
  const [showGroup, setShowGroup] = useState(false), [groupName, setGroupName] = useState(""), [selectedMembers, setSelectedMembers] = useState([]);
  const [call, setCall] = useState(null), [incoming, setIncoming] = useState(null), [mobileSidebar, setMobileSidebar] = useState(false);
  const [showProfile, setShowProfile] = useState(false), [showSettings, setShowSettings] = useState(false);
  const [profileName, setProfileName] = useState(""), [profileBio, setProfileBio] = useState(""), [profileAvatar, setProfileAvatar] = useState("");
  const [wallpaper, setWallpaper] = useState("pink"), [replyTo, setReplyTo] = useState(null), [editing, setEditing] = useState(null);
  const [showStatus, setShowStatus] = useState(false), [statusText, setStatusText] = useState(""), [statusImage, setStatusImage] = useState(""), [statusBg, setStatusBg] = useState("#ec4899");
  const [showStatusViewer, setShowStatusViewer] = useState(null), [toast, setToast] = useState("");
  const [favorites, setFavorites] = useState(() => getSaved("pinkchat_favorites", []));
  const [archived, setArchived] = useState(() => getSaved("pinkchat_archived", []));
  const [muted, setMuted] = useState(() => getSaved("pinkchat_muted", []));
  const [callHistory, setCallHistory] = useState(() => getSaved("pinkchat_call_history", []));
  const incomingCallRef = useRef(null);
  const earlyIceCandidates = useRef([]);
  const socket = getSocket();
  const activeId = active ? (active.type === "group" ? `group:${active.id}` : active.conversationId) : "";
  const wallpaperKey = active ? `pinkchat_wallpaper_${active.type}_${active.id || active.conversationId}` : "";
  const panel = dark ? "bg-[#211829] border-white/10 text-white" : "bg-white border-pink-100 text-slate-800";
  const mutedText = dark ? "text-slate-400" : "text-slate-500";
  const accentClass = palettes[accent] || palettes.pink;
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(""), 2600); };

  useEffect(() => { localStorage.setItem("pinkchat_dark", JSON.stringify(dark)); }, [dark]);
  useEffect(() => { localStorage.setItem("pinkchat_accent", JSON.stringify(accent)); }, [accent]);
  useEffect(() => { localStorage.setItem("pinkchat_favorites", JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { localStorage.setItem("pinkchat_archived", JSON.stringify(archived)); }, [archived]);
  useEffect(() => { localStorage.setItem("pinkchat_muted", JSON.stringify(muted)); }, [muted]);
  useEffect(() => { localStorage.setItem("pinkchat_call_history", JSON.stringify(callHistory.slice(0, 40))); }, [callHistory]);

  useEffect(() => {
    if (!user) return;
    const load = () => {
      api.get("/api/auth/users").then(r => setUsers(r.data)).catch(() => notify("Could not load contacts. Check your backend."));
      api.get("/api/groups").then(r => setGroups(r.data)).catch(() => { });
      api.get("/api/status").then(r => setStatuses(r.data)).catch(() => { });
    };
    load();
    const s = getSocket();
    if (!s) return;
    const presence = list => setOnline(list);
    const incomingCall = data => { incomingCallRef.current = data; earlyIceCandidates.current = []; setIncoming(data); };
    const earlyCandidate = ({ from, candidate }) => { if (incomingCallRef.current && String(from) === String(incomingCallRef.current.from) && candidate) earlyIceCandidates.current.push(candidate); };
    const incomingEnded = () => {
      const pending = incomingCallRef.current;
      if (!pending) return;
      const person = users.find(u => String(u.id) === String(pending.from)) || { id: pending.from, name: "PinkChat user" };
      addCallHistory(person, pending.callType, "incoming", "missed");
      incomingCallRef.current = null;
      earlyIceCandidates.current = [];
      setIncoming(null);
      notify(`Missed call from ${person.name}`);
    };
    s.on("presence:update", presence); s.on("call:incoming", incomingCall); s.on("call:ice-candidate", earlyCandidate); s.on("call:ended", incomingEnded);
    return () => { s.off("presence:update", presence); s.off("call:incoming", incomingCall); s.off("call:ice-candidate", earlyCandidate); s.off("call:ended", incomingEnded); };
  }, [user]);

  useEffect(() => {
    if (!incoming) return;
    const timeout = window.setTimeout(() => {
      const pending = incomingCallRef.current;
      if (!pending) return;
      const person = users.find(u => String(u.id) === String(pending.from)) || { id: pending.from, name: "PinkChat user" };
      addCallHistory(person, pending.callType, "incoming", "missed");
      socket?.emit("call:reject", { to: pending.from });
      incomingCallRef.current = null;
      earlyIceCandidates.current = [];
      setIncoming(null);
      notify(`Missed call from ${person.name}`);
    }, 35000);
    return () => window.clearTimeout(timeout);
  }, [incoming?.from]);

  useEffect(() => {
    if (!active) return;
    const saved = localStorage.getItem(wallpaperKey);
    setWallpaper(saved || "pink"); setReplyTo(null); setEditing(null); setMessageSearch("");
  }, [active?.id, active?.conversationId]);

  useEffect(() => {
    if (!active || !socket) return;
    setMessages([]);
    socket.emit("chat:join", { conversationId: activeId });
    const onMessage = message => { if (message.conversationId === activeId) setMessages(prev => [...prev.filter(m => m._id !== message._id), message]); };
    const onTyping = data => { if (data.conversationId === activeId && data.userId !== user.id) setTyping(data.isTyping); };
    const onRead = data => { if (data.conversationId === activeId) setMessages(prev => prev.map(m => ({ ...m, readBy: [...(m.readBy || []), data.userId] }))); };
    socket.on("chat:message", onMessage); socket.on("chat:typing", onTyping); socket.on("chat:read", onRead);
    const endpoint = active.type === "group" ? `/api/groups/${active.id}/messages` : `/api/chats/private/${active.id}`;
    api.get(endpoint).then(r => setMessages(r.data.messages || [])).catch(() => notify("Could not load messages."));
    socket.emit("chat:read", { conversationId: activeId });
    return () => { socket.off("chat:message", onMessage); socket.off("chat:typing", onTyping); socket.off("chat:read", onRead); };
  }, [active?.id, active?.conversationId, socket, user?.id]);

  const filteredMessages = useMemo(() => messages.filter(m => !messageSearch.trim() || (m.text || "").toLowerCase().includes(messageSearch.trim().toLowerCase())), [messages, messageSearch]);
  const myStatuses = statuses.filter(s => String(s.user?._id || s.user?.id || s.user) === String(user?.id));
  const otherStatuses = statuses.filter(s => String(s.user?._id || s.user?.id || s.user) !== String(user?.id));

  function openUser(person) {
    const ids = [String(user.id), String(person.id)].sort();
    setActive({ ...person, type: "private", conversationId: `private:${ids.join(":")}` });
    setMobileSidebar(false); setTab("chats");
    setArchived(prev => prev.filter(id => id !== `u:${person.id}`));
  }
  function openGroup(group) {
    setActive({ id: group._id, name: group.name, type: "group", members: group.members });
    setMobileSidebar(false); setTab("chats");
  }
  function showProfileSettings() {
    setProfileName(user.name || ""); setProfileBio(user.bio || ""); setProfileAvatar(user.avatar || ""); setShowProfile(true);
  }
  async function saveProfile(e) {
    e.preventDefault();
    try {
      const { data } = await api.patch("/api/auth/profile", { name: profileName, bio: profileBio, avatar: profileAvatar });
      updateUser(data.user); setUsers(prev => prev.map(p => p.id === data.user.id ? { ...p, ...data.user } : p)); setShowProfile(false); notify("Profile updated successfully!");
    } catch (err) { notify(err.response?.data?.message || "Could not update profile."); }
  }
  async function resetProfile() {
    const defaultName = user.email?.split("@")[0] || "PinkChat User";
    try {
      const { data } = await api.patch("/api/auth/profile", { name: defaultName, bio: "", avatar: "" });
      updateUser(data.user); setProfileName(defaultName); setProfileBio(""); setProfileAvatar(""); setShowProfile(false); notify("Profile reset. Your account and chats are safe.");
    } catch (err) { notify(err.response?.data?.message || "Could not reset profile."); }
  }
  function changeWallpaper(value) { setWallpaper(value); if (wallpaperKey) localStorage.setItem(wallpaperKey, value); }
  function sendMessage(e) {
    e.preventDefault();
    if (!active || !text.trim()) return;
    if (editing) { updateMessage(editing._id, text.trim()); return; }
    socket?.emit("chat:message", { conversationId: activeId, text: text.trim(), replyTo: replyTo?._id }, result => { if (!result?.ok) notify(result?.message || "Message could not be sent."); });
    setText(""); setReplyTo(null); socket?.emit("chat:typing", { conversationId: activeId, isTyping: false });
  }
  function typingChange(value) { setText(value); socket?.emit("chat:typing", { conversationId: activeId, isTyping: Boolean(value) }); }
  async function updateMessage(id, value, remove = false) {
    try {
      const { data } = await api.patch(`/api/chats/message/${id}`, remove ? { delete: true } : { text: value });
      setMessages(prev => prev.map(m => m._id === id ? data : m)); setEditing(null); setText(""); notify(remove ? "Message deleted for everyone." : "Message edited.");
    } catch (err) { notify(err.response?.data?.message || "Message action failed."); }
  }
  async function reactToMessage(id, emoji) {
    try { const { data } = await api.post(`/api/chats/message/${id}/reaction`, { emoji }); setMessages(prev => prev.map(m => m._id === id ? data : m)); }
    catch { notify("Could not add reaction."); }
  }
  async function createGroup(e) {
    e.preventDefault();
    try { const { data } = await api.post("/api/groups", { name: groupName, memberIds: selectedMembers }); setGroups(prev => [data, ...prev]); setShowGroup(false); setGroupName(""); setSelectedMembers([]); openGroup(data); }
    catch (err) { notify(err.response?.data?.message || "Could not create group."); }
  }
  async function uploadImage(e) {
    const file = e.target.files?.[0]; if (!file || !active) return;
    if (!file.type.startsWith("image/")) { notify("Please choose an image file."); return; }
    const form = new FormData(); form.append("image", file);
    try { const { data } = await api.post("/api/chats/upload", form, { headers: { "Content-Type": "multipart/form-data" } }); socket?.emit("chat:message", { conversationId: activeId, image: data.image }); }
    catch (err) { notify(err.response?.data?.message || "Image upload failed."); }
    e.target.value = "";
  }
  async function uploadStatusImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { notify("Please choose an image file."); return; }
    const form = new FormData(); form.append("image", file);
    try { const { data } = await api.post("/api/chats/upload", form, { headers: { "Content-Type": "multipart/form-data" } }); setStatusImage(data.image); notify("Status photo added."); }
    catch (err) { notify(err.response?.data?.message || "Could not upload status photo."); }
    e.target.value = "";
  }
  async function publishStatus(e) {
    e.preventDefault();
    try { const { data } = await api.post("/api/status", { text: statusText, image: statusImage, background: statusBg }); setStatuses(prev => [data, ...prev]); setShowStatus(false); setStatusText(""); setStatusImage(""); notify("Your status is live for 24 hours."); }
    catch (err) { notify(err.response?.data?.message || "Could not publish status."); }
  }
  async function viewStatus(status) {
    setShowStatusViewer(status);
    try { await api.post(`/api/status/${status._id}/view`); } catch { }
  }
  async function deleteStatus(id) {
    try { await api.delete(`/api/status/${id}`); setStatuses(prev => prev.filter(s => s._id !== id)); setShowStatusViewer(null); notify("Status deleted."); }
    catch (err) { notify(err.response?.data?.message || "Could not delete status."); }
  }
  function toggleList(setter, id) { setter(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]); }
  function addCallHistory(person, type, direction, status = "started") {
    const item = { id: `${Date.now()}-${Math.random()}`, peerId: person.id, name: person.name, avatar: person.avatar || "", callType: type, direction, status, createdAt: new Date().toISOString() };
    setCallHistory(prev => [item, ...prev].slice(0, 40));
    return item.id;
  }
  function startCall(type) {
    if (active?.type !== "private") return notify("Voice and video calls are available in private chats.");
    if (call || incoming) return notify("A call is already active.");
    const historyId = addCallHistory(active, type, "outgoing");
    setCall({ peer: active, callType: type, historyId });
  }
  function acceptCall() {
    const person = users.find(u => String(u.id) === String(incoming.from)) || { id: incoming.from, name: "PinkChat user" };
    const historyId = addCallHistory(person, incoming.callType, "incoming", "accepted");
    const initialCandidates = [...earlyIceCandidates.current];
    earlyIceCandidates.current = [];
    incomingCallRef.current = null;
    setCall({ peer: person, callType: incoming.callType, incomingOffer: incoming.offer, initialCandidates, historyId });
    setIncoming(null);
  }
  function rejectCall() {
    const person = users.find(u => String(u.id) === String(incoming.from)) || { id: incoming.from, name: "PinkChat user" };
    addCallHistory(person, incoming.callType, "incoming", "missed");
    socket?.emit("call:reject", { to: incoming.from });
    incomingCallRef.current = null;
    earlyIceCandidates.current = [];
    setIncoming(null);
  }

  if (loading) return <div className="grid min-h-screen place-items-center bg-pink-50 font-bold text-pink-600">Loading PinkChat…</div>;
  if (!user) return <AuthPage />;

  const navItems = [
    { id: "chats", label: "Chats", icon: MessageCircle }, { id: "status", label: "Status", icon: CircleDot },
    { id: "calls", label: "Calls", icon: PhoneCall }, { id: "groups", label: "Communities", icon: Users },
    { id: "settings", label: "Settings", icon: Settings }
  ];
  const chatKey = active?.type === "group" ? `g:${active.id}` : `u:${active?.id}`;
  const allChatRows = [...groups.map(g => ({ ...g, type: "group", key: `g:${g._id}`, title: g.name })), ...users.map(p => ({ ...p, type: "private", key: `u:${p.id}`, title: p.name }))];
  const visibleRows = allChatRows.filter(row => !archived.includes(row.key) && `${row.title} ${row.email || ""}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <main className={`relative h-dvh min-h-dvh overflow-hidden p-0 sm:p-2 md:p-4 ${dark ? "bg-[#120d18] text-white" : "bg-[#fff4f9] text-slate-800"}`}>
      <div className={`mx-auto flex h-full min-h-0 max-w-[1600px] overflow-hidden sm:rounded-2xl md:rounded-[28px] md:border md:shadow-2xl ${panel}`}>
        <aside className={`${mobileSidebar ? "flex" : "hidden"} absolute inset-0 z-30 w-full flex-col border-r md:relative md:inset-auto md:flex md:w-[300px] md:shrink-0 lg:w-[340px] ${panel}`}>
          <div className="flex items-center justify-between border-b border-pink-100/50 p-5">
            <div className="flex items-center gap-3"><div className={`grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br ${accentClass} text-white shadow-lg`}><MessageCircle /></div><div><h1 className="text-xl font-black">PinkChat</h1><p className={`text-[11px] ${mutedText}`}>A happier way to connect</p></div></div>
            <button onClick={() => setMobileSidebar(false)} className="rounded-xl p-2 hover:bg-pink-50 md:hidden"><X /></button>
          </div>
          <div className="grid grid-cols-5 gap-1 px-3 py-3">
            {navItems.map(item => { const Icon = item.icon; return <button key={item.id} onClick={() => { setTab(item.id); setMobileSidebar(false); }} title={item.label} className={`flex flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold ${tab === item.id ? `bg-gradient-to-br ${accentClass} text-white` : `${mutedText} hover:bg-pink-50/70`}`}><Icon size={18} />{item.label}</button>; })}
          </div>
          {tab === "chats" && <>
            <div className="flex gap-2 px-4 pb-3"><div className={`flex flex-1 items-center gap-2 rounded-xl border px-3 ${dark ? "border-white/10 bg-white/5" : "border-pink-100 bg-pink-50/70"}`}><Search size={17} className={mutedText} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search people or groups" className="w-full bg-transparent py-3 text-xs outline-none" /></div><button onClick={() => setShowGroup(true)} title="New group" className={`rounded-xl bg-gradient-to-br ${accentClass} px-3 text-white`}><Plus size={19} /></button></div>
            <div className="flex items-center justify-between px-5 pb-2"><p className={`text-[11px] font-bold uppercase tracking-widest ${mutedText}`}>Recent conversations</p><button onClick={() => setTab("archived")} className={`text-[11px] ${mutedText}`}><Archive size={13} className="inline" /> Archived</button></div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
              {visibleRows.map(row => <div role="button" tabIndex={0} key={row.key} onClick={() => row.type === "group" ? openGroup(row) : openUser(row)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); row.type === "group" ? openGroup(row) : openUser(row); } }} onContextMenu={e => { e.preventDefault(); toggleList(setArchived, row.key); notify(archived.includes(row.key) ? "Chat unarchived." : "Chat archived."); }} className={`mb-1 flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-pink-50/70 ${chatKey === row.key ? "bg-pink-50" : ""}`}>
                <div className={`relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} font-bold text-white`}>{row.avatar ? <img src={row.avatar} className="h-full w-full object-cover" /> : row.type === "group" ? <Users size={19} /> : initials(row.title)}{row.type === "private" && <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 ${panel} ${online.includes(row.id) ? "bg-emerald-400" : "bg-slate-300"}`} />}</div>
                <div className="min-w-0 flex-1"><div className="flex items-center gap-1"><p className="truncate text-sm font-bold">{row.title}</p>{favorites.includes(row.key) && <Star size={12} className="fill-amber-400 text-amber-400" />}</div><p className={`truncate text-xs ${mutedText}`}>{row.type === "group" ? `${row.members?.length || 0} members` : online.includes(row.id) ? "Online" : row.email}</p></div>
                <button onClick={e => { e.stopPropagation(); toggleList(setFavorites, row.key); }} title="Favorite" aria-label={`Toggle favorite for ${row.title}`} className="rounded-lg p-1.5 text-amber-400 hover:bg-amber-50"><Star size={15} className={favorites.includes(row.key) ? "fill-amber-400" : ""} /></button>
              </div>)}
              {!visibleRows.length && <p className={`p-5 text-center text-xs ${mutedText}`}>No conversations found. Search a contact or create a group.</p>}
            </div>
          </>}
          {tab === "archived" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">Archived chats</h3><button onClick={() => setTab("chats")} className="text-xs text-pink-500">Back to chats</button></div>{allChatRows.filter(row => archived.includes(row.key)).map(row => <div key={row.key} className="mb-2 flex items-center gap-3 rounded-2xl p-3"><div className={`grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}>{row.type === "group" ? <Users /> : initials(row.title)}</div><span className="flex-1 text-sm font-bold">{row.title}</span><button onClick={() => { toggleList(setArchived, row.key); notify("Chat restored."); }} className="rounded-lg bg-pink-50 px-3 py-2 text-xs font-bold text-pink-600">Unarchive</button></div>)}{!allChatRows.some(row => archived.includes(row.key)) && <p className={`text-sm ${mutedText}`}>No archived chats.</p>}</div>}
          {tab === "status" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">Status updates</h3><button onClick={() => setShowStatus(true)} className={`rounded-xl bg-gradient-to-r ${accentClass} px-3 py-2 text-xs font-bold text-white`}><Plus size={14} className="mr-1 inline" /> Add status</button></div><button onClick={() => setShowStatus(true)} className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-dashed border-pink-300 p-3 text-left"><div className="grid h-12 w-12 place-items-center rounded-full bg-pink-100 text-pink-600"><Camera /></div><div><p className="text-sm font-bold">My status</p><p className={`text-xs ${mutedText}`}>{myStatuses.length ? `${myStatuses.length} active update(s)` : "Share a photo or thought"}</p></div></button>{[...myStatuses, ...otherStatuses].map(s => <button key={s._id} onClick={() => viewStatus(s)} className="mb-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-pink-50/70"><div className="rounded-full bg-gradient-to-tr from-pink-500 to-purple-500 p-[3px]"><div className={`grid h-11 w-11 place-items-center overflow-hidden rounded-full ${panel}`}>{s.user?.avatar ? <img src={s.user.avatar} className="h-full w-full object-cover" /> : initials(s.user?.name)}</div></div><div><p className="text-sm font-bold">{s.user?.name || "PinkChat user"}</p><p className={`text-xs ${mutedText}`}>{new Date(s.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · 24 hours</p></div></button>)}</div>}
          {tab === "calls" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><h3 className="mb-2 font-black">Calls</h3><p className={`mb-4 text-xs ${mutedText}`}>Start an audio or video call, or review your recent call activity.</p>
            {callHistory.length > 0 && <><p className={`mb-2 text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>Recent calls</p>{callHistory.map(item => <div key={item.id} className="mb-2 flex items-center gap-3 rounded-2xl border border-pink-100/60 p-3"><div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}>{initials(item.name)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.name}</p><p className={`text-xs ${mutedText}`}>{item.status === "missed" ? "Missed" : item.direction === "outgoing" ? "Outgoing" : "Incoming"} · {item.callType === "video" ? "Video" : "Voice"} · {new Date(item.createdAt).toLocaleString()}</p></div><span className={item.status === "missed" ? "text-rose-500" : "text-emerald-500"}>{item.status === "missed" ? <PhoneCall size={17} /> : item.callType === "video" ? <Video size={17} /> : <Phone size={17} />}</span></div>)}</>}
            <p className={`mb-2 mt-5 text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>Start a call</p>{users.map(p => <div key={p.id} className="mb-2 flex items-center gap-3 rounded-2xl p-3"><div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}>{initials(p.name)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{p.name}</p><p className={`text-xs ${mutedText}`}>{online.includes(p.id) ? "Online" : "Offline"}</p></div><button onClick={() => { openUser(p); const historyId = addCallHistory(p, "audio", "outgoing"); setCall({ peer: p, callType: "audio", historyId }); }} aria-label={`Voice call ${p.name}`} className="rounded-xl bg-pink-50 p-2 text-pink-600"><Phone size={17} /></button><button onClick={() => { openUser(p); const historyId = addCallHistory(p, "video", "outgoing"); setCall({ peer: p, callType: "video", historyId }); }} aria-label={`Video call ${p.name}`} className="rounded-xl bg-purple-50 p-2 text-purple-600"><Video size={17} /></button></div>)}</div>}
          {tab === "groups" && <div className="flex-1 overflow-y-auto p-4"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">Communities <br></br>& groups</h3><button onClick={() => setShowGroup(true)} className={`rounded-xl bg-gradient-to-r ${accentClass} p-2 text-white`}><Plus size={18} /></button></div>{groups.map(g => <button key={g._id} onClick={() => openGroup(g)} className="mb-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-pink-50"><div className={`grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}><Users /></div><div><p className="text-sm font-bold">{g.name}</p><p className={`text-xs ${mutedText}`}>{g.members?.length || 0} members</p></div></button>)}</div>}
          {tab === "settings" && <div className="flex-1 overflow-y-auto p-4"><h3 className="mb-4 font-black">Settings</h3><button onClick={showProfileSettings} className="mb-3 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-pink-50"><div className={`grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} text-white`}>{user.avatar ? <img src={user.avatar} className="h-full w-full object-cover" /> : initials(user.name)}</div><div><p className="font-bold">{user.name}</p><p className={`text-xs ${mutedText}`}>Profile, bio and picture</p></div></button><button onClick={() => setDark(!dark)} className="mb-2 flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-pink-50"><Moon size={18} /><span className="flex-1 text-sm">Dark mode</span><span className="text-xs text-pink-500">{dark ? "On" : "Off"}</span></button><div className="rounded-2xl border border-pink-100 p-3"><p className="mb-3 flex items-center gap-2 text-sm font-bold"><Palette size={17} /> App accent</p><div className="flex gap-3">{Object.keys(palettes).map(c => <button key={c} onClick={() => setAccent(c)} title={c} className={`h-8 w-8 rounded-full bg-gradient-to-br ${palettes[c]} ring-2 ${accent === c ? "ring-offset-2 ring-pink-500" : "ring-transparent"}`} />)}</div></div><button onClick={() => { showProfileSettings(); }} className="mt-3 flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-pink-50"><CircleUserRound size={18} /> <span className="text-sm">Edit profile</span></button><button onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left text-rose-500 hover:bg-rose-50"><LogOut size={18} /><span className="text-sm">Log out</span></button></div>}
          <div className="border-t border-pink-100/50 p-3"><div className="flex items-center gap-3"><button onClick={showProfileSettings} className={`grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} font-bold text-white`}>{user.avatar ? <img src={user.avatar} className="h-full w-full object-cover" /> : initials(user.name)}</button><button onClick={showProfileSettings} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-bold">{user.name}</p><p className={`truncate text-[11px] ${mutedText}`}>{user.email}</p></button><button onClick={() => setDark(!dark)} className="rounded-xl p-2 hover:bg-pink-50">{dark ? <Sun size={18} /> : <Moon size={18} />}</button><button onClick={logout} className="rounded-xl p-2 text-pink-500 hover:bg-pink-50"><LogOut size={18} /></button></div></div>
        </aside>

        <section className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
          {active ? <>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-pink-100/50 px-3 py-3 sm:px-4 lg:flex-nowrap md:px-6"><div className="flex min-w-0 items-center gap-3"><button onClick={() => setMobileSidebar(true)} className="md:hidden"><Menu /></button><div className={`grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} font-bold text-white`}>{active.avatar ? <img src={active.avatar} className="h-full w-full object-cover" /> : active.type === "group" ? <Users /> : initials(active.name)}</div><div className="min-w-0"><h2 className="truncate font-black">{active.name}</h2><p className={`text-xs ${mutedText}`}>{active.type === "group" ? `${active.members?.length || 0} members` : online.includes(active.id) ? "Online now" : "Last seen recently"}</p></div></div><div className="flex max-w-full flex-wrap items-center justify-end gap-1"><button onClick={() => setMessageSearch(v => v === "" ? " " : "")} title="Search in chat" className="rounded-xl p-2 text-pink-500 hover:bg-pink-50"><Search size={18} /></button><select aria-label="Chat wallpaper" value={wallpaper} onChange={e => changeWallpaper(e.target.value)} className={`max-w-[82px] rounded-xl border px-1.5 py-2 text-[11px] sm:max-w-24 sm:px-2 sm:text-xs ${dark ? "border-white/10 bg-[#211829]" : "border-pink-100 bg-white"}`}><option value="pink">Pink</option><option value="purple">Purple</option><option value="blue">Blue</option><option value="mint">Mint</option><option value="sunset">Sunset</option><option value="night">Night</option></select><button onClick={() => startCall("audio")} title="Voice call" className="rounded-xl p-2 text-pink-600 hover:bg-pink-50"><Phone size={18} /></button><button onClick={() => startCall("video")} title="Video call" className="rounded-xl p-2 text-purple-600 hover:bg-purple-50"><Video size={18} /></button><button onClick={() => toggleList(setMuted, chatKey)} title="Mute chat" className={`rounded-xl p-2 ${muted.includes(chatKey) ? "text-pink-600" : mutedText}`}><Bell size={18} /></button><button onClick={() => { toggleList(setArchived, chatKey); setActive(null); notify("Chat archived."); }} title="Archive chat" className={`rounded-xl p-2 ${mutedText}`}><Archive size={18} /></button></div></header>
            {messageSearch !== "" && <div className="border-b border-pink-100 p-2"><input autoFocus value={messageSearch.trimStart()} onChange={e => setMessageSearch(e.target.value || " ")} placeholder="Find a message in this chat..." className="field" /></div>}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4 md:p-6" style={{ background: wallpaperStyles[wallpaper] }}>
              <div className="mx-auto mb-5 w-fit rounded-full bg-white/80 px-4 py-2 text-[11px] font-semibold text-pink-600 shadow-sm">Messages are just the beginning ✨</div>
              {filteredMessages.map((m, i) => {
                const senderId = String(m.sender?._id || m.sender); const mine = senderId === String(user.id); const replied = m.replyTo; return <div key={m._id || i} className={`group flex ${mine ? "justify-end" : "justify-start"}`}><div className={`relative max-w-[84%] rounded-2xl px-4 py-3 shadow-sm ${mine ? "rounded-br-md bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white" : "rounded-bl-md border border-pink-100 bg-white text-slate-800"}`}>
                  {replied && <div className={`mb-2 rounded-lg border-l-2 border-pink-400 px-2 py-1 text-xs ${mine ? "bg-white/15" : "bg-pink-50"}`}>Replying to a message</div>}
                  {m.text && <p className="whitespace-pre-wrap break-words text-sm">{m.text}</p>}{m.image && <img src={m.image.startsWith("http") ? m.image : `${API}${m.image}`} className="mt-2 max-h-64 rounded-xl" alt="Shared attachment" />}
                  <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/70" : "text-slate-400"}`}>{m.editedAt && "edited · "}{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{mine && <CheckCheck size={13} />}</div>
                  {!!m.reactions?.length && <div className="mt-1 flex flex-wrap gap-1">{m.reactions.map((r, ri) => <button key={ri} onClick={() => reactToMessage(m._id, r.emoji)} className="rounded-full bg-white/90 px-2 py-0.5 text-xs text-slate-700 shadow">{r.emoji}</button>)}</div>}
                  <div className={`absolute -top-3 ${mine ? "left-0" : "right-0"} hidden items-center gap-1 rounded-full border border-pink-100 bg-white px-2 py-1 text-slate-600 shadow group-hover:flex`}><button onClick={() => setReplyTo(m)} title="Reply"><Reply size={13} /></button><button onClick={() => reactToMessage(m._id, "❤️")} title="Like"><Heart size={13} /></button><button onClick={() => reactToMessage(m._id, "😂")} title="Laugh"><Smile size={13} /></button>{mine && <><button onClick={() => { setEditing(m); setText(m.text || ""); }} title="Edit"><Edit3 size={13} /></button><button onClick={() => updateMessage(m._id, "", true)} title="Delete"><Trash2 size={13} /></button></>}</div>
                </div></div>;
              })}
              {typing && <p className="text-xs italic text-pink-500">Someone is typing…</p>}
              {!filteredMessages.length && <p className="pt-10 text-center text-xs text-slate-400">No messages here yet. Say hello! 💗</p>}
            </div>
            {(replyTo || editing) && <div className="flex items-center justify-between border-t border-pink-100 bg-pink-50/70 px-4 py-2 text-xs text-pink-700"><span>{editing ? "Editing your message" : `Replying to ${replyTo.sender?.name || "message"}`}</span><button onClick={() => { setReplyTo(null); setEditing(null); setText(""); }}><X size={15} /></button></div>}
            <form onSubmit={sendMessage} className="flex shrink-0 items-center gap-2 border-t border-pink-100/50 p-2 pb-[max(10px,env(safe-area-inset-bottom))] sm:p-3 md:px-6"><label className="cursor-pointer rounded-xl p-3 text-pink-500 hover:bg-pink-50"><Paperclip size={19} /><input type="file" accept="image/*" onChange={uploadImage} className="hidden" /></label><input value={text} onChange={e => typingChange(e.target.value)} placeholder="Write a message..." className={`min-w-0 flex-1 rounded-2xl border px-4 py-3 text-sm outline-none focus:border-pink-300 ${dark ? "border-white/10 bg-white/5" : "border-pink-100 bg-pink-50/60"}`} /><button disabled={!text.trim()} className={`rounded-2xl bg-gradient-to-r ${accentClass} p-3.5 text-white shadow-lg disabled:opacity-40`}><Send size={18} /></button></form>
          </> : <div className="grid flex-1 place-items-center p-8 text-center"><div><div className={`mx-auto mb-6 grid h-24 w-24 place-items-center rounded-[2rem] bg-gradient-to-br ${accentClass} text-white shadow-xl`}><MessageCircle size={42} /></div><h2 className="text-3xl font-black">Your conversations,</h2><h2 className="text-3xl font-black text-pink-500">your happy place.</h2><p className={`mx-auto mt-3 max-w-sm ${mutedText}`}>Select a contact, share a status, create a group or start a call.</p><button onClick={() => setMobileSidebar(true)} className={`mt-6 rounded-xl bg-gradient-to-r ${accentClass} px-6 py-3 font-bold text-white md:hidden`}>Open PinkChat</button></div></div>}
        </section>
      </div>

      {showProfile && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><form onSubmit={saveProfile} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 shadow-2xl sm:p-6 ${panel}`}><div className="mb-5 flex items-center justify-between"><div><h3 className="text-xl font-black">Your profile</h3><p className={`text-xs ${mutedText}`}>Make your profile yours</p></div><button type="button" onClick={() => setShowProfile(false)}><X /></button></div><label className="mb-1 block text-sm font-semibold">Display name</label><input required maxLength={40} value={profileName} onChange={e => setProfileName(e.target.value)} className="field" /><label className="mb-1 mt-4 block text-sm font-semibold">About / Bio</label><textarea maxLength={160} value={profileBio} onChange={e => setProfileBio(e.target.value)} className="field min-h-20 resize-y" /><label className="mb-1 mt-4 block text-sm font-semibold">Profile picture URL</label><input value={profileAvatar} onChange={e => setProfileAvatar(e.target.value)} placeholder="https://example.com/photo.jpg" className="field" /><div className="mt-5 flex flex-wrap gap-2"><button type="submit" className={`flex-1 rounded-xl bg-gradient-to-r ${accentClass} py-3 font-bold text-white`}>Save profile</button><button type="button" onClick={resetProfile} className="rounded-xl border border-pink-200 px-4 py-3 text-sm font-bold text-pink-600">Reset profile</button></div></form></div>}

      {showGroup && <div className="fixed inset-0 z-40 grid place-items-center bg-slate-950/40 p-4"><form onSubmit={createGroup} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 shadow-2xl sm:p-6 ${panel}`}><div className="mb-5 flex items-center justify-between"><h3 className="text-xl font-black">Create a group</h3><button type="button" onClick={() => setShowGroup(false)}><X /></button></div><input required value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="Group name" className="field" /><p className={`mb-2 mt-5 text-sm font-bold ${mutedText}`}>Add members</p><div className="max-h-52 space-y-2 overflow-y-auto">{users.map(u => <label key={u.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-pink-50/10"><input type="checkbox" checked={selectedMembers.includes(u.id)} onChange={e => setSelectedMembers(p => e.target.checked ? [...p, u.id] : p.filter(x => x !== u.id))} /><span>{u.name}</span></label>)}</div><button className={`mt-5 w-full rounded-xl bg-gradient-to-r ${accentClass} py-3 font-bold text-white`}>Create group</button></form></div>}

      {showStatus && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4"><form onSubmit={publishStatus} className={`max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl p-5 shadow-2xl sm:p-6 ${panel}`}><div className="mb-5 flex items-center justify-between"><div><h3 className="text-xl font-black">Create a status</h3><p className={`text-xs ${mutedText}`}>Your update disappears after 24 hours</p></div><button type="button" onClick={() => setShowStatus(false)}><X /></button></div><textarea maxLength={500} value={statusText} onChange={e => setStatusText(e.target.value)} placeholder="What's on your mind?" className="field min-h-28 resize-none" /><label className="mb-1 mt-3 block text-xs font-bold">Image URL (optional)</label><input value={statusImage} onChange={e => setStatusImage(e.target.value)} placeholder="https://example.com/photo.jpg or upload below" className="field" /><label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-pink-50 px-3 py-2 text-xs font-bold text-pink-600"><Camera size={15} /> Upload photo<input type="file" accept="image/*" onChange={uploadStatusImage} className="hidden" /></label>{statusImage && <img src={statusImage.startsWith("http") ? statusImage : `${API}${statusImage}`} alt="Status preview" className="mt-3 max-h-36 rounded-xl object-cover" />}<p className={`mb-2 mt-4 text-xs font-bold ${mutedText}`}>Background color</p><div className="mb-5 flex gap-3">{["#ec4899", "#8b5cf6", "#0ea5e9", "#10b981", "#f97316", "#334155"].map(c => <button type="button" key={c} onClick={() => setStatusBg(c)} style={{ background: c }} className={`h-8 w-8 rounded-full ring-2 ${statusBg === c ? "ring-offset-2 ring-pink-500" : "ring-transparent"}`} />)}</div><button className={`w-full rounded-xl bg-gradient-to-r ${accentClass} py-3 font-bold text-white`}>Share status</button></form></div>}

      {showStatusViewer && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/80 p-4"><div className="relative flex max-h-[90dvh] min-h-[min(420px,80dvh)] w-full max-w-sm flex-col items-center justify-center overflow-y-auto rounded-3xl p-6 text-center text-white shadow-2xl sm:p-8" style={{ background: showStatusViewer.background || "#ec4899" }}><button onClick={() => setShowStatusViewer(null)} className="absolute right-4 top-4 rounded-full bg-black/20 p-2"><X /></button><p className="absolute left-5 top-5 text-sm font-bold">{showStatusViewer.user?.name}</p>{showStatusViewer.image && <img src={showStatusViewer.image.startsWith("http") ? showStatusViewer.image : `${API}${showStatusViewer.image}`} alt="Status" className="mb-4 max-h-72 rounded-2xl object-contain" />}<p className="text-xl font-bold">{showStatusViewer.text}</p><p className="absolute bottom-5 text-xs text-white/70">{new Date(showStatusViewer.createdAt).toLocaleString()}</p>{String(showStatusViewer.user?._id) === String(user.id) && <button onClick={() => deleteStatus(showStatusViewer._id)} className="absolute bottom-12 rounded-xl bg-black/20 px-4 py-2 text-xs"><Trash2 size={14} className="mr-1 inline" /> Delete status</button>}</div></div>}
      {incoming && <div className="fixed bottom-4 left-4 right-4 z-[90] mx-auto w-auto max-w-md rounded-2xl border border-pink-200 bg-white p-4 text-slate-800 shadow-2xl sm:bottom-5 sm:left-auto sm:right-5 sm:p-5"><div className="flex items-center gap-3"><div className="pinkchat-incoming-avatar grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-pink-500 to-fuchsia-600 font-bold text-white">{initials(users.find(u => String(u.id) === String(incoming.from))?.name || "Caller")}</div><div className="min-w-0"><p className="font-black">Incoming {incoming.callType === "video" ? "video" : "voice"} call</p><p className="text-[11px] font-semibold uppercase tracking-wider text-pink-500">Ringing now</p><p className="truncate text-sm text-slate-500">{users.find(u => String(u.id) === String(incoming.from))?.name || "PinkChat user"} is calling you.</p></div></div><div className="mt-4 flex gap-2"><button onClick={rejectCall} className="flex-1 rounded-xl bg-slate-100 py-3 font-bold">Decline</button><button onClick={acceptCall} className="flex-1 rounded-xl bg-emerald-500 py-3 font-bold text-white">Accept</button></div></div>}
      {call && <CallPanel peer={call.peer} callType={call.callType} incomingOffer={call.incomingOffer} initialCandidates={call.initialCandidates || []} onClose={(status) => { if (call.historyId) setCallHistory(prev => prev.map(item => item.id === call.historyId ? { ...item, status: status || item.status } : item)); setCall(null); }} />}
      {toast && <div className="fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">{toast}</div>}
    </main>
  );
}

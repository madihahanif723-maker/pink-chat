import { useEffect, useMemo, useRef, useState } from "react";
import {
  MessageCircle, Search, Plus, Send, Phone, Video, Moon, Sun, LogOut, Users, X,
  Check, CheckCheck, Menu, Settings, CircleUserRound, Archive, Star,
  Heart, Smile, Paperclip, Camera, Trash2, Edit3,
  Bell, Palette, PhoneCall, CircleDot, Reply, Info, Link2, Image as ImageIcon,
  ArrowUpRight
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
const darkWallpaperStyles = {
  pink: "linear-gradient(135deg,#111827,#0f172a)", purple: "linear-gradient(135deg,#1d1930,#111827)",
  blue: "linear-gradient(135deg,#111827,#0c1726)", mint: "linear-gradient(135deg,#10221f,#111827)",
  sunset: "linear-gradient(135deg,#2b211b,#111827)", night: "linear-gradient(135deg,#21172b,#151b2a)"
};
const chatEmojiOptions = [
  "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣",
  "😊", "😇", "🙂", "🙃", "😉", "😍", "🥰", "😘",
  "😋", "😎", "🤔", "🤗", "😭", "😢", "😡", "🥳",
  "👍", "👏", "🙏", "👋", "💪", "❤️", "💕", "💖",
  "💯", "🔥", "✨", "🎉", "🌸", "🌹", "🤝", "✅"
];
const getSaved = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };

export default function App() {
  const { user, loading, logout, updateUser } = useAuth();
  const [users, setUsers] = useState([]), [groups, setGroups] = useState([]), [statuses, setStatuses] = useState([]);
  const [active, setActive] = useState(null), [messages, setMessages] = useState([]), [text, setText] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showChatDetails, setShowChatDetails] = useState(() => window.matchMedia("(min-width: 1280px)").matches);
  const [showAllSharedMedia, setShowAllSharedMedia] = useState(false), [mediaPreview, setMediaPreview] = useState(null);
  const [search, setSearch] = useState(""), [messageSearch, setMessageSearch] = useState(""), [online, setOnline] = useState([]);
  const [chatFilter, setChatFilter] = useState("all");
  const [dark, setDark] = useState(() => getSaved("pinkchat_dark_v2", true));
  const [accent, setAccent] = useState(() => getSaved("pinkchat_accent", "pink"));
  const [tab, setTab] = useState("chats"), [typing, setTyping] = useState(false);
  const [showGroup, setShowGroup] = useState(false), [groupName, setGroupName] = useState(""), [selectedMembers, setSelectedMembers] = useState([]);
  const [call, setCall] = useState(null), [incoming, setIncoming] = useState(null), [mobileSidebar, setMobileSidebar] = useState(false);
  const [showProfile, setShowProfile] = useState(false), [showSettings, setShowSettings] = useState(false);
  const [profileName, setProfileName] = useState(""), [profileBio, setProfileBio] = useState(""), [profileAvatar, setProfileAvatar] = useState("");
  const [wallpaper, setWallpaper] = useState("pink"), [replyTo, setReplyTo] = useState(null), [editing, setEditing] = useState(null);
  const [showStatus, setShowStatus] = useState(false), [statusText, setStatusText] = useState(""), [statusImage, setStatusImage] = useState(""), [statusBg, setStatusBg] = useState("#ec4899");
  const [showStatusViewer, setShowStatusViewer] = useState(null), [toast, setToast] = useState("");
  const [unreadCounts, setUnreadCounts] = useState(() => getSaved("pinkchat_unread_counts", {}));
  const [notificationPermission, setNotificationPermission] = useState(() => typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported");
  const [favorites, setFavorites] = useState(() => getSaved("pinkchat_favorites", []));
  const [archived, setArchived] = useState(() => getSaved("pinkchat_archived", []));
  const [muted, setMuted] = useState(() => getSaved("pinkchat_muted", []));
  const [callHistory, setCallHistory] = useState(() => getSaved("pinkchat_call_history", []));
  const incomingCallRef = useRef(null);
  const earlyIceCandidates = useRef([]);
  const messageInputRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const socket = getSocket();
  const activeId = active ? (active.type === "group" ? `group:${active.id}` : active.conversationId) : "";
  const currentUnreadCounts = unreadCounts[String(user?.id)] || {};
  const wallpaperKey = active ? `pinkchat_wallpaper_${active.type}_${active.id || active.conversationId}` : "";
  const panel = dark ? "bg-[#111827] border-[#273246] text-slate-100" : "bg-white border-pink-100 text-slate-800";
  const mutedText = dark ? "text-slate-400" : "text-slate-500";
  const accentClass = palettes[accent] || palettes.pink;
  const notify = (message) => { setToast(message); window.setTimeout(() => setToast(""), 2600); };

  useEffect(() => { localStorage.setItem("pinkchat_dark_v2", JSON.stringify(dark)); }, [dark]);
  useEffect(() => { localStorage.setItem("pinkchat_accent", JSON.stringify(accent)); }, [accent]);
  useEffect(() => { localStorage.setItem("pinkchat_favorites", JSON.stringify(favorites)); }, [favorites]);
  useEffect(() => { localStorage.setItem("pinkchat_archived", JSON.stringify(archived)); }, [archived]);
  useEffect(() => { localStorage.setItem("pinkchat_muted", JSON.stringify(muted)); }, [muted]);
  useEffect(() => { localStorage.setItem("pinkchat_call_history", JSON.stringify(callHistory.slice(0, 40))); }, [callHistory]);
  useEffect(() => { localStorage.setItem("pinkchat_unread_counts", JSON.stringify(unreadCounts)); }, [unreadCounts]);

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
    if (!user || !socket) return;
    const onNotification = ({ conversationId, message } = {}) => {
      if (!conversationId || !message) return;
      const senderId = String(message.sender?._id || message.sender);
      if (senderId === String(user.id)) return;

      const group = conversationId.startsWith("group:")
        ? groups.find(item => String(item._id) === conversationId.slice(6))
        : null;
      const peerId = conversationId.startsWith("private:")
        ? conversationId.slice(8).split(":").find(id => id !== String(user.id))
        : null;
      const peer = peerId ? users.find(item => String(item.id) === peerId) : null;
      const senderName = message.sender?.name;
      const preview = message.text || (message.image ? "Photo" : "New message");
      const title = group?.name || peer?.name || "New message";
      notify(`${title}: ${senderName ? `${senderName}: ` : ""}${preview}`);

      const isVisibleConversation = activeId === conversationId && document.visibilityState === "visible";
      if (isVisibleConversation) {
        socket.emit("chat:read", { conversationId });
        return;
      }

      incrementUnreadConversation(conversationId);
      if (document.visibilityState !== "hidden" || window.Notification?.permission !== "granted") return;

      const notification = new window.Notification(title, {
        body: `${senderName ? `${senderName}: ` : ""}${preview}`,
        tag: conversationId
      });
      notification.onclick = () => {
        window.focus();
        clearUnreadConversation(conversationId);
        if (group) {
          setActive({ id: group._id, name: group.name, type: "group", members: group.members });
          setArchived(previous => previous.filter(key => key !== `g:${group._id}`));
        } else if (peer) {
          const ids = [String(user.id), String(peer.id)].sort();
          setActive({ ...peer, type: "private", conversationId: `private:${ids.join(":")}` });
          setArchived(previous => previous.filter(key => key !== `u:${peer.id}`));
        }
        setTab("chats");
        setMobileSidebar(false);
        notification.close();
      };
    };
    socket.on("chat:notification", onNotification);
    return () => { socket.off("chat:notification", onNotification); };
  }, [user, socket, activeId, groups, users]);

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
    setWallpaper(saved || "pink"); setReplyTo(null); setEditing(null); setMessageSearch(""); setShowEmojiPicker(false);
  }, [active?.id, active?.conversationId]);

  useEffect(() => {
    if (!showEmojiPicker) return;
    function handleOutsideClick(event) {
      if (!emojiPickerRef.current?.contains(event.target)) setShowEmojiPicker(false);
    }
    function handleEscape(event) {
      if (event.key === "Escape") setShowEmojiPicker(false);
    }
    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [showEmojiPicker]);

  useEffect(() => {
    if (!active || !socket) return;
    setMessages([]);
    socket.emit("chat:join", { conversationId: activeId });
    const onMessage = message => {
      if (message.conversationId !== activeId) return;
      setMessages(prev => [...prev.filter(m => m._id !== message._id), message]);
      const senderId = String(message.sender?._id || message.sender);
      if (senderId !== String(user.id) && document.visibilityState === "visible") {
        socket.emit("chat:read", { conversationId: activeId });
      }
    };
    const onTyping = data => { if (data.conversationId === activeId && data.userId !== user.id) setTyping(data.isTyping); };
    const onRead = data => {
      if (data.conversationId !== activeId) return;
      setMessages(prev => prev.map(message => {
        const readers = message.readBy || [];
        return { ...message, readBy: readers.some(reader => String(reader?._id || reader) === String(data.userId)) ? readers : [...readers, data.userId] };
      }));
    };
    socket.on("chat:message", onMessage); socket.on("chat:typing", onTyping); socket.on("chat:read", onRead);
    const endpoint = active.type === "group" ? `/api/groups/${active.id}/messages` : `/api/chats/private/${active.id}`;
    api.get(endpoint).then(r => setMessages(r.data.messages || [])).catch(() => notify("Could not load messages."));
    if (document.visibilityState === "visible") socket.emit("chat:read", { conversationId: activeId });
    return () => { socket.off("chat:message", onMessage); socket.off("chat:typing", onTyping); socket.off("chat:read", onRead); };
  }, [active?.id, active?.conversationId, socket, user?.id]);

  const filteredMessages = useMemo(() => messages.filter(m => !messageSearch.trim() || (m.text || "").toLowerCase().includes(messageSearch.trim().toLowerCase())), [messages, messageSearch]);
  const sharedMedia = useMemo(() => messages.filter(message => message.image), [messages]);
  const sharedLinks = useMemo(() => messages.flatMap(message => {
    const urls = (message.text || "").match(/https?:\/\/[^\s<]+/gi) || [];
    return urls.map((url, index) => ({ id: `${message._id || message.createdAt}-${index}`, url: url.replace(/[),.!?]+$/, ""), message }));
  }), [messages]);
  const myStatuses = statuses.filter(s => String(s.user?._id || s.user?.id || s.user) === String(user?.id));
  const otherStatuses = statuses.filter(s => String(s.user?._id || s.user?.id || s.user) !== String(user?.id));

  function openUser(person) {
    const ids = [String(user.id), String(person.id)].sort();
    const conversationId = `private:${ids.join(":")}`;
    setActive({ ...person, type: "private", conversationId });
    clearUnreadConversation(conversationId);
    setMobileSidebar(false); setTab("chats");
    setArchived(prev => prev.filter(id => id !== `u:${person.id}`));
  }
  function openGroup(group) {
    setActive({ id: group._id, name: group.name, type: "group", members: group.members });
    clearUnreadConversation(`group:${group._id}`);
    setMobileSidebar(false); setTab("chats");
  }
  function incrementUnreadConversation(conversationId) {
    const userId = String(user.id);
    setUnreadCounts(previous => {
      const current = previous[userId] || {};
      return { ...previous, [userId]: { ...current, [conversationId]: (current[conversationId] || 0) + 1 } };
    });
  }
  function clearUnreadConversation(conversationId) {
    const userId = String(user.id);
    setUnreadCounts(previous => {
      const current = { ...(previous[userId] || {}) };
      delete current[conversationId];
      return { ...previous, [userId]: current };
    });
  }
  function getRowConversationId(row) {
    return row.type === "group"
      ? `group:${row._id}`
      : `private:${[String(user.id), String(row.id)].sort().join(":")}`;
  }
  async function enableDesktopNotifications() {
    if (!("Notification" in window)) {
      notify("Desktop notifications are not supported by this browser.");
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      setNotificationPermission(permission);
      notify(permission === "granted" ? "Desktop notifications enabled." : "Allow notifications in your browser settings to receive desktop alerts.");
    } catch {
      notify("Could not request desktop notification permission.");
    }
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
    setText(""); setReplyTo(null); setShowEmojiPicker(false); socket?.emit("chat:typing", { conversationId: activeId, isTyping: false });
  }
  function typingChange(value) { setText(value); socket?.emit("chat:typing", { conversationId: activeId, isTyping: Boolean(value) }); }
  function insertEmoji(emoji) {
    const input = messageInputRef.current;
    const start = input?.selectionStart ?? text.length;
    const end = input?.selectionEnd ?? text.length;
    const nextText = `${text.slice(0, start)}${emoji}${text.slice(end)}`;
    typingChange(nextText);
    setShowEmojiPicker(false);
    requestAnimationFrame(() => {
      if (!input) return;
      input.focus();
      const cursor = start + emoji.length;
      input.setSelectionRange(cursor, cursor);
    });
  }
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
    try { await api.post(`/api/status/${status._id}/view`); }
    catch (err) { notify(err.response?.data?.message || "Could not record status view."); }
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
  const visibleRows = allChatRows
    .filter(row => !archived.includes(row.key))
    .filter(row => chatFilter === "groups" ? row.type === "group" : chatFilter === "people" ? row.type === "private" : chatFilter === "favorites" ? favorites.includes(row.key) : true)
    .filter(row => `${row.title} ${row.email || ""}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <main className={`pinkchat-app relative h-dvh min-h-dvh overflow-hidden p-0 sm:p-2 md:p-4 ${dark ? "pinkchat-dark bg-[#080d16] text-slate-100" : "bg-[#f5f7fb] text-slate-800"}`}>
      <div className={`pinkchat-shell relative mx-auto flex h-full min-h-0 max-w-[1600px] overflow-hidden sm:rounded-2xl md:rounded-[28px] md:border md:shadow-2xl ${panel}`}>
        <aside className={`${mobileSidebar ? "flex" : "hidden"} absolute inset-0 z-30 w-full flex-row border-r md:relative md:inset-auto md:flex md:w-[360px] md:shrink-0 lg:w-[430px] xl:w-[520px] ${panel}`}>
          <div className={`flex w-[76px] shrink-0 flex-col border-r md:w-[132px] lg:w-[170px] xl:w-[190px] ${panel}`}>
            <div className="flex h-[68px] shrink-0 items-center justify-center border-b border-pink-100/50 md:justify-start md:px-4">
              <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br ${accentClass} text-white shadow-lg`}><MessageCircle size={21} /></div>
              <div className="ml-3 hidden min-w-0 md:block"><h1 className="truncate text-lg font-black">PinkChat</h1><p className={`truncate text-[10px] ${mutedText}`}>Your people, always close</p></div>
            </div>
            <nav aria-label="Main navigation" className="flex flex-col gap-1 px-2 py-4">
              {navItems.map(item => { const Icon = item.icon; return <button key={item.id} onClick={() => { setTab(item.id); setMobileSidebar(false); }} title={item.label} aria-current={tab === item.id ? "page" : undefined} className={`flex items-center justify-center gap-3 rounded-xl px-2 py-3 text-sm font-semibold transition md:justify-start md:px-3 ${tab === item.id ? `bg-gradient-to-r ${accentClass} text-white shadow-lg shadow-pink-950/20` : `${mutedText} hover:bg-pink-50/70`}`}><Icon size={19} /><span className="hidden truncate md:inline">{item.label}</span></button>; })}
            </nav>
            <div className="mt-auto border-t border-pink-100/50 p-2 md:p-3">
              <div className="flex flex-col items-center gap-2 md:flex-row">
                <button onClick={showProfileSettings} aria-label="Open profile" className={`grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} font-bold text-white`}>{user.avatar ? <img src={user.avatar} className="h-full w-full object-cover" alt="" /> : initials(user.name)}</button>
                <button onClick={showProfileSettings} className="hidden min-w-0 flex-1 text-left md:block"><p className="truncate text-sm font-bold">{user.name}</p><p className={`truncate text-[11px] ${mutedText}`}>{user.email}</p></button>
                <button onClick={() => setDark(!dark)} title={dark ? "Switch to light mode" : "Switch to dark mode"} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} className="rounded-xl p-2 hover:bg-pink-50">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
                <button onClick={logout} title="Log out" aria-label="Log out" className="rounded-xl p-2 text-pink-500 hover:bg-pink-50"><LogOut size={18} /></button>
              </div>
            </div>
          </div>
          <div className={`flex min-w-0 flex-1 flex-col border-r ${panel}`}>
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-pink-100/50 px-3 md:hidden">
              <h2 className="font-bold">{tab === "archived" ? "Archived chats" : navItems.find(item => item.id === tab)?.label}</h2>
              <button onClick={() => setMobileSidebar(false)} aria-label="Close navigation" className="rounded-lg p-2"><X size={19} /></button>
            </div>
          {tab === "chats" && <>
            <div className="space-y-3 border-b border-pink-100/50 p-3 md:p-4">
              <div className="flex gap-2"><div className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl border px-3 ${dark ? "border-white/10 bg-white/5" : "border-pink-100 bg-pink-50/70"}`}><Search size={17} className={mutedText} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search chats and people" className="w-full bg-transparent py-3 text-xs outline-none" /></div><button onClick={() => setShowGroup(true)} aria-label="Create a group" title="New group" className={`rounded-xl bg-gradient-to-br ${accentClass} px-3 text-white`}><Plus size={19} /></button></div>
              <div className="flex gap-1 overflow-x-auto pb-1">{[{ id: "all", label: "All" }, { id: "people", label: "People" }, { id: "groups", label: "Groups" }, { id: "favorites", label: "Favorites" }].map(filter => <button key={filter.id} onClick={() => setChatFilter(filter.id)} aria-pressed={chatFilter === filter.id} className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold ${chatFilter === filter.id ? "bg-pink-500 text-white" : `${mutedText} hover:bg-pink-50/70`}`}>{filter.label}</button>)}</div>
            </div>
            <div className="flex items-center justify-between px-4 py-3"><p className={`text-[11px] font-bold uppercase tracking-widest ${mutedText}`}>Chats &amp; groups</p><button onClick={() => setTab("archived")} className={`text-[11px] ${mutedText}`}><Archive size={13} className="mr-1 inline" /> Archived</button></div>
            <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
              {visibleRows.map(row => <div role="button" tabIndex={0} key={row.key} onClick={() => row.type === "group" ? openGroup(row) : openUser(row)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); row.type === "group" ? openGroup(row) : openUser(row); } }} onContextMenu={e => { e.preventDefault(); toggleList(setArchived, row.key); notify(archived.includes(row.key) ? "Chat unarchived." : "Chat archived."); }} className={`mb-1 flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3 text-left transition hover:bg-pink-50/70 ${chatKey === row.key ? "bg-pink-50" : ""}`}>
                <div className={`relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} font-bold text-white`}>{row.avatar ? <img src={row.avatar} className="h-full w-full object-cover" /> : row.type === "group" ? <Users size={19} /> : initials(row.title)}{row.type === "private" && <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 ${panel} ${online.includes(row.id) ? "bg-emerald-400" : "bg-slate-300"}`} />}</div>
                <div className="min-w-0 flex-1"><div className="flex items-center gap-1"><p className="truncate text-sm font-bold">{row.title}</p>{favorites.includes(row.key) && <Star size={12} className="fill-amber-400 text-amber-400" />}</div><p className={`truncate text-xs ${mutedText}`}>{row.type === "group" ? `${row.members?.length || 0} members` : online.includes(row.id) ? "Online" : row.email}</p></div>
                <button onClick={e => { e.stopPropagation(); toggleList(setFavorites, row.key); }} title="Favorite" aria-label={`Toggle favorite for ${row.title}`} className="rounded-lg p-1.5 text-amber-400 hover:bg-amber-50"><Star size={15} className={favorites.includes(row.key) ? "fill-amber-400" : ""} /></button>
                {currentUnreadCounts[getRowConversationId(row)] > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-pink-500 px-1 text-[10px] font-bold text-white" aria-label={`${currentUnreadCounts[getRowConversationId(row)]} unread messages`}>{Math.min(currentUnreadCounts[getRowConversationId(row)], 99)}</span>}
              </div>)}
              {!visibleRows.length && <p className={`p-5 text-center text-xs ${mutedText}`}>{chatFilter === "favorites" ? "No favorite chats yet. Star a chat to keep it here." : chatFilter === "groups" ? "No groups yet. Create a group to get started." : chatFilter === "people" ? "No contacts found." : search ? "No chats match that search." : "No chats available yet."}</p>}
            </div>
          </>}
          {tab === "archived" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">Archived chats</h3><button onClick={() => setTab("chats")} className="text-xs text-pink-500">Back to chats</button></div>{allChatRows.filter(row => archived.includes(row.key)).map(row => <div key={row.key} className="mb-2 flex items-center gap-3 rounded-2xl p-3"><div className={`grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}>{row.type === "group" ? <Users /> : initials(row.title)}</div><span className="flex-1 text-sm font-bold">{row.title}</span><button onClick={() => { toggleList(setArchived, row.key); notify("Chat restored."); }} className="rounded-lg bg-pink-50 px-3 py-2 text-xs font-bold text-pink-600">Unarchive</button></div>)}{!allChatRows.some(row => archived.includes(row.key)) && <p className={`text-sm ${mutedText}`}>No archived chats.</p>}</div>}
          {tab === "status" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">Status updates</h3><button onClick={() => setShowStatus(true)} className={`rounded-xl bg-gradient-to-r ${accentClass} px-3 py-2 text-xs font-bold text-white`}><Plus size={14} className="mr-1 inline" /> Add status</button></div><button onClick={() => setShowStatus(true)} className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-dashed border-pink-300 p-3 text-left"><div className="grid h-12 w-12 place-items-center rounded-full bg-pink-100 text-pink-600"><Camera /></div><div><p className="text-sm font-bold">My status</p><p className={`text-xs ${mutedText}`}>{myStatuses.length ? `${myStatuses.length} active update(s)` : "Share a photo or thought"}</p></div></button>{[...myStatuses, ...otherStatuses].map(s => <button key={s._id} onClick={() => viewStatus(s)} className="mb-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-pink-50/70"><div className="rounded-full bg-gradient-to-tr from-pink-500 to-purple-500 p-[3px]"><div className={`grid h-11 w-11 place-items-center overflow-hidden rounded-full ${panel}`}>{s.user?.avatar ? <img src={s.user.avatar} className="h-full w-full object-cover" /> : initials(s.user?.name)}</div></div><div><p className="text-sm font-bold">{s.user?.name || "PinkChat user"}</p><p className={`text-xs ${mutedText}`}>{new Date(s.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · 24 hours</p></div></button>)}</div>}
          {tab === "calls" && <div className="min-h-0 flex-1 overflow-y-auto p-4"><h3 className="mb-2 font-black">Calls</h3><p className={`mb-4 text-xs ${mutedText}`}>Start an audio or video call, or review your recent call activity.</p>
            {callHistory.length > 0 && <><p className={`mb-2 text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>Recent calls</p>{callHistory.map(item => <div key={item.id} className="mb-2 flex items-center gap-3 rounded-2xl border border-pink-100/60 p-3"><div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}>{initials(item.name)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{item.name}</p><p className={`text-xs ${mutedText}`}>{item.status === "missed" ? "Missed" : item.direction === "outgoing" ? "Outgoing" : "Incoming"} · {item.callType === "video" ? "Video" : "Voice"} · {new Date(item.createdAt).toLocaleString()}</p></div><span className={item.status === "missed" ? "text-rose-500" : "text-emerald-500"}>{item.status === "missed" ? <PhoneCall size={17} /> : item.callType === "video" ? <Video size={17} /> : <Phone size={17} />}</span></div>)}</>}
            <p className={`mb-2 mt-5 text-[11px] font-bold uppercase tracking-wider ${mutedText}`}>Start a call</p>{users.map(p => <div key={p.id} className="mb-2 flex items-center gap-3 rounded-2xl p-3"><div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}>{initials(p.name)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{p.name}</p><p className={`text-xs ${mutedText}`}>{online.includes(p.id) ? "Online" : "Offline"}</p></div><button onClick={() => { openUser(p); const historyId = addCallHistory(p, "audio", "outgoing"); setCall({ peer: p, callType: "audio", historyId }); }} aria-label={`Voice call ${p.name}`} className="rounded-xl bg-pink-50 p-2 text-pink-600"><Phone size={17} /></button><button onClick={() => { openUser(p); const historyId = addCallHistory(p, "video", "outgoing"); setCall({ peer: p, callType: "video", historyId }); }} aria-label={`Video call ${p.name}`} className="rounded-xl bg-purple-50 p-2 text-purple-600"><Video size={17} /></button></div>)}</div>}
          {tab === "groups" && <div className="flex-1 overflow-y-auto p-4"><div className="mb-4 flex items-center justify-between"><h3 className="font-black">Communities <br></br>& groups</h3><button onClick={() => setShowGroup(true)} className={`rounded-xl bg-gradient-to-r ${accentClass} p-2 text-white`}><Plus size={18} /></button></div>{groups.map(g => <button key={g._id} onClick={() => openGroup(g)} className="mb-2 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-pink-50"><div className={`grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br ${accentClass} text-white`}><Users /></div><div><p className="text-sm font-bold">{g.name}</p><p className={`text-xs ${mutedText}`}>{g.members?.length || 0} members</p></div></button>)}</div>}
          {tab === "settings" && <div className="flex-1 overflow-y-auto p-4"><h3 className="mb-4 font-black">Settings</h3><button onClick={showProfileSettings} className="mb-3 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-pink-50"><div className={`grid h-12 w-12 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} text-white`}>{user.avatar ? <img src={user.avatar} className="h-full w-full object-cover" /> : initials(user.name)}</div><div><p className="font-bold">{user.name}</p><p className={`text-xs ${mutedText}`}>Profile, bio and picture</p></div></button><button onClick={() => setDark(!dark)} className="mb-2 flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-pink-50"><Moon size={18} /><span className="flex-1 text-sm">Dark mode</span><span className="text-xs text-pink-500">{dark ? "On" : "Off"}</span></button><button onClick={enableDesktopNotifications} disabled={notificationPermission === "granted" || notificationPermission === "unsupported"} className="mb-2 flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-pink-50 disabled:cursor-default disabled:opacity-70"><Bell size={18} /><span className="flex-1 text-sm">Desktop notifications</span><span className="text-xs text-pink-500">{notificationPermission === "granted" ? "On" : notificationPermission === "denied" ? "Blocked" : notificationPermission === "unsupported" ? "Unavailable" : "Enable"}</span></button><p className={`mb-4 px-3 text-xs ${mutedText}`}>In-app alerts work while PinkChat is open. Desktop alerts require browser permission and appear when the tab is in the background.</p><div className="rounded-2xl border border-pink-100 p-3"><p className="mb-3 flex items-center gap-2 text-sm font-bold"><Palette size={17} /> App accent</p><div className="flex gap-3">{Object.keys(palettes).map(c => <button key={c} onClick={() => setAccent(c)} title={c} className={`h-8 w-8 rounded-full bg-gradient-to-br ${palettes[c]} ring-2 ${accent === c ? "ring-offset-2 ring-pink-500" : "ring-transparent"}`} />)}</div></div><button onClick={() => { showProfileSettings(); }} className="mt-3 flex w-full items-center gap-3 rounded-xl p-3 text-left hover:bg-pink-50"><CircleUserRound size={18} /> <span className="text-sm">Edit profile</span></button><button onClick={logout} className="mt-2 flex w-full items-center gap-3 rounded-xl p-3 text-left text-rose-500 hover:bg-rose-50"><LogOut size={18} /><span className="text-sm">Log out</span></button></div>}
          </div>
        </aside>

        <section className="pinkchat-conversation relative flex h-full min-h-0 min-w-0 flex-1 flex-col">
          {active ? <>
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-pink-100/50 px-3 py-3 sm:px-4 lg:flex-nowrap md:px-6"><div className="flex min-w-0 items-center gap-3"><button onClick={() => setMobileSidebar(true)} className="md:hidden"><Menu /></button><div className={`grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} font-bold text-white`}>{active.avatar ? <img src={active.avatar} className="h-full w-full object-cover" /> : active.type === "group" ? <Users /> : initials(active.name)}</div><div className="min-w-0"><h2 className="truncate font-black">{active.name}</h2><p className={`text-xs ${mutedText}`}>{active.type === "group" ? `${active.members?.length || 0} members` : online.includes(active.id) ? "Online now" : "Last seen recently"}</p></div></div><div className="flex max-w-full flex-wrap items-center justify-end gap-1"><button onClick={() => setMessageSearch(v => v === "" ? " " : "")} title="Search in chat" className="rounded-xl p-2 text-pink-500 hover:bg-pink-50"><Search size={18} /></button><select aria-label="Chat wallpaper" value={wallpaper} onChange={e => changeWallpaper(e.target.value)} className={`max-w-[82px] rounded-xl border px-1.5 py-2 text-[11px] sm:max-w-24 sm:px-2 sm:text-xs ${dark ? "border-white/10 bg-[#211829]" : "border-pink-100 bg-white"}`}><option value="pink">Pink</option><option value="purple">Purple</option><option value="blue">Blue</option><option value="mint">Mint</option><option value="sunset">Sunset</option><option value="night">Night</option></select><button onClick={() => startCall("audio")} title="Voice call" className="rounded-xl p-2 text-pink-600 hover:bg-pink-50"><Phone size={18} /></button><button onClick={() => startCall("video")} title="Video call" className="rounded-xl p-2 text-purple-600 hover:bg-purple-50"><Video size={18} /></button><button onClick={() => toggleList(setMuted, chatKey)} title="Mute chat" className={`rounded-xl p-2 ${muted.includes(chatKey) ? "text-pink-600" : mutedText}`}><Bell size={18} /></button><button onClick={() => { toggleList(setArchived, chatKey); setActive(null); notify("Chat archived."); }} title="Archive chat" className={`rounded-xl p-2 ${mutedText}`}><Archive size={18} /></button></div></header>
            {!showChatDetails && <div className="flex justify-end border-b border-pink-100/50 px-3 py-1"><button onClick={() => setShowChatDetails(true)} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${mutedText}`}><Info size={14} /> Chat details</button></div>}
            {messageSearch !== "" && <div className="border-b border-pink-100 p-2"><input autoFocus value={messageSearch.trimStart()} onChange={e => setMessageSearch(e.target.value || " ")} placeholder="Find a message in this chat..." className="field" /></div>}
            <div className="pinkchat-message-list min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4 md:p-6" style={{ background: dark ? darkWallpaperStyles[wallpaper] : wallpaperStyles[wallpaper] }}>
              {filteredMessages.map((m, i) => {
                const senderId = String(m.sender?._id || m.sender); const mine = senderId === String(user.id); const replied = m.replyTo;
                const readers = (m.readBy || []).map(reader => String(reader?._id || reader));
                const recipientIds = active.type === "group" ? (active.members || []).map(member => String(member?._id || member)).filter(id => id !== senderId) : [];
                const isRead = active.type === "group"
                  ? recipientIds.length > 0 && recipientIds.every(id => readers.includes(id))
                  : readers.some(id => id !== senderId);
                return <div key={m._id || i} className={`group flex ${mine ? "justify-end" : "justify-start"}`}><div className={`relative max-w-[84%] rounded-2xl px-4 py-3 shadow-sm ${mine ? "rounded-br-md bg-gradient-to-r from-pink-500 to-fuchsia-500 text-white" : "pinkchat-incoming-bubble rounded-bl-md border border-pink-100 bg-white text-slate-800"}`}>
                  {active.type === "group" && !mine && m.sender?.name && <p className="mb-1 text-[11px] font-bold text-pink-500">{m.sender.name}</p>}
                  {replied && <div className={`mb-2 rounded-lg border-l-2 border-pink-400 px-2 py-1 text-xs ${mine ? "bg-white/15" : "bg-pink-50"}`}>Replying to a message</div>}
                  {m.text && <p className="whitespace-pre-wrap break-words text-sm">{m.text}</p>}{m.image && <img src={m.image.startsWith("http") ? m.image : `${API}${m.image}`} className="mt-2 max-h-64 rounded-xl" alt="Shared attachment" />}
                  <div className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/70" : "text-slate-400"}`}>{m.editedAt && "edited · "}{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}{mine && (isRead ? <CheckCheck size={13} className="text-sky-200" aria-label="Read" title="Read" /> : <Check size={13} aria-label="Sent" title="Sent" />)}</div>
                  {!!m.reactions?.length && <div className="mt-1 flex flex-wrap gap-1">{m.reactions.map((r, ri) => <button key={ri} onClick={() => reactToMessage(m._id, r.emoji)} className="rounded-full bg-white/90 px-2 py-0.5 text-xs text-slate-700 shadow">{r.emoji}</button>)}</div>}
                  <div className={`absolute -top-3 ${mine ? "left-0" : "right-0"} hidden items-center gap-1 rounded-full border border-pink-100 bg-white px-2 py-1 text-slate-600 shadow group-hover:flex`}><button onClick={() => setReplyTo(m)} title="Reply"><Reply size={13} /></button><button onClick={() => reactToMessage(m._id, "❤️")} title="Like"><Heart size={13} /></button><button onClick={() => reactToMessage(m._id, "😂")} title="Laugh"><Smile size={13} /></button>{mine && <><button onClick={() => { setEditing(m); setText(m.text || ""); }} title="Edit"><Edit3 size={13} /></button><button onClick={() => updateMessage(m._id, "", true)} title="Delete"><Trash2 size={13} /></button></>}</div>
                </div></div>;
              })}
              {typing && <p className="text-xs italic text-pink-500">Someone is typing…</p>}
              {!filteredMessages.length && <p className="pt-10 text-center text-xs text-slate-400">No messages here yet. Say hello! 💗</p>}
            </div>
            {(replyTo || editing) && <div className="flex items-center justify-between border-t border-pink-100 bg-pink-50/70 px-4 py-2 text-xs text-pink-700"><span>{editing ? "Editing your message" : `Replying to ${replyTo.sender?.name || "message"}`}</span><button onClick={() => { setReplyTo(null); setEditing(null); setText(""); }}><X size={15} /></button></div>}
            <form onSubmit={sendMessage} className="relative flex shrink-0 items-center gap-2 border-t border-pink-100/50 p-2 pb-[max(10px,env(safe-area-inset-bottom))] sm:p-3 md:px-6">
              <div ref={emojiPickerRef} className="relative shrink-0">
                <button type="button" onClick={() => setShowEmojiPicker(value => !value)} aria-label="Choose an emoji" aria-expanded={showEmojiPicker} aria-haspopup="dialog" aria-controls="chat-emoji-picker" className="rounded-xl p-3 text-pink-500 hover:bg-pink-50"><Smile size={19} /></button>
                {showEmojiPicker && <div id="chat-emoji-picker" role="dialog" aria-label="Choose an emoji" className={`absolute bottom-full left-0 z-30 mb-2 max-h-64 w-72 max-w-[calc(100vw-1rem)] overflow-y-auto rounded-2xl border p-3 shadow-xl ${dark ? "border-white/10 bg-[#211829]" : "border-pink-100 bg-white"}`}><div className={`mb-2 flex items-center justify-between border-b pb-2 text-sm font-bold ${dark ? "border-white/10" : "border-pink-100"}`}><span>Choose an emoji</span><button type="button" onClick={() => setShowEmojiPicker(false)} aria-label="Close emoji picker" className={`rounded-lg p-1 ${mutedText}`}><X size={16} /></button></div><div className="grid grid-cols-8 gap-1">{chatEmojiOptions.map(emoji => <button type="button" key={emoji} onClick={() => insertEmoji(emoji)} aria-label={`Insert ${emoji} emoji`} className="grid h-8 w-8 place-items-center rounded-lg text-xl transition hover:scale-110 hover:bg-pink-50">{emoji}</button>)}</div></div>}
              </div>
              <label className="cursor-pointer rounded-xl p-3 text-pink-500 hover:bg-pink-50"><Paperclip size={19} /><input type="file" accept="image/*" onChange={uploadImage} className="hidden" /></label>
              <input ref={messageInputRef} value={text} onChange={e => typingChange(e.target.value)} placeholder="Write a message..." className={`min-w-0 flex-1 rounded-2xl border px-4 py-3 text-sm outline-none focus:border-pink-300 ${dark ? "border-white/10 bg-white/5" : "border-pink-100 bg-pink-50/60"}`} />
              <button type="submit" disabled={!text.trim()} className={`rounded-2xl bg-gradient-to-r ${accentClass} p-3.5 text-white shadow-lg disabled:opacity-40`}><Send size={18} /></button>
            </form>
          </> : <div className="grid flex-1 place-items-center p-8 text-center"><div><div className={`mx-auto mb-6 grid h-24 w-24 place-items-center rounded-[2rem] bg-gradient-to-br ${accentClass} text-white shadow-xl`}><MessageCircle size={42} /></div><h2 className="text-3xl font-black">Your conversations,</h2><h2 className="text-3xl font-black text-pink-500">your happy place.</h2><p className={`mx-auto mt-3 max-w-sm ${mutedText}`}>Select a contact, share a status, create a group or start a call.</p><button onClick={() => setMobileSidebar(true)} className={`mt-6 rounded-xl bg-gradient-to-r ${accentClass} px-6 py-3 font-bold text-white md:hidden`}>Open PinkChat</button></div></div>}
        </section>
        {active && showChatDetails && <aside aria-label="Chat details" className={`pinkchat-details-panel absolute inset-y-0 right-0 z-20 flex w-[min(100%,320px)] flex-col border-l xl:relative xl:inset-y-auto xl:right-auto xl:z-0 xl:w-[280px] ${panel}`}>
          <div className="flex h-[68px] shrink-0 items-center justify-between border-b border-pink-100/50 px-4">
            <h2 className="font-bold">Chat details</h2>
            <button onClick={() => setShowChatDetails(false)} aria-label="Close chat details" className="rounded-lg p-2 hover:bg-pink-50"><X size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
            <div className="text-center">
              <div className={`mx-auto mb-3 grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} text-xl font-black text-white`}>{active.avatar ? <img src={active.avatar} className="h-full w-full object-cover" alt="" /> : active.type === "group" ? <Users /> : initials(active.name)}</div>
              <h3 className="font-bold">{active.name}</h3>
              <p className={`mt-1 text-xs ${mutedText}`}>{active.type === "group" ? `Group · ${active.members?.length || 0} members` : online.includes(active.id) ? "Online" : "Offline"}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => toggleList(setMuted, chatKey)} aria-pressed={muted.includes(chatKey)} className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${panel}`}><Bell size={14} className="mx-auto mb-1" />{muted.includes(chatKey) ? "Unmute" : "Mute"}</button>
              <button onClick={() => toggleList(setFavorites, chatKey)} aria-pressed={favorites.includes(chatKey)} className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${panel}`}><Star size={14} className={`mx-auto mb-1 ${favorites.includes(chatKey) ? "fill-amber-400 text-amber-400" : ""}`} />{favorites.includes(chatKey) ? "Favorited" : "Favorite"}</button>
            </div>
            {active.type === "private" && <section className={`rounded-xl border p-3 ${panel}`}><h3 className="mb-2 text-xs font-bold uppercase tracking-wide">Contact</h3><p className="break-all text-sm">{active.email || "Email unavailable"}</p>{active.bio && <p className={`mt-2 text-xs ${mutedText}`}>{active.bio}</p>}</section>}
            <section>
              <div className="mb-2 flex items-center justify-between"><h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide"><ImageIcon size={15} /> Shared photos</h3><span className={`text-xs ${mutedText}`}>{sharedMedia.length}</span></div>
              {sharedMedia.length ? <div className="grid grid-cols-3 gap-2">{(showAllSharedMedia ? sharedMedia : sharedMedia.slice(0, 6)).map((media, index) => {
                const src = media.image.startsWith("http") ? media.image : `${API}${media.image}`;
                return <button key={media._id || `${media.createdAt}-${index}`} onClick={() => setMediaPreview(src)} aria-label={`Open shared photo ${index + 1}`} className="aspect-square overflow-hidden rounded-lg bg-slate-800"><img src={src} alt="Shared in this conversation" className="h-full w-full object-cover transition hover:scale-105" /></button>;
              })}</div> : <p className={`rounded-xl border border-dashed p-3 text-xs ${mutedText}`}>No photos shared in this chat yet.</p>}
              {sharedMedia.length > 6 && <button onClick={() => setShowAllSharedMedia(value => !value)} className="mt-2 text-xs font-semibold text-pink-500">{showAllSharedMedia ? "Show fewer photos" : "See all photos"}</button>}
            </section>
            <section>
              <div className="mb-2 flex items-center justify-between"><h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide"><Link2 size={15} /> Shared links</h3><span className={`text-xs ${mutedText}`}>{sharedLinks.length}</span></div>
              {sharedLinks.length ? <div className="space-y-2">{sharedLinks.map(link => <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer" className={`flex min-w-0 items-center gap-2 rounded-xl border p-3 text-xs hover:border-pink-400 ${panel}`}><span className="min-w-0 flex-1 truncate">{link.url}</span><ArrowUpRight size={14} className="shrink-0 text-pink-500" /></a>)}</div> : <p className={`rounded-xl border border-dashed p-3 text-xs ${mutedText}`}>No links shared in this chat yet.</p>}
            </section>
            {active.type === "group" && <section><h3 className="mb-2 text-xs font-bold uppercase tracking-wide">Members</h3><div className="space-y-2">{(active.members || []).filter(member => member && typeof member === "object" && member.name).map(member => <div key={member._id || member.id} className="flex items-center gap-2"><div className={`grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-gradient-to-br ${accentClass} text-xs font-bold text-white`}>{member.avatar ? <img src={member.avatar} className="h-full w-full object-cover" alt="" /> : initials(member.name)}</div><span className="truncate text-xs">{member.name}</span></div>)}</div></section>}
          </div>
        </aside>}
      </div>

      {mediaPreview && <div role="dialog" aria-modal="true" aria-label="Shared photo preview" onClick={event => { if (event.target === event.currentTarget) setMediaPreview(null); }} className="fixed inset-0 z-[60] grid place-items-center bg-black/85 p-4"><button onClick={() => setMediaPreview(null)} aria-label="Close photo preview" className="absolute right-4 top-4 rounded-full bg-white/10 p-3 text-white"><X /></button><img src={mediaPreview} alt="Shared photo preview" className="max-h-[88dvh] max-w-full rounded-xl object-contain" /></div>}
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

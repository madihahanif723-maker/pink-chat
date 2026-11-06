import { useEffect, useRef, useState } from "react";
import {
  PhoneOff, Mic, MicOff, Video, VideoOff, Volume2, VolumeX,
  Signal, X, Maximize2
} from "lucide-react";
import { getSocket } from "../services/socket";

// STUN helps peers discover their public network address. For reliable calls
// across restrictive networks, add TURN credentials in the backend .env/config.
const turnUrl = import.meta.env.VITE_TURN_URL;
const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    ...(turnUrl ? [{
      urls: turnUrl,
      username: import.meta.env.VITE_TURN_USERNAME || "",
      credential: import.meta.env.VITE_TURN_CREDENTIAL || ""
    }] : [])
  ]
};

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

export default function CallPanel({ peer, callType, incomingOffer, initialCandidates = [], onClose }) {
  const localVideo = useRef(null);
  const remoteVideo = useRef(null);
  const remoteAudio = useRef(null);
  const pc = useRef(null);
  const localStream = useRef(null);
  const pendingCandidates = useRef([]);
  const closing = useRef(false);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(callType !== "video");
  const [speakerOn, setSpeakerOn] = useState(true);
  const [callStatus, setCallStatus] = useState(incomingOffer ? "Connecting…" : "Calling…");
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [remoteReady, setRemoteReady] = useState(false);
  const socket = getSocket();

  useEffect(() => {
    let mounted = true;
    let timer;
    let noAnswerTimer;
    pendingCandidates.current = [...initialCandidates];

    async function addPendingCandidates() {
      if (!pc.current?.remoteDescription) return;
      const candidates = [...pendingCandidates.current];
      pendingCandidates.current = [];
      for (const candidate of candidates) {
        try { await pc.current.addIceCandidate(candidate); } catch (err) { console.warn("ICE candidate skipped", err); }
      }
    }

    async function startCall() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera and microphone require HTTPS or localhost in your browser.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: callType === "video" ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } : false
        });
        if (!mounted) { stream.getTracks().forEach(track => track.stop()); return; }
        localStream.current = stream;
        if (localVideo.current) localVideo.current.srcObject = stream;

        const connection = new RTCPeerConnection(ICE_SERVERS);
        pc.current = connection;
        stream.getTracks().forEach(track => connection.addTrack(track, stream));

        connection.ontrack = event => {
          const remoteStream = event.streams?.[0];
          if (!remoteStream) return;
          if (remoteVideo.current) remoteVideo.current.srcObject = remoteStream;
          if (remoteAudio.current) remoteAudio.current.srcObject = callType === "audio" ? remoteStream : null;
          setRemoteReady(true);
        };

        connection.onicecandidate = event => {
          if (event.candidate) socket?.emit("call:ice-candidate", { to: peer.id, candidate: event.candidate });
        };
        connection.onconnectionstatechange = () => {
          if (!mounted) return;
          const state = connection.connectionState;
          if (state === "connected") setCallStatus("Connected");
          else if (state === "connecting") setCallStatus("Connecting…");
          else if (state === "disconnected") setCallStatus("Connection interrupted…");
          else if (state === "failed") setCallStatus("Connection failed. Check your network or TURN settings.");
          else if (state === "closed") setCallStatus("Call ended");
        };
        connection.oniceconnectionstatechange = () => {
          if (!mounted) return;
          if (connection.iceConnectionState === "failed") setCallStatus("Network connection failed");
        };

        if (incomingOffer) {
          await connection.setRemoteDescription(incomingOffer);
          await addPendingCandidates();
          const answer = await connection.createAnswer();
          await connection.setLocalDescription(answer);
          socket?.emit("call:answer", { to: peer.id, answer: connection.localDescription });
        } else {
          const offer = await connection.createOffer();
          await connection.setLocalDescription(offer);
          socket?.emit("call:offer", { to: peer.id, offer: connection.localDescription, callType });
        }
      } catch (err) {
        if (!mounted) return;
        setError(err.message || "Could not start the call. Check camera and microphone permissions.");
        setCallStatus("Unable to connect");
      }
    }

    const onAnswer = async ({ from, answer }) => {
      if (String(from) !== String(peer.id)) return;
      try {
        if (pc.current && !pc.current.currentRemoteDescription) {
          await pc.current.setRemoteDescription(answer);
          await addPendingCandidates();
        }
      } catch (err) { setError("Could not connect this call. Please try again."); }
    };
    const onCandidate = async ({ from, candidate }) => {
      if (String(from) !== String(peer.id) || !candidate || !mounted) return;
      if (!pc.current?.remoteDescription) pendingCandidates.current.push(candidate);
      else {
        try { await pc.current.addIceCandidate(candidate); } catch (err) { console.warn("ICE candidate skipped", err); }
      }
    };
    const onEnded = ({ from }) => { if (String(from) === String(peer.id) && mounted) onClose(pc.current?.connectionState === "connected" ? "completed" : "missed"); };

    socket?.on("call:answered", onAnswer);
    socket?.on("call:ice-candidate", onCandidate);
    socket?.on("call:ended", onEnded);
    socket?.on("call:rejected", onEnded);
    startCall();

    timer = window.setInterval(() => {
      if (pc.current?.connectionState === "connected") setDuration(value => value + 1);
    }, 1000);
    if (!incomingOffer) noAnswerTimer = window.setTimeout(() => {
      if (pc.current?.connectionState !== "connected" && mounted) {
        setCallStatus("No answer · Call ended");
        socket?.emit("call:end", { to: peer.id });
        onClose("missed");
      }
    }, 45000);

    return () => {
      mounted = false;
      window.clearInterval(timer);
      window.clearTimeout(noAnswerTimer);
      socket?.off("call:answered", onAnswer);
      socket?.off("call:ice-candidate", onCandidate);
      socket?.off("call:ended", onEnded);
      socket?.off("call:rejected", onEnded);
      pc.current?.close();
      localStream.current?.getTracks().forEach(track => track.stop());
      localStream.current = null;
    };
  }, []);

  function toggleMute() {
    const next = !muted;
    localStream.current?.getAudioTracks().forEach(track => { track.enabled = !next; });
    setMuted(next);
  }
  function toggleCamera() {
    const next = !cameraOff;
    localStream.current?.getVideoTracks().forEach(track => { track.enabled = !next; });
    setCameraOff(next);
  }
  function endCall() {
    if (closing.current) return;
    closing.current = true;
    const finalStatus = pc.current?.connectionState === "connected" ? "completed" : "cancelled";
    socket?.emit("call:end", { to: peer.id });
    onClose(finalStatus);
  }

  return (
    <div className="pinkchat-call-overlay" role="dialog" aria-modal="true" aria-label={`${callType} call with ${peer.name}`}>
      <div className="pinkchat-call-window">
        <header className="pinkchat-call-header">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-pink-500 to-fuchsia-600 text-lg font-black text-white">
              {(peer.name || "U").split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase()}
            </div>
            <div className="min-w-0"><h2 className="truncate font-bold text-white">{peer.name}</h2><p className="text-xs text-white/65">{callType === "video" ? "Video call" : "Voice call"} · {duration ? formatDuration(duration) : callStatus}</p></div>
          </div>
          <button onClick={endCall} aria-label="Close call" className="rounded-full p-2 text-white/70 hover:bg-white/10"><X size={20}/></button>
        </header>

        <div className={`pinkchat-call-stage ${callType === "audio" ? "pinkchat-audio-stage" : ""}`}>
          {callType === "video" ? (
            <>
              <video ref={remoteVideo} autoPlay playsInline className={`pinkchat-remote-video ${remoteReady ? "is-visible" : ""}`}/>
              {!remoteReady && <div className="pinkchat-call-wait"><div className="pinkchat-call-avatar">{(peer.name || "U")[0].toUpperCase()}</div><p className="mt-4 font-semibold">{callStatus}</p><p className="mt-1 text-xs text-white/50">Waiting for {peer.name} to join…</p></div>}
              <video ref={localVideo} autoPlay muted playsInline className="pinkchat-local-video"/>
              {cameraOff && <div className="absolute bottom-4 right-4 rounded-xl bg-black/65 px-3 py-2 text-xs text-white">Camera off</div>}
            </>
          ) : (
            <div className="pinkchat-call-wait"><div className="pinkchat-call-avatar">{(peer.name || "U")[0].toUpperCase()}</div><p className="mt-5 text-xl font-bold">{peer.name}</p><p className="mt-2 text-sm text-white/60">{callStatus}</p><p className="mt-2 text-xs text-white/45">{duration ? formatDuration(duration) : "Your call is being connected"}</p></div>
          )}
          <audio ref={remoteAudio} autoPlay playsInline />
          {error && <div className="absolute bottom-4 left-4 right-4 rounded-xl border border-rose-300/30 bg-rose-950/80 p-3 text-sm text-rose-100">{error}</div>}
        </div>

        <footer className="pinkchat-call-controls">
          <button onClick={toggleMute} className={`pinkchat-call-control ${muted ? "is-active" : ""}`} aria-label={muted ? "Unmute microphone" : "Mute microphone"}>{muted ? <MicOff/> : <Mic/>}<span>{muted ? "Unmute" : "Mute"}</span></button>
          {callType === "video" && <button onClick={toggleCamera} className={`pinkchat-call-control ${cameraOff ? "is-active" : ""}`} aria-label={cameraOff ? "Turn camera on" : "Turn camera off"}>{cameraOff ? <VideoOff/> : <Video/>}<span>{cameraOff ? "Camera on" : "Camera off"}</span></button>}
          <button onClick={() => { setSpeakerOn(value => !value); if (remoteAudio.current) remoteAudio.current.muted = speakerOn; if (remoteVideo.current) remoteVideo.current.muted = speakerOn; }} className={`pinkchat-call-control ${!speakerOn ? "is-active" : ""}`} aria-label="Toggle speaker">{speakerOn ? <Volume2/> : <VolumeX/>}<span>Speaker</span></button>
          <button onClick={endCall} className="pinkchat-call-end" aria-label="End call"><PhoneOff/><span>End call</span></button>
        </footer>
        <div className="pinkchat-call-footnote"><Signal size={13}/> Private peer-to-peer call · Use HTTPS and TURN for best connectivity</div>
      </div>
    </div>
  );
}

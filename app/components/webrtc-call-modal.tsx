"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";

type Signal = { kind: "offer" | "answer" | "ice" | "hangup" | "reject"; from: string; to: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit };
type Props = { conversationId: string; userId: string; peerId: string; peerName?: string; scope: "direct" | "bulk"; open: boolean; onClose: () => void };

export default function WebRTCCallModal({ conversationId, userId, peerId, peerName, scope, open, onClose }: Props) {
  const [incoming, setIncoming] = useState(false);
  const [active, setActive] = useState(false);
  const [status, setStatus] = useState("Ready to call");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [error, setError] = useState("");
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const channelRef = useRef<ReturnType<NonNullable<typeof supabase>["channel"]> | null>(null);
  const incomingOfferRef = useRef<RTCSessionDescriptionInit | undefined>(undefined);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const topic = "smp-call-" + scope + ":" + conversationId;

  const cleanup = useCallback(() => {
    pcRef.current?.close(); pcRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null;
    pendingIce.current = [];
    if (localVideo.current) localVideo.current.srcObject = null;
    if (remoteVideo.current) remoteVideo.current.srcObject = null;
    setActive(false); setIncoming(false); setMuted(false); setCameraOff(false);
  }, []);

  const send = useCallback(async (signal: Signal) => {
    if (!channelRef.current) return;
    await channelRef.current.send({ type: "broadcast", event: "call-signal", payload: signal });
  }, []);

  const getMedia = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { facingMode: "user" } });
    streamRef.current = stream;
    if (localVideo.current) localVideo.current.srcObject = stream;
    return stream;
  }, []);

  const makePeer = useCallback((stream: MediaStream) => {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun.cloudflare.com:3478" }] });
    pcRef.current = pc;
    stream.getTracks().forEach(track => pc.addTrack(track, stream));
    pc.ontrack = event => { if (remoteVideo.current) remoteVideo.current.srcObject = event.streams[0]; };
    pc.onicecandidate = event => { if (event.candidate) void send({ kind: "ice", from: userId, to: peerId, candidate: event.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") setStatus("Connected");
      if (pc.connectionState === "failed") setStatus("Connection failed — check network and try again");
      if (pc.connectionState === "disconnected") setStatus("Connection interrupted");
    };
    return pc;
  }, [peerId, send, userId]);

  const startCall = useCallback(async () => {
    try {
      setError(""); setStatus("Requesting camera and microphone…");
      const stream = await getMedia(); const pc = makePeer(stream);
      const offer = await pc.createOffer(); await pc.setLocalDescription(offer);
      await send({ kind: "offer", from: userId, to: peerId, description: offer });
      setActive(true); setStatus("Calling " + (peerName || "seller") + "…");
    } catch (e) { cleanup(); setError(e instanceof Error ? e.message : "Unable to start video call."); setStatus("Call not started"); }
  }, [cleanup, getMedia, makePeer, peerId, peerName, send, userId]);

  const acceptCall = useCallback(async () => {
    try {
      const stream = await getMedia(); const pc = makePeer(stream);
      const offer = incomingOfferRef.current;
      if (!offer) throw new Error("The caller ended the call. Ask them to call again.");
      await pc.setRemoteDescription(offer);
      for (const candidate of pendingIce.current) await pc.addIceCandidate(candidate);
      pendingIce.current = [];
      const answer = await pc.createAnswer(); await pc.setLocalDescription(answer);
      await send({ kind: "answer", from: userId, to: peerId, description: answer });
      setIncoming(false); setActive(true); setStatus("Connecting…");
    } catch (e) { cleanup(); setError(e instanceof Error ? e.message : "Unable to accept call."); }
  }, [cleanup, getMedia, makePeer, peerId, send, userId]);

  const endCall = useCallback(async () => {
    await send({ kind: "hangup", from: userId, to: peerId });
    cleanup(); onCloseRef.current();
  }, [cleanup, peerId, send, userId]);

  useEffect(() => {
    if (!supabase || !conversationId || !userId || !peerId) return;
    const channel = supabase.channel(topic, { config: { private: true } });
    channelRef.current = channel;
    channel.on("broadcast", { event: "call-signal" }, async ({ payload }: { payload: Signal }) => {
      if (!payload || payload.to !== userId || payload.from !== peerId) return;
      if (payload.kind === "offer") {
        incomingOfferRef.current = payload.description;
        setIncoming(true); setStatus("Incoming video call");
      } else if (payload.kind === "answer" && payload.description && pcRef.current) {
        await pcRef.current.setRemoteDescription(payload.description);
        for (const candidate of pendingIce.current) await pcRef.current.addIceCandidate(candidate);
        pendingIce.current = []; setStatus("Connecting…");
      } else if (payload.kind === "ice" && payload.candidate) {
        if (pcRef.current?.remoteDescription) await pcRef.current.addIceCandidate(payload.candidate);
        else pendingIce.current.push(payload.candidate);
      } else if (payload.kind === "hangup" || payload.kind === "reject") {
        cleanup(); setStatus("Call ended");
      }
    }).subscribe();
    return () => { cleanup(); channelRef.current = null; void supabase?.removeChannel(channel); };
  }, [cleanup, conversationId, peerId, topic, userId]);

  useEffect(() => { if (!open && !incoming && !active) return; }, [open, incoming, active]);
  if (!open && !incoming && !active) return null;

  return <div role="dialog" aria-modal="true" aria-label="SOLE MARKET PH video call" style={{ position: "fixed", inset: 0, zIndex: 10000, background: "#07111f", color: "white", display: "flex", flexDirection: "column", padding: "max(12px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom))" }}>
    <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "8px 2px 14px" }}><div><b>SOLE MARKET PH · Video Call</b><small style={{ display: "block", color: "#bfdbfe", marginTop: 3 }}>{status}</small></div><button type="button" onClick={() => void endCall()} style={{ border: 0, borderRadius: 10, padding: "10px 14px", background: "#dc2626", color: "white", fontWeight: 800 }}>End call</button></header>
    {incoming && !active ? <section style={{ margin: "auto", textAlign: "center", padding: 24 }}><div style={{ fontSize: 46 }}>📹</div><h2>Incoming video call</h2><p>{peerName || "Your chat contact"} is calling you.</p><button type="button" onClick={() => void acceptCall()} style={{ border: 0, borderRadius: 12, padding: "13px 24px", background: "#16a34a", color: "white", fontWeight: 900 }}>Accept call</button><button type="button" onClick={() => { void send({ kind: "reject", from: userId, to: peerId }); cleanup(); onCloseRef.current(); }} style={{ marginLeft: 8, border: 0, borderRadius: 12, padding: "13px 20px", background: "#dc2626", color: "white", fontWeight: 900 }}>Decline</button></section> : <><div style={{ position: "relative", flex: 1, minHeight: 0, background: "#111827", borderRadius: 16, overflow: "hidden" }}><video ref={remoteVideo} autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} /><video ref={localVideo} autoPlay muted playsInline style={{ position: "absolute", right: 12, bottom: 12, width: "clamp(100px,25vw,190px)", aspectRatio: "3/4", objectFit: "cover", background: "#334155", borderRadius: 12, border: "2px solid #fff" }} />{!active && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#cbd5e1" }}>{error || "Ready when you are"}</div>}</div>{error && <p role="alert" style={{ color: "#fecaca", textAlign: "center" }}>{error}</p>}<div style={{ display: "flex", justifyContent: "center", gap: 10, padding: 14 }}><button type="button" onClick={() => { const track = streamRef.current?.getAudioTracks()[0]; if (track) track.enabled = muted; setMuted(!muted); }} style={{ padding: "12px 16px", border: 0, borderRadius: 12, background: muted ? "#475569" : "#1e40af", color: "white", fontWeight: 800 }}>{muted ? "Unmute" : "Mute"}</button><button type="button" onClick={() => { const track = streamRef.current?.getVideoTracks()[0]; if (track) track.enabled = cameraOff; setCameraOff(!cameraOff); }} style={{ padding: "12px 16px", border: 0, borderRadius: 12, background: cameraOff ? "#475569" : "#1e40af", color: "white", fontWeight: 800 }}>{cameraOff ? "Camera on" : "Camera off"}</button>{!active && <button type="button" onClick={() => void startCall()} style={{ padding: "12px 16px", border: 0, borderRadius: 12, background: "#16a34a", color: "white", fontWeight: 900 }}>Start call</button>}</div></>}
  </div>;
}

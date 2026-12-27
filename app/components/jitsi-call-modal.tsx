"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    JitsiMeetExternalAPI?: new (domain: string, options: Record<string, unknown>) => {
      dispose: () => void;
      addEventListener?: (event: string, handler: () => void) => void;
    };
  }
}

export default function JitsiCallModal({ roomName, displayName, onClose }: { roomName: string; displayName?: string; onClose: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<{ dispose: () => void; addEventListener?: (event: string, handler: () => void) => void } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [status, setStatus] = useState("Connecting to video call…");

  useEffect(() => {
    let cancelled = false;
    const start = () => {
      if (cancelled || !mountRef.current || !window.JitsiMeetExternalAPI) return;
      apiRef.current?.dispose();
      apiRef.current = new window.JitsiMeetExternalAPI("meet.jit.si", {
        roomName,
        parentNode: mountRef.current,
        width: "100%",
        height: "100%",
        userInfo: { displayName: displayName || "SOLE MARKET PH Member" },
        configOverwrite: { prejoinConfig: { enabled: false }, welcomePage: { disabled: true }, disableDeepLinking: true, startWithAudioMuted: false, startWithVideoMuted: false },
        interfaceConfigOverwrite: { MOBILE_APP_PROMO: false, SHOW_JITSI_WATERMARK: false, SHOW_BRAND_WATERMARK: false, SHOW_POWERED_BY: false }
      });
      apiRef.current.addEventListener?.("videoConferenceJoined", () => setStatus("You're in the call"));
      apiRef.current.addEventListener?.("readyToClose", () => onCloseRef.current());
    };

    if (window.JitsiMeetExternalAPI) start();
    else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-smp-jitsi="true"]');
      const script = existing || document.createElement("script");
      if (!existing) {
        script.src = "https://meet.jit.si/external_api.js";
        script.async = true;
        script.dataset.smpJitsi = "true";
        document.body.appendChild(script);
      }
      script.addEventListener("load", start, { once: true });
      script.addEventListener("error", () => setStatus("Unable to load the video call. Please try again."), { once: true });
    }

    return () => {
      cancelled = true;
      apiRef.current?.dispose();
      apiRef.current = null;
    };
  }, [roomName, displayName]);

  return <div role="dialog" aria-modal="true" aria-label="SOLE MARKET PH video call" style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(3,7,18,.92)", display: "flex", flexDirection: "column", padding: "max(8px, env(safe-area-inset-top)) 8px max(8px, env(safe-area-inset-bottom))" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, color: "#fff", padding: "8px 6px 12px" }}>
      <div><strong style={{ display: "block" }}>SOLE MARKET PH · Video Call</strong><small style={{ color: "#cbd5e1" }}>{status}</small></div>
      <button type="button" onClick={onClose} style={{ border: 0, borderRadius: 10, background: "#fff", color: "#111827", padding: "10px 15px", fontWeight: 800 }}>End call ✕</button>
    </div>
    <div ref={mountRef} style={{ flex: 1, minHeight: 0, overflow: "hidden", borderRadius: 14, background: "#111827" }} />
  </div>;
}

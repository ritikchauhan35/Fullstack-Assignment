// frontend/src/App.jsx
import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import VideoPlayer from "./component/VideoPlayer";
import Overlays from "./component/OverLays";

/**
 * App - main frontend
 * - Loads default/persisted HLS stream from backend GET /api/settings
 * - Allows user to paste an HLS (.m3u8) URL and persist via POST /api/settings
 * - Renders VideoPlayer and Overlays inside the same relative container so overlays sit on the video
 */

export default function App() {
  const [streamUrl, setStreamUrl] = useState("");
  const [defaultStream, setDefaultStream] = useState("");
  const [customUrl, setCustomUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const videoRef = useRef(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError(null);

    axios.get("http://localhost:5000/api/settings")
      .then(res => {
        if (!mounted) return;
        const url = res.data?.stream?.url;
        if (url) {
          setStreamUrl(url);
          setDefaultStream(url);
        } else {
          setError("No stream URL returned by backend.");
        }
      })
      .catch(err => {
        console.error("Failed to fetch settings:", err);
        if (!mounted) return;
        setError("Could not load stream settings from backend.");
      })
      .finally(() => { if (mounted) setLoading(false); });

    return () => { mounted = false; };
  }, []);

  // Persist the HLS URL in backend and use it
  const handlePlayCustom = async () => {
    if (!customUrl || customUrl.trim() === "") return;
    const trimmed = customUrl.trim();
    try {
      await axios.post("http://localhost:5000/api/settings", { hlsUrl: trimmed });
      setStreamUrl(trimmed);
      setError(null);
    } catch (err) {
      console.error("Failed to save stream to backend:", err);
      setError("Failed to update stream on backend.");
    }
  };

  const handleReset = () => {
    setStreamUrl(defaultStream);
    setCustomUrl("");
    // Note: we do not remove persisted user_stream.json here to keep demo simple.
  };

  return (
    <div style={{ padding: 20, fontFamily: "Inter, Roboto, sans-serif", color: "#111" }}>
      <h1 style={{ textAlign: "center", marginBottom: 12 }}>RTSP Overlay Demo</h1>

      <div style={{ maxWidth: 980, margin: "0 auto 16px", textAlign: "center" }}>
        <div style={{ marginBottom: 8 }}>
          <input
            type="text"
            placeholder="Paste HLS URL (.m3u8) here (or use default stream)"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            style={{
              width: 520,
              maxWidth: "80%",
              padding: "8px 10px",
              borderRadius: 6,
              border: "1px solid #ddd",
              marginRight: 8
            }}
          />
          <button onClick={handlePlayCustom} style={{ padding: "8px 12px", borderRadius: 6, cursor: "pointer" }}>
            Play
          </button>
          <button onClick={handleReset} style={{ padding: "8px 12px", marginLeft: 8, borderRadius: 6, cursor: "pointer" }}>
            Reset
          </button>
        </div>

        {loading && <div style={{ color: "#666" }}>Loading settings…</div>}
        {error && <div style={{ color: "#b00020", marginTop: 6 }}>{error}</div>}
      </div>

      {/* Video + overlays container */}
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <div style={{ position: "relative", width: "100%", background: "#000", borderRadius: 8, overflow: "hidden" }}>
          {/* Video player */}
          <VideoPlayer ref={videoRef} src={streamUrl} autoplay={false} defaultVolume={0.7} />

          {/* Overlay layer fills the video area; Overlays expects to render absolute-positioned items */}
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            {/* pointerEvents none on the wrapper so the video controls work — Overlays itself enables pointer events for its controls/buttons */}
            <Overlays />
          </div>
        </div>

        {/* Helpful note */}
        <div style={{ marginTop: 10, color: "#666", fontSize: 13, textAlign: "center" }}>
          Tip: use an HLS (.m3u8) URL for playback. If you have an RTSP source, convert to HLS using a hosted service and paste the .m3u8 link here.
        </div>
      </div>
    </div>
  );
}

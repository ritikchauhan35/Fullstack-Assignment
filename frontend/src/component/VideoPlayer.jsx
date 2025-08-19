// frontend/src/components/VideoPlayer.jsx
import React, { useEffect, useRef, useImperativeHandle, forwardRef } from "react";
import Hls from "hls.js";

/**
 * VideoPlayer
 * - Supports HLS (.m3u8) via hls.js when available.
 * - Falls back to direct video.src for browser-supported sources (mp4, etc).
 * - Forwards the internal <video> ref to parent via forwardRef.
 *
 * Props:
 *  - src: string (HLS .m3u8 URL or other playable URL)
 *  - autoplay: boolean
 *  - defaultVolume: number (0.0 - 1.0)
 */
const VideoPlayer = forwardRef(({ src, autoplay = false, defaultVolume = 0.7 }, ref) => {
  const videoRef = useRef(null);

  // Expose the underlying video element to parent via ref
  useImperativeHandle(ref, () => videoRef.current, [videoRef]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    let hlsInstance = null;

    // Helper to safely attempt play (avoid unhandled promise)
    const tryPlay = () => {
      try {
        const playPromise = video.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => { /* ignore autoplay block */ });
        }
      } catch (e) {
        // ignore
      }
    };

    // If source looks like HLS and hls.js is supported, use it
    if (src && Hls.isSupported() && src.split("?")[0].endsWith(".m3u8")) {
      hlsInstance = new Hls();
      hlsInstance.loadSource(src);
      hlsInstance.attachMedia(video);
      hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
        if (autoplay) tryPlay();
      });
    } else {
      // Fallback: set src directly (for mp4 or browser-playable URLs)
      if (video.src !== src) {
        video.src = src || "";
      }
      if (autoplay && src) tryPlay();
    }

    return () => {
      // cleanup hls instance
      if (hlsInstance) {
        try {
          hlsInstance.destroy();
        } catch (e) {
          // ignore
        }
        hlsInstance = null;
      }
      // stop and release video src
      try {
        video.pause();
      } catch (e) {}
      try {
        video.removeAttribute("src");
        video.load();
      } catch (e) {}
    };
  }, [src, autoplay]);

  useEffect(() => {
    if (videoRef.current) {
      try {
        const vol = Number(defaultVolume);
        if (!Number.isNaN(vol)) videoRef.current.volume = vol;
      } catch (e) {
        // ignore
      }
    }
  }, [defaultVolume]);

  return (
    <div style={{ width: "100%", display: "block" }}>
      <video
        ref={videoRef}
        controls
        playsInline
        style={{ width: "100%", height: "auto", background: "#000", display: "block" }}
      />
    </div>
  );
});

export default VideoPlayer;

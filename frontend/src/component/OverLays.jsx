// frontend/src/components/Overlays.jsx
import React, { useEffect, useState } from "react";
import axios from "axios";

/**
 * Overlays component
 *
 * - Fetches overlays from backend (GET /api/overlays)
 * - Creates overlays (POST /api/overlays)
 * - Updates overlays (PUT /api/overlays/:id)
 * - Deletes overlays (DELETE /api/overlays/:id)
 *
 * Notes:
 * - This component expects to be rendered inside a container with `position: relative`
 *   that is the same container as the <VideoPlayer /> so overlays sit on top of the video.
 * - Uses absolute % coordinates (x, y) relative to that container.
 * - Buttons inside overlay use pointerEvents: "auto" so they remain clickable while overlays
 *   themselves are visually non-interactive by default.
 */

const API_BASE = "http://localhost:5000/api";

export default function Overlays() {
  const [overlays, setOverlays] = useState([]);
  const [text, setText] = useState("");
  const [xPos, setXPos] = useState(10);
  const [yPos, setYPos] = useState(10);
  const [fontSize, setFontSize] = useState(20);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Load overlays from backend
  useEffect(() => {
    let mounted = true;
    setLoading(true);
    axios.get(`${API_BASE}/overlays`)
      .then(res => {
        if (!mounted) return;
        setOverlays(Array.isArray(res.data) ? res.data : []);
      })
      .catch(err => {
        if (!mounted) return;
        console.error("Failed to load overlays:", err);
        setError("Failed to load overlays from backend.");
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    return () => { mounted = false; };
  }, []);

  // Create or update overlay
  const handleSave = async () => {
    if (!text || text.trim() === "") return;
    const payload = { text: text.trim(), x: Number(xPos) || 0, y: Number(yPos) || 0, fontSize: Number(fontSize) || 16 };

    try {
      if (editingId) {
        // update
        const res = await axios.put(`${API_BASE}/overlays/${editingId}`, payload);
        setOverlays(prev => prev.map(o => (o.id === editingId ? res.data : o)));
        setEditingId(null);
      } else {
        // create
        const res = await axios.post(`${API_BASE}/overlays`, payload);
        setOverlays(prev => [...prev, res.data]);
      }
      // reset inputs
      setText("");
      setXPos(10);
      setYPos(10);
      setFontSize(20);
      setError(null);
    } catch (err) {
      console.error("Failed to save overlay:", err);
      setError("Failed to save overlay (check backend).");
    }
  };

  const startEdit = (ov) => {
    setEditingId(ov.id);
    setText(ov.text || "");
    setXPos(Number(ov.x) || 0);
    setYPos(Number(ov.y) || 0);
    setFontSize(Number(ov.fontSize) || 16);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setText("");
    setXPos(10);
    setYPos(10);
    setFontSize(20);
    setError(null);
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_BASE}/overlays/${id}`);
      setOverlays(prev => prev.filter(o => o.id !== id));
      if (editingId === id) cancelEdit();
    } catch (err) {
      console.error("Delete failed:", err);
      setError("Failed to delete overlay.");
    }
  };

  // Small helpers to clamp values to reasonable ranges
  const clampPercent = (v) => {
    const n = Number(v);
    if (Number.isNaN(n)) return 0;
    return Math.max(0, Math.min(100, n));
  };
  const clampFont = (v) => {
    const n = Number(v);
    if (Number.isNaN(n)) return 16;
    return Math.max(8, Math.min(200, n));
  };

  return (
    <div style={{ width: "100%", color: "#fff", fontFamily: "sans-serif" }}>
      {/* Controls */}
      <div style={{
        display: "flex",
        gap: 8,
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        margin: "10px 0",
        pointerEvents: "auto"
      }}>
        <input
          type="text"
          placeholder="Overlay text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{ padding: 6, minWidth: 200 }}
        />

        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          X%
          <input
            type="number"
            value={xPos}
            onChange={(e) => setXPos(clampPercent(e.target.value))}
            style={{ width: 70, padding: 6 }}
          />
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          Y%
          <input
            type="number"
            value={yPos}
            onChange={(e) => setYPos(clampPercent(e.target.value))}
            style={{ width: 70, padding: 6 }}
          />
        </label>

        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
          Font
          <input
            type="number"
            value={fontSize}
            onChange={(e) => setFontSize(clampFont(e.target.value))}
            style={{ width: 90, padding: 6 }}
          />
        </label>

        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={handleSave} style={{ padding: "6px 10px", cursor: "pointer" }}>
            {editingId ? "Update" : "Add"}
          </button>
          {editingId ? (
            <button onClick={cancelEdit} style={{ padding: "6px 10px", cursor: "pointer" }}>
              Cancel
            </button>
          ) : null}
        </div>
      </div>

      {/* Error / Loading */}
      <div style={{ textAlign: "center", marginBottom: 6 }}>
        {loading && <span style={{ color: "#ddd" }}>Loading overlays…</span>}
        {error && <span style={{ color: "#f88" }}>{error}</span>}
      </div>

      {/* Render overlays absolutely positioned (these elements will be placed on top of video
          when this component is inside a relative container over the video) */}
      {overlays.map((o) => {
        const left = `${clampPercent(o.x)}%`;
        const top = `${clampPercent(o.y)}%`;
        const size = `${clampFont(o.fontSize)}px`;

        return (
          <div
            key={o.id}
            style={{
              position: "absolute",
              left,
              top,
              transform: "translate(-50%, -50%)",
              fontSize: size,
              color: "white",
              textShadow: "1px 1px 4px rgba(0,0,0,0.9)",
              pointerEvents: "none", // avoid blocking video controls, buttons inside override this
              whiteSpace: "nowrap",
              display: "flex",
              alignItems: "center",
              gap: 8,
              zIndex: 50,
            }}
          >
            <div style={{ pointerEvents: "none" }}>{o.text}</div>

            {/* Buttons for edit/delete; these need pointerEvents auto to be clickable */}
            <div style={{ display: "inline-flex", gap: 6, pointerEvents: "auto" }}>
              <button
                onClick={() => startEdit(o)}
                style={{
                  cursor: "pointer",
                  padding: "4px 6px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "none",
                  background: "rgba(0,0,0,0.5)",
                  color: "white"
                }}
              >
                Edit
              </button>

              <button
                onClick={() => handleDelete(o.id)}
                style={{
                  cursor: "pointer",
                  padding: "4px 6px",
                  fontSize: 12,
                  borderRadius: 4,
                  border: "none",
                  background: "rgba(255,0,0,0.75)",
                  color: "white"
                }}
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}

      {/* Fallback note when no overlays */}
      {!loading && overlays.length === 0 && (
        <div style={{ textAlign: "center", color: "#ccc", marginTop: 8 }}>
          No overlays yet — add one above.
        </div>
      )}
    </div>
  );
}

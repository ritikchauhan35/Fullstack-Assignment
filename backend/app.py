#!/usr/bin/env python3
"""
backend/app.py

Flask backend for RTSP → HLS demo app.


API endpoints (same as before):
- GET /api/settings
- POST /api/settings
- GET /api/overlays
- POST /api/overlays
- PUT /api/overlays/<id>
- DELETE /api/overlays/<id>
"""
import os
import json
import uuid
import logging
from flask import Flask, request, jsonify, make_response
from dotenv import load_dotenv

# Try to import pymongo (optional). If not present, we'll fall back to file mode.
try:
    from pymongo import MongoClient
    from pymongo.errors import PyMongoError
    PY_MONGO_AVAILABLE = True
except Exception:
    PY_MONGO_AVAILABLE = False

load_dotenv()

app = Flask(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

# Default HLS stream (fallback)
STREAM_URL = os.getenv("STREAM_URL") or "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OVERLAYS_FILE = os.path.join(BASE_DIR, "overlays.json")
USER_STREAM_FILE = os.path.join(BASE_DIR, "user_stream.json")

# MongoDB connection variables
MONGODB_URI = os.getenv("MONGODB_URI", "").strip()
MONGODB_DB = os.getenv("MONGODB_DB", "").strip()  # optional; if empty we'll try to infer from URI or use default

# If MongoDB URI present but pymongo missing, warn user
if MONGODB_URI and not PY_MONGO_AVAILABLE:
    app.logger.warning("MONGODB_URI is set but pymongo is not installed. Install pymongo and dnspython to use MongoDB.")

# Initialize MongoDB client if configured and pymongo available
mongo_client = None
mongo_db = None
use_mongo = False

if MONGODB_URI and PY_MONGO_AVAILABLE:
    try:
        mongo_client = MongoClient(MONGODB_URI, serverSelectionTimeoutMS=5000)
        # Try to get a database:
        if MONGODB_DB:
            mongo_db = mongo_client[MONGODB_DB]
        else:
            # Attempt to get default DB from URI
            try:
                mongo_db = mongo_client.get_default_database()
            except Exception:
                # Fallback DB name
                mongo_db = mongo_client["rtsp_overlay_db"]
        # Test connection
        mongo_client.admin.command("ping")
        use_mongo = True
        app.logger.info("Connected to MongoDB (using DB: %s)", mongo_db.name)
    except Exception as e:
        app.logger.warning("Failed to connect to MongoDB at MONGODB_URI: %s\nFalling back to JSON files. Error: %s", MONGODB_URI, e)
        mongo_client = None
        mongo_db = None
        use_mongo = False

# Helper: file-based persistence (fallback)
def load_json_file(path, default):
    try:
        if not os.path.exists(path):
            return default
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception as e:
        app.logger.warning("load_json_file error for %s: %s", path, e)
        return default

def save_json_file(path, data):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

# Helper: Mongo-backed operations
def mongo_list_overlays():
    try:
        coll = mongo_db.get_collection("overlays")
        docs = list(coll.find({}, {"_id": 0}))
        return docs
    except PyMongoError as e:
        app.logger.error("mongo_list_overlays error: %s", e)
        return []

def mongo_create_overlay(obj):
    try:
        coll = mongo_db.get_collection("overlays")
        coll.insert_one(obj)
        return obj
    except PyMongoError as e:
        app.logger.error("mongo_create_overlay error: %s", e)
        raise

def mongo_update_overlay(oid, data):
    try:
        coll = mongo_db.get_collection("overlays")
        result = coll.find_one_and_update({"id": oid}, {"$set": data}, return_document=True)
        return result
    except PyMongoError as e:
        app.logger.error("mongo_update_overlay error: %s", e)
        return None

def mongo_delete_overlay(oid):
    try:
        coll = mongo_db.get_collection("overlays")
        result = coll.delete_one({"id": oid})
        return result.deleted_count > 0
    except PyMongoError as e:
        app.logger.error("mongo_delete_overlay error: %s", e)
        return False

def mongo_get_stream():
    try:
        coll = mongo_db.get_collection("settings")
        doc = coll.find_one({"key": "user_stream"}, {"_id": 0})
        return doc.get("hlsUrl") if doc else None
    except PyMongoError as e:
        app.logger.error("mongo_get_stream error: %s", e)
        return None

def mongo_set_stream(hlsUrl):
    try:
        coll = mongo_db.get_collection("settings")
        coll.update_one({"key": "user_stream"}, {"$set": {"hlsUrl": hlsUrl}}, upsert=True)
        return True
    except PyMongoError as e:
        app.logger.error("mongo_set_stream error: %s", e)
        return False

# --- CORS headers for demo purposes ---
@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, X-Requested-With"
    response.headers["Access-Control-Max-Age"] = "3600"
    return response

@app.route("/api/<path:anypath>", methods=["OPTIONS"])
def handle_options(anypath):
    resp = make_response("", 200)
    return resp

# --- Settings endpoints (use MongoDB if available, else file) ---
@app.route("/api/settings", methods=["GET"])
def get_settings():
    # Try Mongo first
    if use_mongo:
        try:
            stream_url = mongo_get_stream() or STREAM_url_fallback()
        except Exception:
            stream_url = STREAM_url_fallback()
    else:
        stream_url = load_json_file(USER_STREAM_FILE, {}).get("hlsUrl") or STREAM_url_fallback()

    app.logger.info("GET /api/settings -> %s", stream_url)
    settings = {
        "streamId": "demo",
        "player": {"autoplay": False, "defaultVolume": 0.7, "controls": True},
        "stream": {"url": stream_url}
    }
    return jsonify(settings), 200

def STREAM_url_fallback():
    return STREAM_URL

@app.route("/api/settings", methods=["POST"])
def set_user_stream():
    data = request.get_json(force=True, silent=True) or {}
    hls_url = data.get("hlsUrl")
    if not hls_url:
        return jsonify({"error": "Missing hlsUrl in request body"}), 400

    if use_mongo:
        ok = mongo_set_stream(hls_url)
        if not ok:
            return jsonify({"error": "Failed to save stream to MongoDB"}), 500
    else:
        save_json_file(USER_STREAM_FILE, {"hlsUrl": hls_url})

    app.logger.info("POST /api/settings set hlsUrl -> %s", hls_url)
    return jsonify({"message": "User stream updated", "streamUrl": hls_url}), 200

# --- Overlay CRUD (Mongo or file) ---
@app.route("/api/overlays", methods=["GET"])
def list_overlays():
    if use_mongo:
        overlays = mongo_list_overlays()
    else:
        overlays = load_json_file(OVERLAYS_FILE, [])
    app.logger.info("GET /api/overlays -> %d items", len(overlays))
    return jsonify(overlays), 200

@app.route("/api/overlays", methods=["POST"])
def create_overlay():
    data = request.get_json(force=True, silent=True) or {}
    ov = {
        "id": str(uuid.uuid4()),
        "text": data.get("text", ""),
        "x": data.get("x", 10),
        "y": data.get("y", 10),
        "fontSize": data.get("fontSize", 20)
    }

    if use_mongo:
        try:
            mongo_create_overlay(ov)
        except Exception:
            return jsonify({"error": "Failed to create overlay in MongoDB"}), 500
    else:
        overlays = load_json_file(OVERLAYS_FILE, [])
        overlays.append(ov)
        save_json_file(OVERLAYS_FILE, overlays)

    app.logger.info("POST /api/overlays created %s", ov["id"])
    return jsonify(ov), 201

@app.route("/api/overlays/<overlay_id>", methods=["PUT"])
def update_overlay(overlay_id):
    data = request.get_json(force=True, silent=True) or {}
    update_data = {
        "text": data.get("text"),
        "x": data.get("x"),
        "y": data.get("y"),
        "fontSize": data.get("fontSize")
    }
    # remove keys with None to allow partial updates
    update_data = {k: v for k, v in update_data.items() if v is not None}

    if use_mongo:
        result = mongo_update_overlay(overlay_id, update_data)
        if not result:
            return jsonify({"error": "Overlay not found or update failed"}), 404
        return jsonify(result), 200
    else:
        overlays = load_json_file(OVERLAYS_FILE, [])
        for i, o in enumerate(overlays):
            if o.get("id") == overlay_id:
                overlays[i].update(update_data)
                save_json_file(OVERLAYS_FILE, overlays)
                app.logger.info("PUT /api/overlays/%s updated (file mode)", overlay_id)
                return jsonify(overlays[i]), 200
        return jsonify({"error": "Overlay not found"}), 404

@app.route("/api/overlays/<overlay_id>", methods=["DELETE"])
def delete_overlay(overlay_id):
    if use_mongo:
        ok = mongo_delete_overlay(overlay_id)
        if not ok:
            return jsonify({"error": "Overlay not found"}), 404
        app.logger.info("DELETE /api/overlays/%s deleted (mongo)", overlay_id)
        return jsonify({"message": "Overlay deleted"}), 200
    else:
        overlays = load_json_file(OVERLAYS_FILE, [])
        new_overlays = [o for o in overlays if o.get("id") != overlay_id]
        if len(new_overlays) == len(overlays):
            return jsonify({"error": "Overlay not found"}), 404
        save_json_file(OVERLAYS_FILE, new_overlays)
        app.logger.info("DELETE /api/overlays/%s deleted (file mode)", overlay_id)
        return jsonify({"message": "Overlay deleted"}), 200

@app.route("/", methods=["GET"])
def index():
    return "<html><body><h3>Backend running</h3></body></html>", 200

if __name__ == "__main__":
    # Ensure files exist in file mode (harmless if using Mongo)
    if not os.path.exists(OVERLAYS_FILE):
        save_json_file(OVERLAYS_FILE, [])
    if not os.path.exists(USER_STREAM_FILE):
        save_json_file(USER_STREAM_FILE, {})

    app.logger.info("Starting backend on http://0.0.0.0:5000 (use_mongo=%s)", use_mongo)
    app.run(host="0.0.0.0", port=5000, debug=True)

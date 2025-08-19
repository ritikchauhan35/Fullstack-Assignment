# Video Overlay Web Application

## Overview

This project is a **Video Overlay Management Web Application**. It allows users to embed a live/recorded video stream on the landing page and manage overlays (such as text banners, labels, or notes) through a CRUD (Create, Read, Update, Delete) API integrated with MongoDB Atlas.

The project is built with:

* **Frontend**: React (Vite + JSX + TailwindCSS)
* **Backend**: Flask (Python)
* **Database**: MongoDB Atlas (cloud-based)

---

## Features

* 🎥 **Landing Page** with video player (stream URL from `.env`)
* 📝 **Overlay Management**:

  * Create overlays
  * View overlays
  * Update overlays
  * Delete overlays
* 🌐 **MongoDB Atlas** for storing overlays
* ⚡ **Fast Local Development** with Vite and Flask

---

## Setup Instructions

### 1. Clone the Repository

```bash
 git clone <repo-url>
 cd project-directory
```

### 2. Environment Variables

Create a `.env` file with:

```env
MONGO_URI=your_mongodb_atlas_uri
STREAM_URL=https://rtsp.me/embed/your-stream-code/
```

### 3. Backend Setup (Flask)

```bash
cd backend
pip install -r requirements.txt
python app.py
```

The Flask server runs on `http://localhost:5000`

### 4. Frontend Setup (React)

```bash
cd frontend
npm install
npm run dev
```

The React app runs on `http://localhost:5173`

⚠️ Ensure both frontend and backend are running simultaneously.

---

## API Documentation

Base URL: `http://localhost:5000/api/overlays`

### **1. Get All Overlays**

**Endpoint:** `GET /api/overlays`

**Description:** Fetch all overlays from MongoDB.

**Response:**

```json
[
  {
    "_id": "64f8c2...",
    "title": "Breaking News",
    "position": "top-left",
    "color": "red"
  }
]
```

---

### **2. Get Overlay by ID**

**Endpoint:** `GET /api/overlays/<id>`

**Description:** Fetch a single overlay by its unique ID.

**Response:**

```json
{
  "_id": "64f8c2...",
  "title": "Breaking News",
  "position": "top-left",
  "color": "red"
}
```

---

### **3. Create Overlay**

**Endpoint:** `POST /api/overlays`

**Request Body:**

```json
{
  "title": "New Banner",
  "position": "bottom-right",
  "color": "blue"
}
```

**Response:**

```json
{
  "message": "Overlay created successfully",
  "id": "64f8c2..."
}
```

---

### **4. Update Overlay**

**Endpoint:** `PUT /api/overlays/<id>`

**Request Body:**

```json
{
  "title": "Updated Banner",
  "position": "center",
  "color": "green"
}
```

**Response:**

```json
{
  "message": "Overlay updated successfully"
}
```

---

### **5. Delete Overlay**

**Endpoint:** `DELETE /api/overlays/<id>`

**Response:**

```json
{
  "message": "Overlay deleted successfully"
}
```

---

## Known Issues / Missing Parts

* ❌ **CORS issue**: Frontend requests may be blocked if CORS isn’t configured in Flask.
* ❌ **Video stream not playing**: Ensure the `STREAM_URL` is a valid embeddable link.
* ❌ **Error handling** is minimal — better validation and status codes needed.
* ❌ **UI improvements**: Overlay placement is basic and lacks drag-and-drop positioning.

---

## Future Improvements

* ✅ Fix CORS with Flask-CORS
* ✅ Add authentication for overlay management
* ✅ Enable drag-to-position overlays
* ✅ Enhance UI for professional look

---

## Author

Developed as part of an **Assignment Project** demonstrating full-stack development using React, Flask, and MongoDB Atlas.

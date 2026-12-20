# PinkChat — Full-Stack Messaging App

A pink, responsive WhatsApp-style starter application built with React, Tailwind CSS, Express, MongoDB, Socket.IO and WebRTC signaling. It is designed as an editable learning project, not as a production-certified WhatsApp clone.

## Features included

### Account and profile
- Register and login with hashed passwords (bcrypt) and JWT authentication
- Edit display name, bio and profile picture URL
- Reset profile details without deleting the account or chat history
- Search registered contacts by name/email
- Online/offline presence

### Chats
- Real-time one-to-one messages and group messages
- Create groups and select members
- Typing indicators and read receipts
- Send image attachments (local upload folder)
- Reply to messages, edit your own messages, delete your own messages for everyone
- React to messages with heart/laugh emojis
- Search within the open conversation
- Favorite, mute and archive chats (saved in this browser)
- Per-conversation wallpaper selection

### Status
- Publish text or image-URL status updates
- Status updates expire after 24 hours (MongoDB TTL cleanup)
- View status updates and record viewers
- Delete your own status

### Personalization and calls
- Light/dark appearance
- Pink, purple, blue and mint app accent palettes
- Pink, purple, blue, mint, sunset and night chat wallpapers
- Voice/video calling panel with responsive full-screen mobile layout
- Incoming call accept/decline with caller name
- Microphone mute, camera on/off, speaker toggle, call timer and connection status
- Early ICE candidate buffering to reduce missed call setup messages
- Recent call list saved in the current browser

## Requirements
- Node.js 20 or newer
- MongoDB local installation or MongoDB Atlas database
- Two registered accounts/browser sessions to test messaging
- Camera/microphone permission and HTTPS (or localhost) for calls

## Setup on Windows / VS Code

### 1. Extract the ZIP
Extract `PinkChat_Responsive_Updated.zip` to a folder you can find easily, then open the `PinkChat` folder in VS Code.

### 2. Configure and start backend
Open a terminal in VS Code:

```bash
cd backend
npm install
```

Copy `.env.example` to a new file named `.env`. Update the MongoDB URI and JWT secret:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/pinkchat
JWT_SECRET=put_a_long_random_secret_here
CLIENT_URL=http://localhost:5173
```

Make sure MongoDB is running, then start the backend:

```bash
npm run dev
```

Backend health check: `http://localhost:5000/api/health`

### 3. Start frontend
Open a second VS Code terminal:

```bash
cd frontend
npm install
```

Copy `frontend/.env.example` to `frontend/.env` (the default API address is already suitable for local development), then run:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser. Register two accounts in separate browser sessions to test real-time chat.
If Vite uses another port because `5173` is busy, local `localhost` and `127.0.0.1` ports are also allowed by the backend. For deployment, set `CLIENT_URL` to the exact frontend origin (multiple origins can be comma-separated).

## Important notes

- Favorites, archived chats, muted chats, app theme and selected wallpapers are stored in the current browser's localStorage. They do not sync across devices yet.
- Profile picture and status image currently accept direct image URLs. Chat image attachments are uploaded to `backend/uploads`.
- Voice/video calling uses WebRTC. Camera/microphone require browser permission and HTTPS (localhost is allowed for local development). STUN is configured by default; for calls across restrictive networks, configure a TURN service in `frontend/.env` with `VITE_TURN_URL`, `VITE_TURN_USERNAME` and `VITE_TURN_CREDENTIAL`, then restart the frontend. Use temporary/rotating TURN credentials in production. Calls have not been certified for production use.
- Call history is saved locally in the current browser; it does not sync between devices.
- The interface uses a fixed-height responsive app shell and a mobile-first call screen. Check narrow phones, tablets and desktop browsers during your own device testing.
- Statuses are visible to signed-in users in this starter. Add audience/privacy controls before public deployment.
- This is a learning/starter project, not end-to-end encrypted. Do not use it for sensitive conversations or deploy it publicly without a security review.
- For production, add rate limiting, stronger validation, upload scanning, private object storage, password reset, account verification, pagination, backup strategy, call permissions, privacy settings and HTTPS.

## Main folders

```text
PinkChat/
  backend/
    models/       MongoDB models (User, Message, Group, Status)
    routes/       Authentication, chats, groups and status APIs
    socket/       Real-time chat and call signaling
    uploads/      Local uploaded images
  frontend/
    src/
      components/ Login/register and call UI
      context/    Authentication state
      services/   Axios API and Socket.IO setup
      App.jsx     Main responsive PinkChat interface
```

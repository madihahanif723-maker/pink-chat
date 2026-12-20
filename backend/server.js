import express from "express";
import http from "http";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";
import authRoutes from "./routes/auth.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import groupRoutes from "./routes/group.routes.js";
import statusRoutes from "./routes/status.routes.js";
import { authenticateSocket } from "./middleware/auth.js";
import { registerChatEvents } from "./socket/chat.socket.js";
import { registerCallEvents } from "./socket/call.socket.js";

dotenv.config();
const app = express();
const server = http.createServer(app);
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin || allowedOrigins.includes(origin)) return true;

  try {
    const url = new URL(origin);
    return ["http:", "https:"].includes(url.protocol)
      && ["localhost", "127.0.0.1"].includes(url.hostname);
  } catch {
    return false;
  }
}

const corsOrigin = (origin, callback) => callback(null, isAllowedOrigin(origin));

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json({ limit: "2mb" }));

const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/api/health", (req, res) => res.json({ status: "ok", app: "PinkChat" }));
app.use("/api/auth", authRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/status", statusRoutes);

const io = new Server(server, {
  cors: { origin: corsOrigin, methods: ["GET", "POST"], credentials: true }
});
app.set("io", io);

const onlineUsers = new Map();
io.use(authenticateSocket);

io.on("connection", (socket) => {
  const userId = socket.user.id;
  socket.join(`user:${userId}`);
  onlineUsers.set(userId, socket.id);

  io.emit("presence:update", Array.from(onlineUsers.keys()));
  registerChatEvents(io, socket);
  registerCallEvents(io, socket);

  socket.on("disconnect", () => {
    onlineUsers.delete(userId);
    io.emit("presence:update", Array.from(onlineUsers.keys()));
  });
});

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");
    const port = process.env.PORT || 5000;
    server.listen(port, () => console.log(`PinkChat server running on ${port}`));
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });

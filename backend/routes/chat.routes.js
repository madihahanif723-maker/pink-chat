import express from "express";
import Message from "../models/Message.js";
import User from "../models/User.js";
import Group from "../models/Group.js";
import { protect } from "../middleware/auth.js";
import multer from "multer";
import path from "path";
import fs from "fs";

const router = express.Router();
router.use(protect);

const uploadDir = path.resolve("uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${Math.round(Math.random()*1e9)}${path.extname(file.originalname)}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed."));
  }
});

router.get("/private/:userId", async (req, res) => {
  try {
    const other = await User.findById(req.params.userId);
    if (!other) return res.status(404).json({ message: "User not found." });
    const ids = [req.userId, req.params.userId].sort();
    const conversationId = `private:${ids.join(":")}`;
    const messages = await Message.find({ conversationId }).populate("sender", "name avatar").sort({ createdAt: 1 }).limit(200);
    res.json({ conversationId, messages });
  } catch (error) { res.status(500).json({ message: "Could not load messages." }); }
});

router.post("/upload", upload.single("image"), (req, res) => {
  if (!req.file) return res.status(400).json({ message: "Please select an image." });
  res.status(201).json({ image: `/uploads/${req.file.filename}` });
});


router.patch("/message/:id", async (req, res) => {
  try {
    const message = await Message.findOne({ _id: req.params.id, sender: req.userId });
    if (!message) return res.status(404).json({ message: "Message not found or not yours." });
    if (typeof req.body.text === "string") {
      if (!req.body.text.trim()) return res.status(400).json({ message: "Message cannot be empty." });
      message.text = req.body.text.trim().slice(0, 5000);
      message.editedAt = new Date();
    }
    if (req.body.delete === true) {
      message.text = "This message was deleted";
      message.image = "";
      message.deleted = true;
    }
    await message.save();
    await message.populate("sender", "name avatar");
    req.app.get("io")?.to(message.conversationId).emit("chat:message", message);
    res.json(message);
  } catch { res.status(500).json({ message: "Could not update message." }); }
});

router.post("/message/:id/reaction", async (req, res) => {
  try {
    const emoji = String(req.body.emoji || "❤️").slice(0, 8);
    const message = await Message.findById(req.params.id);
    if (!message) return res.status(404).json({ message: "Message not found." });
    if (message.conversationId.startsWith("group:")) {
      const allowed = await Group.exists({ _id: message.conversationId.slice(6), members: req.userId });
      if (!allowed) return res.status(403).json({ message: "You are not a member of this group." });
    } else if (!message.conversationId.split(":").includes(String(req.userId))) {
      return res.status(403).json({ message: "You cannot react to this conversation." });
    }
    const existing = message.reactions.find(r => String(r.user) === String(req.userId));
    if (existing && existing.emoji === emoji) message.reactions = message.reactions.filter(r => String(r.user) !== String(req.userId));
    else if (existing) existing.emoji = emoji;
    else message.reactions.push({ user: req.userId, emoji });
    await message.save();
    await message.populate("sender", "name avatar");
    req.app.get("io")?.to(message.conversationId).emit("chat:message", message);
    res.json(message);
  } catch { res.status(500).json({ message: "Could not react to message." }); }
});

router.patch("/:conversationId/read", async (req, res) => {
  const { conversationId } = req.params;
  let allowed = false;
  if (conversationId.startsWith("group:")) {
    const groupId = conversationId.slice(6);
    if (/^[\da-f]{24}$/i.test(groupId)) {
      allowed = Boolean(await Group.exists({ _id: groupId, members: req.userId }));
    }
  } else if (conversationId.startsWith("private:")) {
    const participants = conversationId.slice(8).split(":");
    allowed = participants.length === 2 && participants.includes(String(req.userId));
  }
  if (!allowed) return res.status(403).json({ message: "You cannot access this conversation." });

  try {
    await Message.updateMany(
      { conversationId, sender: { $ne: req.userId }, readBy: { $ne: req.userId } },
      { $addToSet: { readBy: req.userId } }
    );
    res.json({ message: "Messages marked as read." });
  } catch {
    res.status(500).json({ message: "Could not mark messages as read." });
  }
});

export default router;

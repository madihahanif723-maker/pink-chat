import express from "express";
import Group from "../models/Group.js";
import Message from "../models/Message.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

router.get("/", async (req, res) => {
  const groups = await Group.find({ members: req.userId }).populate("members", "name email avatar").sort({ updatedAt: -1 });
  res.json(groups);
});

router.post("/", async (req, res) => {
  try {
    const { name, memberIds = [] } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: "Group name is required." });
    const members = [...new Set([req.userId, ...memberIds])];
    const group = await Group.create({ name: name.trim(), members, createdBy: req.userId });
    const populated = await group.populate("members", "name email avatar");
    res.status(201).json(populated);
  } catch (error) { res.status(500).json({ message: "Could not create group." }); }
});

router.get("/:id/messages", async (req, res) => {
  const group = await Group.findOne({ _id: req.params.id, members: req.userId });
  if (!group) return res.status(404).json({ message: "Group not found." });
  const messages = await Message.find({ conversationId: `group:${group._id}` })
    .populate("sender", "name avatar").sort({ createdAt: 1 }).limit(200);
  res.json({ conversationId: `group:${group._id}`, messages });
});

export default router;

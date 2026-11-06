import express from "express";
import Status from "../models/Status.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();
router.use(protect);

router.get("/", async (req, res) => {
  try {
    const statuses = await Status.find({ expiresAt: { $gt: new Date() } })
      .populate("user", "name avatar")
      .populate("viewers", "name")
      .sort({ createdAt: -1 });
    res.json(statuses);
  } catch { res.status(500).json({ message: "Could not load statuses." }); }
});

router.post("/", async (req, res) => {
  try {
    const { text = "", image = "", background = "#ec4899" } = req.body;
    if (!text.trim() && !image) return res.status(400).json({ message: "Write something or add an image." });
    const status = await Status.create({ user: req.userId, text: text.trim(), image, background });
    await status.populate("user", "name avatar");
    res.status(201).json(status);
  } catch { res.status(500).json({ message: "Could not publish status." }); }
});

router.post("/:id/view", async (req, res) => {
  try {
    const status = await Status.findOneAndUpdate(
      { _id: req.params.id, expiresAt: { $gt: new Date() } },
      { $addToSet: { viewers: req.userId } }, { new: true }
    );
    if (!status) return res.status(404).json({ message: "Status not found." });
    res.json({ message: "View recorded." });
  } catch { res.status(500).json({ message: "Could not record view." }); }
});

router.delete("/:id", async (req, res) => {
  const deleted = await Status.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!deleted) return res.status(404).json({ message: "Status not found or not yours." });
  res.json({ message: "Status deleted." });
});

export default router;

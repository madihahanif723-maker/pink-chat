import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({ message: "Name, email and password (minimum 6 characters) are required." });
    }
    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) return res.status(409).json({ message: "An account with this email already exists." });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashedPassword });
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, bio: user.bio }
    });
  } catch (error) {
    res.status(500).json({ message: "Could not create account.", error: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase() });
    if (!user || !(await bcrypt.compare(password || "", user.password))) {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.json({
      token,
      user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, bio: user.bio }
    });
  } catch (error) {
    res.status(500).json({ message: "Login failed.", error: error.message });
  }
});

router.get("/me", protect, async (req, res) => {
  const user = await User.findById(req.userId).select("-password");
  if (!user) return res.status(404).json({ message: "User not found." });
  res.json({ user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, bio: user.bio } });
});


router.patch("/profile", protect, async (req, res) => {
  try {
    const { name, bio, avatar } = req.body;
    if (!name || !name.trim()) return res.status(400).json({ message: "Name is required." });
    const user = await User.findByIdAndUpdate(
      req.userId,
      { name: name.trim(), bio: (bio || "").trim(), avatar: (avatar || "").trim() },
      { new: true, runValidators: true }
    ).select("-password");
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json({ user: { id: user._id, name: user.name, email: user.email, avatar: user.avatar, bio: user.bio } });
  } catch (error) {
    res.status(500).json({ message: "Could not update profile.", error: error.message });
  }
});

router.get("/users", protect, async (req, res) => {
  const users = await User.find({ _id: { $ne: req.userId } }).select("name email avatar bio").sort({ name: 1 });
  res.json(users.map(u => ({ id: u._id, name: u.name, email: u.email, avatar: u.avatar, bio: u.bio })));
});

export default router;

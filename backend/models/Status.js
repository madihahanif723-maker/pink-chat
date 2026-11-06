import mongoose from "mongoose";

const statusSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, default: "", maxlength: 500 },
  image: { type: String, default: "" },
  background: { type: String, default: "#ec4899" },
  viewers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  expiresAt: { type: Date, default: () => new Date(Date.now() + 24 * 60 * 60 * 1000), index: { expires: 0 } }
}, { timestamps: true });

export default mongoose.model("Status", statusSchema);

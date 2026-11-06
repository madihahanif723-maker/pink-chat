import Message from "../models/Message.js";
import Group from "../models/Group.js";

export function registerChatEvents(io, socket) {
  socket.on("chat:join", async ({ conversationId }) => {
    if (!conversationId) return;
    if (conversationId.startsWith("group:")) {
      const groupId = conversationId.slice(6);
      const allowed = await Group.exists({ _id: groupId, members: socket.user.id });
      if (!allowed) return;
    } else if (!conversationId.startsWith("private:") || !conversationId.split(":").includes(socket.user.id)) {
      return;
    }
    socket.join(conversationId);
  });

  socket.on("chat:message", async (payload, callback) => {
    try {
      const { conversationId, text = "", image = "", replyTo = null } = payload || {};
      if (!conversationId || (!text.trim() && !image)) throw new Error("Message cannot be empty.");
      if (text.length > 5000) throw new Error("Message is too long.");
      if (conversationId.startsWith("group:")) {
        const allowed = await Group.exists({ _id: conversationId.slice(6), members: socket.user.id });
        if (!allowed) throw new Error("You are not a member of this group.");
      } else if (!conversationId.startsWith("private:") || !conversationId.split(":").includes(socket.user.id)) {
        throw new Error("Invalid conversation.");
      }
      const message = await Message.create({
        conversationId, sender: socket.user.id, text, image, replyTo,
        readBy: [socket.user.id]
      });
      const populated = await message.populate("sender", "name avatar");
      io.to(conversationId).emit("chat:message", populated);
      if (callback) callback({ ok: true, message: populated });
    } catch (error) {
      if (callback) callback({ ok: false, message: error.message });
    }
  });

  socket.on("chat:typing", ({ conversationId, isTyping }) => {
    if (conversationId) socket.to(conversationId).emit("chat:typing", {
      conversationId, userId: socket.user.id, isTyping: Boolean(isTyping)
    });
  });

  socket.on("chat:read", async ({ conversationId }) => {
    if (!conversationId) return;
    await Message.updateMany(
      { conversationId, sender: { $ne: socket.user.id }, readBy: { $ne: socket.user.id } },
      { $addToSet: { readBy: socket.user.id } }
    );
    socket.to(conversationId).emit("chat:read", { conversationId, userId: socket.user.id });
  });
}

import Message from "../models/Message.js";
import Group from "../models/Group.js";

async function canAccessConversation(conversationId, userId) {
  if (typeof conversationId !== "string") return false;
  if (conversationId.startsWith("group:")) {
    const groupId = conversationId.slice(6);
    if (!/^[\da-f]{24}$/i.test(groupId)) return false;
    return Boolean(await Group.exists({ _id: groupId, members: userId }));
  }
  if (!conversationId.startsWith("private:")) return false;
  const participants = conversationId.slice(8).split(":");
  return participants.length === 2 && participants.includes(String(userId));
}

async function getConversationRecipients(conversationId, senderId) {
  const participants = conversationId.startsWith("group:")
    ? (await Group.findById(conversationId.slice(6)).select("members").lean())?.members || []
    : conversationId.slice(8).split(":");
  return participants.map(String).filter(id => id !== String(senderId));
}

export function registerChatEvents(io, socket) {
  socket.on("chat:join", async ({ conversationId }) => {
    if (!(await canAccessConversation(conversationId, socket.user.id))) return;
    socket.join(conversationId);
  });

  socket.on("chat:message", async (payload, callback) => {
    try {
      const { conversationId, text = "", image = "", replyTo = null } = payload || {};
      if (!conversationId || (!text.trim() && !image)) throw new Error("Message cannot be empty.");
      if (text.length > 5000) throw new Error("Message is too long.");
      if (!(await canAccessConversation(conversationId, socket.user.id))) {
        throw new Error(conversationId.startsWith("group:")
          ? "You are not a member of this group."
          : "Invalid conversation.");
      }
      const recipients = await getConversationRecipients(conversationId, socket.user.id);
      const message = await Message.create({
        conversationId, sender: socket.user.id, text, image, replyTo,
        readBy: [socket.user.id]
      });
      const populated = await message.populate("sender", "name avatar");
      io.to(conversationId).emit("chat:message", populated);
      for (const recipientId of recipients) {
        io.to(`user:${recipientId}`).emit("chat:notification", { conversationId, message: populated });
      }
      if (callback) callback({ ok: true, message: populated });
    } catch (error) {
      if (callback) callback({ ok: false, message: error.message });
    }
  });

  socket.on("chat:typing", async ({ conversationId, isTyping } = {}) => {
    if (!(await canAccessConversation(conversationId, socket.user.id))) return;
    socket.to(conversationId).emit("chat:typing", {
      conversationId, userId: socket.user.id, isTyping: Boolean(isTyping)
    });
  });

  socket.on("chat:read", async ({ conversationId } = {}) => {
    if (!(await canAccessConversation(conversationId, socket.user.id))) return;
    await Message.updateMany(
      { conversationId, sender: { $ne: socket.user.id }, readBy: { $ne: socket.user.id } },
      { $addToSet: { readBy: socket.user.id } }
    );
    socket.to(conversationId).emit("chat:read", { conversationId, userId: socket.user.id });
  });
}

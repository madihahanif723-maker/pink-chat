export function registerCallEvents(io, socket) {
  socket.on("call:offer", ({ to, offer, callType }) => {
    if (!to || !offer) return;
    io.to(`user:${to}`).emit("call:incoming", {
      from: socket.user.id, offer, callType: callType === "video" ? "video" : "audio"
    });
  });

  socket.on("call:answer", ({ to, answer }) => {
    if (to && answer) io.to(`user:${to}`).emit("call:answered", { from: socket.user.id, answer });
  });

  socket.on("call:ice-candidate", ({ to, candidate }) => {
    if (to && candidate) io.to(`user:${to}`).emit("call:ice-candidate", { from: socket.user.id, candidate });
  });

  socket.on("call:end", ({ to }) => {
    if (to) io.to(`user:${to}`).emit("call:ended", { from: socket.user.id });
  });

  socket.on("call:reject", ({ to }) => {
    if (to) io.to(`user:${to}`).emit("call:rejected", { from: socket.user.id });
  });
}

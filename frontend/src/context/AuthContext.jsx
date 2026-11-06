import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";
import { connectSocket, disconnectSocket } from "../services/socket";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("pinkchat_token");
    if (!token) { setLoading(false); return; }
    api.get("/api/auth/me")
      .then(({ data }) => { setUser(data.user); connectSocket(token); })
      .catch(() => localStorage.removeItem("pinkchat_token"))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const { data } = await api.post("/api/auth/login", { email, password });
    localStorage.setItem("pinkchat_token", data.token);
    setUser(data.user);
    connectSocket(data.token);
  }

  async function register(name, email, password) {
    const { data } = await api.post("/api/auth/register", { name, email, password });
    localStorage.setItem("pinkchat_token", data.token);
    setUser(data.user);
    connectSocket(data.token);
  }

  function updateUser(updatedUser) {
    setUser(updatedUser);
  }

  function logout() {
    localStorage.removeItem("pinkchat_token");
    disconnectSocket();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

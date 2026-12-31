import { createContext, useContext, useEffect, useState } from "react";
import { apiClient, getStoredToken, setStoredToken } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", handleUnauthorized);
  }, []);

  useEffect(() => {
    const restoreSession = async () => {
      const token = getStoredToken();
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await apiClient.get("/auth/me");
        setUser(res.data.data.user);
      } catch {
        setStoredToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const register = async (payload) => {
    const res = await apiClient.post("/auth/register", payload);
    const { user: newUser, token } = res.data.data;
    setStoredToken(token);
    setUser(newUser);
    return newUser;
  };

  const login = async (payload) => {
    const res = await apiClient.post("/auth/login", payload);
    const { user: loggedInUser, token } = res.data.data;
    setStoredToken(token);
    setUser(loggedInUser);
    return loggedInUser;
  };

  const logout = async () => {
    try {
      await apiClient.post("/auth/logout");
    } catch {
      // Stateless JWT logout succeeds locally even if network fails
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  };

  const updateProfile = async (payload) => {
    const res = await apiClient.patch("/auth/me", payload);
    const updatedUser = res.data.data.user;
    setUser(updatedUser);
    return updatedUser;
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, register, login, logout, updateProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }
  return ctx;
}

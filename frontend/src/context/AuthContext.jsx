import React, { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("news_auth_user");
      if (stored) setUser(JSON.parse(stored));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  }, []);

  const login = (userData) => {
    setUser(userData);
    localStorage.setItem("news_auth_user", JSON.stringify(userData));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("news_auth_user");
  };

  const updatePreferences = (preferences) => {
    const updated = { ...user, preferences };
    setUser(updated);
    localStorage.setItem("news_auth_user", JSON.stringify(updated));
  };

  if (loading) return null;

  return (
    <AuthContext.Provider value={{ user, login, logout, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

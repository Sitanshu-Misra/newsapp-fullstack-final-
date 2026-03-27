import { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { loginUser, registerUser } from "../services/api";

// Tiny helper to decode JWT without needing npm packages
function decodeJwt(token) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
}

export default function LoginScreen() {
  const { login } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const user = isRegister 
        ? await registerUser("", email, password)
        : await loginUser(email, password);
      login(user);
    } catch (err) {
      setError(err.message || "Failed to authenticate");
    } finally {
      setLoading(false);
    }
  };

  const googleButtonWrapper = useRef(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;
  const isGoogleConfigured = clientId && clientId !== "your_google_client_id_here";

  useEffect(() => {
    // If we have a Client ID and the Google script has loaded
    if (isGoogleConfigured && window.google) {
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: handleGoogleCredentialResponse,
        context: "signin",
        ux_mode: "popup"
      });

      window.google.accounts.id.renderButton(
        googleButtonWrapper.current,
        { theme: "outline", size: "large", width: "100%", shape: "rectangular", text: "signin_with" }
      );
    }
  }, [isGoogleConfigured]);

  const handleGoogleCredentialResponse = async (response) => {
    setLoading(true);
    setError("");
    try {
      // Decode the JWT credential sent by Google
      const payload = decodeJwt(response.credential);
      if (!payload) throw new Error("Invalid Google credential");
      
      // The payload contains: email, name, picture, sub (google context ID)
      const { email, name, sub } = payload;
      
      // We pass the sub as googleId to our backend route which supports it implicitly
      const gUser = await loginUser(email, null, sub);
      login(gUser);
    } catch (err) {
      console.error(err);
      setError("Google Login failed: " + (err.message || "Unknown error"));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleMock = async () => {
    setLoading(true);
    try {
      const gUser = await loginUser("mock@gmail.com", null, "mock-google-id-1234");
      login(gUser);
    } catch (err) {
      setError("Google Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "40px 24px", display: "flex", flexDirection: "column", height: "100%", justifyContent: "center" }}>
      <div style={{ textAlign: "center", marginBottom: "40px", animation: "slideUp 0.6s ease" }}>
        <h1 style={{ fontSize: "32px", fontWeight: "800", color: "#f1f5f9", letterSpacing: "-0.5px", fontFamily: "'Georgia', 'Times New Roman', serif" }}>
          Nuance<span style={{ color: "#818cf8" }}>.</span>
        </h1>
        <p style={{ color: "#94a3b8", fontSize: "13px", marginTop: "8px", fontStyle: "italic" }}>Not everything is obvious.</p>
      </div>

      <div style={{ animation: "fadeInUp 0.5s ease 0.1s both" }}>
        
        {isGoogleConfigured ? (
          <div style={{ marginBottom: "30px", display: "flex", justifyContent: "center", width: "100%" }}>
            <div ref={googleButtonWrapper} style={{ width: "100%" }}></div>
          </div>
        ) : (
          <button 
            onClick={handleGoogleMock}
            style={{ width: "100%", padding: "16px", background: "#fff", color: "#000", border: "none", borderRadius: "16px", fontSize: "15px", fontWeight: "700", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", marginBottom: "30px", boxShadow: "0 4px 14px rgba(255,255,255,0.1)" }}
            title="Update VITE_GOOGLE_CLIENT_ID in frontend/.env for real auth"
          >
            <img src="https://upload.wikimedia.org/wikipedia/commons/c/c1/Google_%22G%22_logo.svg" alt="G" style={{ width: 18 }} />
            Continue with Google (Mock)
          </button>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "30px" }}>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.1)" }} />
          <span style={{ fontSize: "12px", color: "#64748b", fontWeight: "600", textTransform: "uppercase" }}>Or use email</span>
          <div style={{ flex: 1, height: "1px", background: "rgba(255,255,255,0.1)" }} />
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <input 
            type="email" 
            placeholder="Email address" 
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            style={{ width: "100%", padding: "16px 20px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "16px", color: "#f1f5f9", fontSize: "15px", outline: "none" }}
          />
          <input 
            type="password" 
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            style={{ width: "100%", padding: "16px 20px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "16px", color: "#f1f5f9", fontSize: "15px", outline: "none" }}
          />

          {error && <div style={{ color: "#f87171", fontSize: "13px", textAlign: "center" }}>{error}</div>}

          <button 
            type="submit" 
            disabled={loading}
            style={{ width: "100%", padding: "16px", background: "#6366f1", color: "#fff", border: "none", borderRadius: "16px", fontSize: "15px", fontWeight: "700", cursor: "pointer", marginTop: "8px", opacity: loading ? 0.7 : 1, transition: "opacity 0.2s" }}
          >
            {loading ? "..." : isRegister ? "Create Account" : "Sign In"}
          </button>
        </form>

        <div style={{ textAlign: "center", marginTop: "24px" }}>
          <button 
            onClick={() => setIsRegister(!isRegister)}
            style={{ background: "none", border: "none", color: "#94a3b8", fontSize: "14px", cursor: "pointer", textDecoration: "underline" }}
          >
            {isRegister ? "Already have an account? Sign in" : "New here? Create an account"}
          </button>
        </div>
      </div>
    </div>
  );
}

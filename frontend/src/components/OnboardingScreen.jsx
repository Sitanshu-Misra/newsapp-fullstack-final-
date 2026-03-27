import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { updatePreferences } from "../services/api";

const TOPICS = [
  { id: "AI", icon: "🤖" },
  { id: "Geopolitics", icon: "🌍" },
  { id: "Climate", icon: "🌱" },
  { id: "Tech", icon: "💻" },
  { id: "Economy", icon: "📈" },
  { id: "Health", icon: "🏥" },
  { id: "Science", icon: "🔬" },
];

export default function OnboardingScreen() {
  const { user, updatePreferences: setContextPrefs } = useAuth();
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);

  const toggleTopic = (topicId) => {
    setSelected(prev => 
      prev.includes(topicId) ? prev.filter(t => t !== topicId) : [...prev, topicId]
    );
  };

  const handleContinue = async () => {
    if (selected.length < 2) return;
    setLoading(true);
    try {
      const savedPrefs = await updatePreferences(user.id, selected);
      setContextPrefs(savedPrefs);
    } catch (err) {
      console.error("Failed to save preferences:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "40px 24px", display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ animation: "slideUp 0.6s ease" }}>
        <h1 style={{ fontSize: "28px", fontWeight: "800", color: "#f1f5f9", letterSpacing: "-0.5px", marginBottom: "8px" }}>
          Choose your interests
        </h1>
        <p style={{ color: "#94a3b8", fontSize: "14px", lineHeight: "1.5", marginBottom: "32px" }}>
          Select at least 2 topics you care about. Our AI will curate a personalized feed just for you.
        </p>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", animation: "fadeInUp 0.6s ease 0.1s both", flex: 1, alignContent: "flex-start" }}>
        {TOPICS.map(topic => {
          const isSelected = selected.includes(topic.id);
          return (
            <button
              key={topic.id}
              onClick={() => toggleTopic(topic.id)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: "8px",
                width: "calc(50% - 6px)",
                padding: "20px 10px",
                borderRadius: "20px",
                border: "2px solid",
                borderColor: isSelected ? "#6366f1" : "rgba(255,255,255,0.05)",
                background: isSelected ? "rgba(99,102,241,0.15)" : "rgba(255,255,255,0.03)",
                color: isSelected ? "#fff" : "#94a3b8",
                cursor: "pointer",
                transition: "all 0.2s ease",
                transform: isSelected ? "scale(0.98)" : "scale(1)",
              }}
            >
              <span style={{ fontSize: "28px" }}>{topic.icon}</span>
              <span style={{ fontSize: "14px", fontWeight: "700" }}>{topic.id}</span>
            </button>
          );
        })}
      </div>

      <div style={{ animation: "fadeInUp 0.6s ease 0.2s both", marginTop: "auto", paddingTop: "20px" }}>
        <button
          onClick={handleContinue}
          disabled={selected.length < 2 || loading}
          style={{
            width: "100%",
            padding: "18px",
            background: selected.length >= 2 ? "#6366f1" : "rgba(255,255,255,0.05)",
            color: selected.length >= 2 ? "#fff" : "#64748b",
            border: "none",
            borderRadius: "16px",
            fontSize: "16px",
            fontWeight: "700",
            cursor: selected.length >= 2 ? "pointer" : "not-allowed",
            transition: "all 0.3s ease",
            boxShadow: selected.length >= 2 ? "0 8px 24px rgba(99,102,241,0.3)" : "none",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Generating Feed..." : `Continue (${selected.length}/2)`}
        </button>
      </div>
    </div>
  );
}

// src/App.jsx  –  Nuance-style minimal typography UI
import { useState, useEffect, useRef, useCallback } from "react";
import {
  useNewsFeed,
  useSearch,
  useArticleContext,
  useReel,
  useSavedArticles,
  useCredibility,
} from "./hooks/useNews";
import { toggleSaveArticle, trackActivity, fetchUserAnalytics } from "./services/api";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { PieChart, Pie, LineChart, Line, BarChart, Bar, Cell, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";
import LoginScreen from "./components/LoginScreen";
import OnboardingScreen from "./components/OnboardingScreen";

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const CATEGORIES = ["All", "AI", "Geopolitics", "Climate", "Tech", "Health", "Economy", "Science"];

function timeAgo(date) {
  if (!date) return "";
  const seconds = Math.floor((Date.now() - date) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}

// ─── COMPONENTS ───────────────────────────────────────────────────────────────

function BookmarkIcon({ saved, color }) {
  return (
    <svg
      width="18" height="18" viewBox="0 0 24 24"
      fill={saved ? color : "none"}
      stroke={color}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      style={{
        transition: "all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
        transform: saved ? "scale(1.15)" : "scale(1)",
      }}
    >
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </svg>
  );
}

function NavIcon({ type, active }) {
  const color = active ? "#818cf8" : "#64748b";
  const fill = active ? color : "none";
  const strokeW = active ? "2.5" : "2";

  const style = {
    transition: "all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
    transform: active ? "scale(1.15)" : "scale(1)",
    opacity: active ? 1 : 0.7,
  };

  const svgProps = {
    width: "22", height: "22", viewBox: "0 0 24 24",
    fill, stroke: color, strokeWidth: strokeW,
    strokeLinecap: "round", strokeLinejoin: "round",
    style
  };

  switch (type) {
    case "home": return <svg {...svgProps}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>;
    case "search": return <svg {...svgProps}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>;
    case "reels": return <svg {...svgProps}><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><polygon points="10 8 16 12 10 16 10 8" /></svg>;
    case "saved": return <svg {...svgProps}><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" /></svg>;
    case "profile": return <svg {...svgProps}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
    default: return null;
  }
}

function Spinner({ color = "#818cf8", size = 32 }) {
  return (
    <div style={{
      width: size, height: size,
      border: `2.5px solid rgba(255,255,255,0.06)`,
      borderTop: `2.5px solid ${color}`,
      borderRadius: "50%",
      animation: "spin 0.8s linear infinite",
    }} />
  );
}

function MiniSpinner({ color = "#818cf8" }) {
  return (
    <div style={{
      width: 12, height: 12,
      border: "1.5px solid rgba(255,255,255,0.08)",
      borderTop: `1.5px solid ${color}`,
      borderRadius: "50%",
      animation: "spin 0.7s linear infinite",
      display: "inline-block",
    }} />
  );
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div style={{ padding: "14px 0", color: "#f87171", fontSize: "13px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
      <span style={{ opacity: 0.9 }}>⚠ {message}</span>
      {onRetry && <button onClick={onRetry} style={{ background: "none", border: "1px solid rgba(248,113,113,0.25)", borderRadius: "6px", color: "#f87171", padding: "4px 12px", cursor: "pointer", fontSize: "11px", fontWeight: "600" }}>Retry</button>}
    </div>
  );
}

// ─── News List Item — Pure typography, no cards ───────────────────────────────
function NewsListItem({ article, onOpen, onSave }) {
  const [pressed, setPressed] = useState(false);

  return (
    <div
      onClick={() => onOpen(article)}
      onMouseDown={() => setPressed(true)}
      onMouseUp={() => setPressed(false)}
      onMouseLeave={() => setPressed(false)}
      style={{
        cursor: "pointer",
        padding: "18px 0",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
        transition: "opacity 0.15s ease",
        opacity: pressed ? 0.7 : 1,
      }}
    >
      {/* Meta row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          {article.isRecommended && (
            <span style={{ fontSize: "9px", color: "#10b981", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.8px" }}>✨ For you ·</span>
          )}
          <span style={{ fontSize: "10px", color: article.accentColor || "#818cf8", fontWeight: "700", textTransform: "uppercase", letterSpacing: "0.8px" }}>
            {article.category}
          </span>
          <span style={{ fontSize: "10px", color: "#334155" }}>•</span>
          <span style={{ fontSize: "10px", color: "#475569" }}>{article.time}</span>
        </div>
        <button
          onClick={e => { e.stopPropagation(); onSave(article.id); }}
          style={{
            background: "none", border: "none", cursor: "pointer",
            padding: "4px", display: "flex", alignItems: "center", justifyContent: "center",
            outline: "none",
          }}
        >
          <BookmarkIcon saved={article.saved} color={article.saved ? (article.accentColor || "#818cf8") : "#64748b"} />
        </button>
      </div>

      {/* Headline */}
      <h3 style={{
        fontSize: "17px", fontWeight: "700", color: "#e8ecf1",
        lineHeight: "1.4", marginBottom: "6px",
        fontFamily: "'Georgia', 'Times New Roman', serif",
        letterSpacing: "-0.3px",
      }}>
        {article.headline}
      </h3>

      {/* Description */}
      <p style={{
        fontSize: "13px", color: "#586879", lineHeight: "1.55",
        marginBottom: "8px",
        display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
      }}>
        {article.summary}
      </p>

      {/* Source */}
      <span style={{ fontSize: "11px", color: "#3e4c5e", fontWeight: "600" }}>
        {article.source}
      </span>
    </div>
  );
}

// ─── Article Detail — 5-tab layout ────────────────────────────────────────────
function ArticleDetail({ article, onClose, onSave }) {
  const [activeTab, setActiveTab] = useState("article");
  const needsAI = activeTab === "summary" || activeTab === "context" || activeTab === "implications";
  const { context, loading, error } = useArticleContext(needsAI ? article : null);
  const { credibility, loading: credLoading, error: credError } = useCredibility(activeTab === "credibility" ? article : null);
  const [fullContent, setFullContent] = useState(null);
  const [scraping, setScraping] = useState(false);

  useEffect(() => {
    if (article) trackActivity("read", article).catch(() => {});
  }, [article?.id]);

  useEffect(() => {
    if (!article?.url) return;
    setFullContent(null);
    let mounted = true;
    setScraping(true);
    // Fetch the full scraped article text securely using the Vite proxy
    fetch("/api/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: article.url })
    })
      .then(res => res.json())
      .then(data => {
        if (mounted && data.success && data.text) {
          setFullContent(data.text);
        }
      })
      .catch(err => console.error("Scrape error:", err))
      .finally(() => { 
        if (mounted) setScraping(false); 
      });

    return () => { mounted = false; };
  }, [article?.url]);

  const tabs = [
    { id: "article", label: "ARTICLE" },
    { id: "summary", label: "AI SUMMARY" },
    { id: "context", label: "CONTEXT" },
    { id: "implications", label: "IMPLICATIONS" },
    { id: "credibility", label: "CREDIBILITY" },
  ];

  const displayContent = fullContent || article.content || article.summary || "";
  const paragraphs = displayContent
    .split(/\n\n|\n/)
    .filter(p => p.trim().length > 0);

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "#080c14" }}>
      {/* Header */}
      <div style={{ padding: "14px 20px", display: "flex", alignItems: "center", gap: "14px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
        <button onClick={onClose} style={{
          background: "none", border: "none", color: "#64748b", cursor: "pointer", fontSize: "18px", padding: "0",
        }}>←</button>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: "10px", color: article.accentColor, fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>
            {article.category} · {article.source}
          </div>
          <div style={{ fontSize: "10px", color: "#334155", marginTop: "1px" }}>{article.time} · {article.readTime} read</div>
        </div>
        <button onClick={() => onSave(article.id)} style={{
          background: "none", border: "none", cursor: "pointer", padding: "4px", display: "flex", alignItems: "center", justifyContent: "center", outline: "none",
        }}>
          <BookmarkIcon saved={article.saved} color={article.saved ? (article.accentColor || "#818cf8") : "#64748b"} />
        </button>
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: "auto", padding: "24px 20px 40px" }}>
        <h1 style={{
          fontSize: "22px", fontWeight: "800", color: "#f1f5f9",
          lineHeight: "1.35", marginBottom: "16px",
          fontFamily: "'Georgia', 'Times New Roman', serif",
          letterSpacing: "-0.4px",
        }}>{article.headline}</h1>

        {article.tags && article.tags.length > 0 && (
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "24px" }}>
            {article.tags.map(t => (
              <span key={t} style={{
                fontSize: "10px", fontWeight: "700", color: "#64748b",
                textTransform: "uppercase", letterSpacing: "0.8px",
                padding: "4px 10px",
                background: "rgba(255,255,255,0.04)",
                borderRadius: "4px",
              }}>{t}</span>
            ))}
          </div>
        )}

        {/* Tabs — scrollable underline */}
        <div style={{ display: "flex", gap: "0", overflowX: "auto", borderBottom: "1px solid rgba(255,255,255,0.06)", marginBottom: "28px" }}>
          {tabs.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
              padding: "10px 0", marginRight: "16px", border: "none", cursor: "pointer",
              fontSize: "9px", fontWeight: "700", background: "transparent",
              color: activeTab === tab.id ? "#818cf8" : "#3e4c5e",
              borderBottom: activeTab === tab.id ? "2px solid #818cf8" : "2px solid transparent",
              transition: "all 0.2s ease",
              letterSpacing: "1px", textTransform: "uppercase", whiteSpace: "nowrap", flexShrink: 0,
            }}>{tab.label}</button>
          ))}
        </div>

        {/* ── ARTICLE TAB ── */}
        {activeTab === "article" && (
          <div style={{ animation: "fadeInUp 0.35s ease" }}>
            {scraping && !fullContent ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "14px" }}>
                <Spinner color={article.accentColor} />
                <span style={{ color: "#3e4c5e", fontSize: "12px" }}>Extracting full article…</span>
              </div>
            ) : (
              paragraphs.map((p, i) => (
                <p key={i} style={{ fontSize: "14px", color: "#b0bcc9", lineHeight: "1.8", marginBottom: "18px" }}>{p}</p>
              ))
            )}
            <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", margin: "28px 0" }} />
            <div style={{ marginBottom: "16px" }}>
              <span style={{ fontSize: "10px", color: "#3e4c5e", textTransform: "uppercase", letterSpacing: "1.5px" }}>Source</span>
              <p style={{ fontSize: "14px", color: "#94a3b8", fontWeight: "600", marginTop: "6px" }}>{article.source}</p>
            </div>
            {article.url && (
              <a href={article.url} target="_blank" rel="noopener noreferrer" onClick={e => e.stopPropagation()}
                style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", color: "#818cf8", fontWeight: "700", textDecoration: "none", padding: "10px 0" }}
                onMouseEnter={e => e.currentTarget.style.opacity = "0.7"} onMouseLeave={e => e.currentTarget.style.opacity = "1"}>
                Read full article <span style={{ fontSize: "16px" }}>→</span>
              </a>
            )}
          </div>
        )}

        {/* ── AI SUMMARY TAB ── */}
        {activeTab === "summary" && (
          <div>
            {loading && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "14px" }}>
                <Spinner color={article.accentColor} />
                <span style={{ color: "#3e4c5e", fontSize: "12px" }}>Generating AI summary…</span>
              </div>
            )}
            {error && <ErrorBanner message={error} />}
            {!loading && context && (
              <div style={{ animation: "fadeInUp 0.35s ease" }}>
                <div style={{ marginBottom: "28px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <span style={{ fontSize: "15px" }}>⚡</span>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "1.5px" }}>AI Summary</span>
                  </div>
                  <p style={{ fontSize: "14px", color: "#a0aec0", lineHeight: "1.8" }}>{context.aiSummary}</p>
                </div>
                <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", marginBottom: "28px" }} />
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <span style={{ fontSize: "15px" }}>🎯</span>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "1.5px" }}>Why It Matters</span>
                  </div>
                  <p style={{ fontSize: "14px", color: "#a0aec0", lineHeight: "1.8" }}>{context.whyItMatters}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── CONTEXT TAB ── */}
        {activeTab === "context" && (
          <div>
            {loading && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "14px" }}>
                <Spinner color={article.accentColor} />
                <span style={{ color: "#3e4c5e", fontSize: "12px" }}>Loading context…</span>
              </div>
            )}
            {error && <ErrorBanner message={error} />}
            {!loading && context && (
              <div style={{ animation: "fadeInUp 0.35s ease" }}>
                <div style={{ marginBottom: "28px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <span style={{ fontSize: "15px" }}>📜</span>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "1.5px" }}>What Happened Before</span>
                  </div>
                  <p style={{ fontSize: "14px", color: "#a0aec0", lineHeight: "1.8" }}>{context.whatHappenedBefore}</p>
                </div>
                <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", marginBottom: "28px" }} />
                <div style={{ marginBottom: "28px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#3e4c5e", textTransform: "uppercase", letterSpacing: "1.5px" }}>Key Entities</span>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "14px" }}>
                    {(context.keyEntities || []).map(e => (
                      <span key={e} style={{ fontSize: "12px", color: "#818cf8", fontWeight: "600" }}>{e}</span>
                    ))}
                  </div>
                </div>
                <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", marginBottom: "28px" }} />
                <div>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#3e4c5e", textTransform: "uppercase", letterSpacing: "1.5px" }}>Topics</span>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "14px" }}>
                    {(context.topicTags || []).map(t => (
                      <span key={t} style={{ fontSize: "12px", color: "#586879" }}>#{t}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── IMPLICATIONS TAB ── */}
        {activeTab === "implications" && (
          <div>
            {loading && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "14px" }}>
                <Spinner color={article.accentColor} />
                <span style={{ color: "#3e4c5e", fontSize: "12px" }}>Analyzing implications…</span>
              </div>
            )}
            {error && <ErrorBanner message={error} />}
            {!loading && context && (
              <div style={{ animation: "fadeInUp 0.35s ease" }}>
                <div style={{ marginBottom: "28px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
                    <span style={{ fontSize: "15px" }}>🔮</span>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", letterSpacing: "1.5px" }}>Implications</span>
                  </div>
                  <p style={{ fontSize: "14px", color: "#a0aec0", lineHeight: "1.8" }}>{context.implications}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── CREDIBILITY TAB ── */}
        {activeTab === "credibility" && (
          <div>
            {credLoading && (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "14px" }}>
                <Spinner color={article.accentColor} />
                <span style={{ color: "#3e4c5e", fontSize: "12px" }}>Analyzing credibility…</span>
              </div>
            )}
            {credError && <ErrorBanner message={credError} />}
            {!credLoading && credibility && (
              <div style={{ animation: "fadeInUp 0.35s ease" }}>
                <div style={{ marginBottom: "32px" }}>
                  <div style={{ fontSize: "10px", color: "#3e4c5e", textTransform: "uppercase", letterSpacing: "1.5px", marginBottom: "10px" }}>Credibility Score</div>
                  <div style={{ display: "flex", alignItems: "baseline", gap: "4px" }}>
                    <span style={{
                      fontSize: "56px", fontWeight: "800", lineHeight: 1,
                      color: credibility.score >= 80 ? "#4ade80" : credibility.score >= 60 ? "#fbbf24" : "#f87171",
                      fontFamily: "'Georgia', serif",
                    }}>{credibility.score}</span>
                    <span style={{ fontSize: "16px", color: "#334155", fontWeight: "600" }}>/100</span>
                  </div>
                  <span style={{ fontSize: "11px", color: "#586879", marginTop: "6px", display: "inline-block" }}>{credibility.confidence} Confidence</span>
                </div>
                <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", marginBottom: "24px" }} />
                {[
                  { label: "Source Reliability", value: `${credibility.sourceReliability}/100` },
                  { label: "Bias Detection", value: credibility.bias },
                  { label: "Cross-Source Verification", value: `${credibility.verifiedSources} verified` },
                  { label: "Recency Score", value: `${credibility.recencyScore}/100` },
                ].map((item, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "14px 0", borderBottom: "1px solid rgba(255,255,255,0.03)",
                  }}>
                    <span style={{ fontSize: "13px", color: "#586879" }}>{item.label}</span>
                    <span style={{ fontSize: "13px", fontWeight: "700", color: "#c9d1d9" }}>{item.value}</span>
                  </div>
                ))}
                <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", margin: "12px 0 24px" }} />
                <div>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#3e4c5e", textTransform: "uppercase", letterSpacing: "1.5px" }}>AI Explanation</span>
                  <p style={{ fontSize: "13px", color: "#a0aec0", lineHeight: "1.75", marginTop: "12px" }}>{credibility.explanation}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Reels View ───────────────────────────────────────────────────────────────
function ReelSlide({ article }) {
  const { reel, loading } = useReel(article);
  const lines = reel?.reelScript?.split("\n").filter(Boolean) || [article.summary];

  return (
    <div>
      {loading ? (
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "20px 0" }}>
          <Spinner color={article.accentColor} size={18} />
          <span style={{ color: "#3e4c5e", fontSize: "12px" }}>Generating reel…</span>
        </div>
      ) : (
        <div>
          {lines.map((line, i) => (
            <p key={i} style={{
              fontSize: i === 0 ? "20px" : "14px",
              fontWeight: i === 0 ? "800" : "400",
              color: i === 0 ? "#f1f5f9" : "#94a3b8",
              lineHeight: "1.45", marginBottom: "8px",
              fontFamily: i === 0 ? "'Georgia', serif" : "inherit",
              animation: "fadeInUp 0.4s ease forwards",
              animationDelay: `${i * 0.1}s`, opacity: 0,
            }}>{line.replace(/\*\*/g, "")}</p>
          ))}
        </div>
      )}
    </div>
  );
}

function ReelsView({ articles }) {
  const [current, setCurrent] = useState(0);
  const touchStart = useRef(null);
  const article = articles[current];

  useEffect(() => {
    if (article) trackActivity("reel_watch", article).catch(() => {});
  }, [article?.id]);

  const handleTouchStart = e => { touchStart.current = e.touches[0].clientY; };
  const handleTouchEnd = e => {
    if (!touchStart.current) return;
    const delta = touchStart.current - e.changedTouches[0].clientY;
    if (Math.abs(delta) > 50) {
      if (delta > 0 && current < articles.length - 1) setCurrent(c => c + 1);
      if (delta < 0 && current > 0) setCurrent(c => c - 1);
    }
    touchStart.current = null;
  };

  if (!article) return <div style={{ textAlign: "center", padding: "60px", color: "#3e4c5e", fontSize: "13px" }}>No articles available.</div>;

  return (
    <div style={{ height: "100%", position: "relative", overflow: "hidden", background: "#080c14" }}
      onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>

      {article.imageUrl && (
        <img
          src={article.imageUrl}
          alt=""
          style={{
            position: "absolute", inset: 0, width: "100%", height: "100%",
            objectFit: "cover", opacity: 0.35, transition: "opacity 0.5s ease"
          }}
        />
      )}

      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to bottom, rgba(8,12,20,0.2) 0%, rgba(8,12,20,0.98) 85%)` }} />
      <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at 50% 0%, ${article.accentColor}25 0%, transparent 70%)`, transition: "background 0.5s ease" }} />

      {/* Progress bars */}
      <div style={{ position: "absolute", top: "16px", left: "20px", right: "20px", display: "flex", gap: "4px", zIndex: 10 }}>
        {articles.map((_, i) => (
          <div key={i} onClick={() => setCurrent(i)} style={{
            flex: 1, height: "2px", borderRadius: "1px", cursor: "pointer",
            background: i === current ? "#818cf8" : "rgba(255,255,255,0.1)",
            transition: "background 0.3s ease",
          }} />
        ))}
      </div>

      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: "24px 20px 32px", background: "linear-gradient(to top, rgba(8,12,20,0.98) 0%, transparent 100%)" }}>
        <div style={{ marginBottom: "10px" }}>
          <span style={{ fontSize: "10px", color: article.accentColor, fontWeight: "700", textTransform: "uppercase", letterSpacing: "1px" }}>
            {article.category} · {article.source}
          </span>
        </div>
        <ReelSlide article={article} />
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "16px" }}>
          <span style={{ color: "#334155", fontSize: "11px" }}>{current + 1} / {articles.length}</span>
        </div>
      </div>

      {current > 0 && (
        <button onClick={() => setCurrent(c => c - 1)} style={{
          position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -70px)",
          background: "rgba(255,255,255,0.05)", border: "none",
          borderRadius: "50%", width: "36px", height: "36px", color: "#64748b", cursor: "pointer", fontSize: "14px",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 5,
        }}>↑</button>
      )}
      {current < articles.length - 1 && (
        <button onClick={() => setCurrent(c => c + 1)} style={{
          position: "absolute", bottom: "160px", left: "50%", transform: "translateX(-50%)",
          background: "rgba(255,255,255,0.05)", border: "none",
          borderRadius: "50%", width: "36px", height: "36px", color: "#64748b", cursor: "pointer", fontSize: "16px",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 5,
        }}>↓</button>
      )}
    </div>
  );
}

// ─── Search View ──────────────────────────────────────────────────────────────
function SearchView({ onOpenArticle }) {
  const [query, setQuery] = useState("");
  const [savedIds, setSaved] = useState(new Set());
  const { results, loading, error, searched, search } = useSearch();

  const handleSearch = () => search(query);

  const toggleSave = async (id) => {
    const article = results.find(a => a.id === id);
    if (!article) return;
    setSaved(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
    try { await toggleSaveArticle({ ...article, saved: !savedIds.has(id) }); } catch (_) { }
  };

  return (
    <div style={{ padding: "20px", overflowY: "auto", height: "100%" }}>
      <h2 style={{ fontSize: "24px", fontWeight: "800", color: "#f1f5f9", marginBottom: "2px", fontFamily: "'Georgia', serif" }}>Search</h2>
      <p style={{ fontSize: "11px", color: "#3e4c5e", marginBottom: "20px", letterSpacing: "0.3px" }}>Discover stories across the web</p>

      <div style={{ display: "flex", gap: "8px", marginBottom: "20px" }}>
        <input value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === "Enter" && handleSearch()}
          placeholder="Search any topic…" style={{
            flex: 1, padding: "11px 14px", background: "transparent",
            border: "none", borderBottom: "1px solid rgba(255,255,255,0.06)", color: "#e2e8f0",
            fontSize: "14px", outline: "none", borderRadius: "0",
          }} />
        <button onClick={handleSearch} disabled={loading} style={{
          padding: "11px 16px", background: "#818cf8", border: "none", borderRadius: "6px",
          color: "#080c14", cursor: loading ? "wait" : "pointer", fontWeight: "800", fontSize: "14px",
          opacity: loading ? 0.6 : 1, transition: "opacity 0.2s ease",
        }}>
          {loading ? "…" : "→"}
        </button>
      </div>

      <div style={{ display: "flex", gap: "6px", overflowX: "auto", paddingBottom: "6px", marginBottom: "16px" }}>
        {CATEGORIES.slice(1).map(cat => (
          <button key={cat} onClick={() => { setQuery(cat); search(cat); }} style={{
            padding: "5px 12px", background: "transparent", border: "none",
            color: "#475569", cursor: "pointer", fontSize: "11px", fontWeight: "700", whiteSpace: "nowrap",
            textTransform: "uppercase", letterSpacing: "0.5px",
            borderBottom: "1px solid rgba(255,255,255,0.04)",
          }}>{cat}</button>
        ))}
      </div>

      {error && <ErrorBanner message={error} />}

      {loading && <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px", gap: "12px" }}>
        <Spinner /><span style={{ color: "#3e4c5e", fontSize: "12px" }}>Searching…</span>
      </div>}

      {!loading && searched && results.length === 0 && !error && (
        <div style={{ textAlign: "center", padding: "48px", color: "#3e4c5e", fontSize: "13px" }}>No results found.</div>
      )}

      {!loading && results.map(article => (
        <NewsListItem key={article.id} article={{ ...article, saved: savedIds.has(article.id) }}
          onOpen={onOpenArticle} onSave={toggleSave} />
      ))}

      {!searched && (
        <div style={{ textAlign: "center", padding: "48px 0" }}>
          <div style={{ fontSize: "28px", marginBottom: "10px", opacity: 0.3 }}>🔍</div>
          <p style={{ color: "#3e4c5e", fontSize: "12px" }}>Search any topic</p>
        </div>
      )}
    </div>
  );
}

// ─── Saved View ───────────────────────────────────────────────────────────────
function SavedView({ onOpenArticle }) {
  const { saved, setSaved, loading } = useSavedArticles();

  const handleUnsave = async (id) => {
    const article = saved.find(a => a.id === id);
    if (!article) return;
    setSaved(prev => prev.filter(a => a.id !== id));
    try { await toggleSaveArticle({ ...article, saved: false }); } catch (_) {
      setSaved(prev => [...prev, article]);
    }
  };

  return (
    <div style={{ padding: "20px", overflowY: "auto", height: "100%" }}>
      <h2 style={{ fontSize: "24px", fontWeight: "800", color: "#f1f5f9", marginBottom: "2px", fontFamily: "'Georgia', serif" }}>Saved</h2>
      <p style={{ fontSize: "11px", color: "#3e4c5e", marginBottom: "20px" }}>{saved.length} article{saved.length !== 1 ? "s" : ""}</p>
      {loading && <div style={{ display: "flex", justifyContent: "center", padding: "48px" }}><Spinner /></div>}
      {!loading && saved.length === 0 && (
        <div style={{ textAlign: "center", padding: "60px 0" }}>
          <div style={{ fontSize: "28px", marginBottom: "10px", opacity: 0.3 }}>★</div>
          <p style={{ color: "#3e4c5e", fontSize: "12px" }}>Star articles to save them here</p>
        </div>
      )}
      {!loading && saved.map(a => <NewsListItem key={a.id} article={{...a, saved: true}} onOpen={onOpenArticle} onSave={handleUnsave} />)}
    </div>
  );
}

// ─── Analytics Dashboard ──────────────────────────────────────────────────────
function AnalyticsDashboard({ data }) {
  const COLORS = ["#818cf8", "#10b981", "#c084fc", "#f87171", "#fbbf24", "#38bdf8"];

  return (
    <div style={{ padding: "8px 0 24px" }}>
      <h3 style={{ fontSize: "16px", fontWeight: "700", color: "#f1f5f9", marginBottom: "16px", fontFamily: "'Georgia', serif" }}>Your Analytics</h3>
      
      {/* 1. Category Interest (Pie) */}
      <div style={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.04)", padding: "16px", marginBottom: "16px" }}>
        <h4 style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Category Interest</h4>
        <div style={{ height: "200px" }}>
          {data.categoryData.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.categoryData} cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={2} dataKey="value" stroke="none" labelLine={false} label={({ cx, cy, midAngle, outerRadius, percent }) => {
                  if (percent === 0) return null;
                  const RADIAN = Math.PI / 180;
                  const radius = outerRadius + 15;
                  const x = cx + radius * Math.cos(-midAngle * RADIAN);
                  const y = cy + radius * Math.sin(-midAngle * RADIAN);
                  return (
                    <text x={x} y={y} fill="#f1f5f9" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" style={{ fontSize: "10px", fontWeight: "bold" }}>
                      {`${(percent * 100).toFixed(0)}%`}
                    </text>
                  );
                }}>
                  {data.categoryData.map((entry, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "12px" }} itemStyle={{ color: "#e2e8f0" }} />
                <Legend wrapperStyle={{ fontSize: "11px", color: "#64748b" }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#64748b", fontSize: "12px" }}>No reading data yet</div>
          )}
        </div>
      </div>

      {/* 2. Articles Read Over Time (Line) */}
      <div style={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.04)", padding: "16px", marginBottom: "16px" }}>
        <h4 style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Articles Read Over Time</h4>
        <div style={{ height: "180px", marginLeft: "-24px" }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.timeData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <XAxis dataKey="name" stroke="#334155" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} stroke="#334155" fontSize={10} tickLine={false} axisLine={false} />
              <Tooltip cursor={{ stroke: "rgba(255,255,255,0.05)" }} contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "12px" }} itemStyle={{ color: "#e2e8f0" }} />
              <Line type="monotone" dataKey="articlesRead" name="Articles" stroke="#818cf8" strokeWidth={3} dot={{ r: 4, fill: "#0f172a", strokeWidth: 2 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 3. Credibility Score Distribution (Bar) */}
      <div style={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.04)", padding: "16px", marginBottom: "16px" }}>
        <h4 style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Credibility Spread</h4>
        <div style={{ height: "180px", marginLeft: "-20px" }}>
          {data.credibilityData[0]?.name !== "None" ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.credibilityData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }} layout="vertical">
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={11} tickLine={false} axisLine={false} width={70} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "12px" }} itemStyle={{ color: "#e2e8f0" }} />
                <Bar dataKey="value" name="Articles" radius={[0, 4, 4, 0]} barSize={20}>
                  {data.credibilityData.map((entry, index) => (
                    <Cell key={index} fill={entry.name === "High" ? "#10b981" : entry.name === "Medium" ? "#fbbf24" : entry.name === "Low" ? "#f87171" : "#64748b"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#64748b", fontSize: "12px" }}>No credibility data yet</div>
          )}
        </div>
      </div>

      {/* 4. Reels vs Articles Usage (Donut) */}
      <div style={{ background: "rgba(255,255,255,0.02)", borderRadius: "12px", border: "1px solid rgba(255,255,255,0.04)", padding: "16px", marginBottom: "8px" }}>
        <h4 style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "16px" }}>Reels vs Articles</h4>
        <div style={{ height: "200px" }}>
          {data.usageData[0]?.name !== "None" ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.usageData} cx="50%" cy="50%" innerRadius={55} outerRadius={75} paddingAngle={2} dataKey="value" stroke="none">
                  <Cell fill="#818cf8" />
                  <Cell fill="#c084fc" />
                </Pie>
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "12px" }} itemStyle={{ color: "#e2e8f0" }} />
                <Legend wrapperStyle={{ fontSize: "11px", color: "#64748b" }} />
                <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: "20px", fontWeight: "800", fill: "#f1f5f9", fontFamily: "'Georgia', serif" }}>
                  {data.totalReads + data.totalReels}
                </text>
                <text x="50%" y="58%" textAnchor="middle" dominantBaseline="middle" style={{ fontSize: "10px", fill: "#64748b", fontWeight: "600", textTransform: "uppercase", letterSpacing: "1px" }}>
                  Total
                </text>
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", color: "#64748b", fontSize: "12px" }}>No usage data yet</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Profile View ─────────────────────────────────────────────────────────────
function ProfileView() {
  const { user, logout } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserAnalytics()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: "Articles Read", value: data ? data.totalReads : "0" },
    { label: "Topics", value: data ? data.topicsCount : "0" },
    { label: "Credentials", value: "High" },
    { label: "Reels Watched", value: data ? data.totalReels : "0" },
  ];

  return (
    <div style={{ padding: "20px", overflowY: "auto", height: "100%" }}>
      <div style={{ padding: "16px 0 24px" }}>
        <div style={{ width: "56px", height: "56px", background: "linear-gradient(135deg, #6366f1, #a78bfa)", borderRadius: "50%", margin: "0 auto 14px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "24px" }}>👤</div>
        <h2 style={{ fontSize: "20px", fontWeight: "800", color: "#f1f5f9", textAlign: "center", fontFamily: "'Georgia', serif" }}>{user?.name || "User"}</h2>
        <p style={{ fontSize: "11px", color: "#3e4c5e", textAlign: "center", marginTop: "2px" }}>{user?.email || "Anonymous Session"}</p>
      </div>

      <div style={{ height: "1px", background: "rgba(255,255,255,0.04)", marginBottom: "4px" }} />

      {stats.map((s, i) => (
        <div key={s.label} style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "14px 0",
          borderBottom: "1px solid rgba(255,255,255,0.03)",
        }}>
          <span style={{ fontSize: "13px", color: "#586879" }}>{s.label}</span>
          <span style={{ fontSize: "16px", fontWeight: "800", color: "#818cf8", fontFamily: "'Georgia', serif" }}>{loading ? "..." : s.value}</span>
        </div>
      ))}

      {data && <AnalyticsDashboard data={data} />}

      <button onClick={logout} style={{
        marginTop: "36px", width: "100%", padding: "14px", background: "transparent",
        color: "#f87171", border: "none", fontSize: "14px", fontWeight: "700", cursor: "pointer",
        borderTop: "1px solid rgba(255,255,255,0.04)",
      }}>
        Log Out
      </button>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
function MainScreen() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("home");
  const [selectedArticle, setSelectedArticle] = useState(null);
  const [searchOpenArticle, setSearchOpenArticle] = useState(null);
  const [savedOpenArticle, setSavedOpenArticle] = useState(null);
  const [activeCategory, setActiveCategory] = useState("All");
  const [lastUpdated, setLastUpdated] = useState(Date.now());
  const [, forceUpdate] = useState(0);

  const { articles, loading, error, refreshing, refresh, toggleSave } = useNewsFeed(activeCategory, user);

  useEffect(() => {
    const timer = setInterval(() => forceUpdate(v => v + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (articles.length > 0 && !loading) setLastUpdated(Date.now());
  }, [articles, loading]);

  const handleRefresh = useCallback(() => { refresh(); }, [refresh]);

  const [pullY, setPullY] = useState(0);
  const touchStartY = useRef(null);
  const touchStartScroll = useRef(0);

  const handleTouchStart = (e) => {
    touchStartScroll.current = e.currentTarget.scrollTop;
    if (touchStartScroll.current <= 0) {
      touchStartY.current = e.touches[0].clientY;
    } else {
      touchStartY.current = null;
    }
  };

  const handleTouchMove = (e) => {
    if (!touchStartY.current || touchStartScroll.current > 0 || refreshing) return;
    const delta = e.touches[0].clientY - touchStartY.current;
    if (delta > 0) {
      if (e.cancelable) e.preventDefault();
      setPullY(Math.min(delta * 0.4, 60));
    }
  };

  const handleTouchEnd = () => {
    if (!touchStartY.current || touchStartScroll.current > 0) return;
    if (pullY > 45 && !refreshing) {
      handleRefresh();
    }
    setPullY(0);
    touchStartY.current = null;
  };

  const navItems = [
    { id: "home", label: "Home" },
    { id: "search", label: "Search" },
    { id: "reels", label: "Reels" },
    { id: "saved", label: "Saved" },
    { id: "profile", label: "Profile" },
  ];

  const showDetail = selectedArticle && activeTab === "home";
  const showSearchDetail = searchOpenArticle && activeTab === "search";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #030711; font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; -webkit-font-smoothing: antialiased; }
        ::-webkit-scrollbar { width: 0; }
        @keyframes spin      { to { transform: rotate(360deg); } }
        @keyframes fadeInUp  { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
        @keyframes slideUp   { from { opacity:0; transform:translateY(16px); } to { opacity:1; transform:translateY(0); } }
        @keyframes fadeRefresh { 0% { opacity: 0.4; } 100% { opacity: 1; } }
      `}</style>

      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#030711", padding: "20px" }}>
        <div style={{
          width: "390px", height: "820px", background: "#080c14",
          borderRadius: "44px", overflow: "hidden", position: "relative",
          boxShadow: "0 0 0 8px #0f1420, 0 0 0 10px #1a2030, 0 50px 100px rgba(0,0,0,0.9)",
          display: "flex", flexDirection: "column", fontFamily: "'Inter', sans-serif",
        }}>
          {/* Status bar */}
          <div style={{ padding: "14px 24px 8px", display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
            <span style={{ fontSize: "12px", fontWeight: "700", color: "#e2e8f0" }}>9:41</span>
            <div style={{ width: "120px", height: "28px", background: "#0f1420", borderRadius: "20px", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: "80px", height: "8px", background: "#1a2030", borderRadius: "10px" }} />
            </div>
            <div style={{ display: "flex", gap: "4px", alignItems: "center" }}>
              <span style={{ fontSize: "10px", color: "#3e4c5e" }}>●●●</span>
            </div>
          </div>

          {/* Main content */}
          <div style={{ flex: 1, overflow: "hidden", position: "relative" }}>

            {/* HOME */}
            {activeTab === "home" && !showDetail && (
              <div style={{ height: "100%", display: "flex", flexDirection: "column", animation: "slideUp 0.3s ease" }}>
                {/* Fixed header area */}
                <div style={{ padding: "6px 20px 0", flexShrink: 0 }}>
                  {/* Header row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "4px" }}>
                    <div>
                      <h1 style={{ fontSize: "26px", fontWeight: "800", color: "#f1f5f9", fontFamily: "'Georgia', serif", letterSpacing: "-0.5px" }}>
                        Nuance<span style={{ color: "#818cf8" }}>.</span>
                      </h1>
                      <p style={{ fontSize: "11px", color: "#334155", marginTop: "2px", fontStyle: "italic" }}>Not everything is obvious.</p>
                    </div>

                    {/* Refresh button */}
                    <button
                      onClick={handleRefresh}
                      disabled={refreshing}
                      style={{
                        background: "none", border: "1px solid rgba(255,255,255,0.06)",
                        borderRadius: "50%", width: "36px", height: "36px",
                        display: "flex", alignItems: "center", justifyContent: "center",
                        cursor: refreshing ? "wait" : "pointer",
                        color: "#818cf8", fontSize: "16px",
                        transition: "all 0.3s ease",
                        opacity: refreshing ? 0.5 : 0.8,
                        animation: refreshing ? "spin 1s linear infinite" : "none",
                        marginTop: "4px", flexShrink: 0,
                      }}
                      onMouseEnter={e => { if (!refreshing) e.currentTarget.style.opacity = "1"; e.currentTarget.style.borderColor = "rgba(129,140,248,0.3)"; }}
                      onMouseLeave={e => { e.currentTarget.style.opacity = refreshing ? "0.5" : "0.8"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)"; }}
                    >
                      ↻
                    </button>
                  </div>

                  {/* Category pills */}
                  <div style={{ display: "flex", gap: "0", overflowX: "auto", paddingBottom: "10px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                    {CATEGORIES.map(cat => (
                      <button key={cat} onClick={() => setActiveCategory(cat)} style={{
                        padding: "6px 14px", border: "none", cursor: "pointer",
                        fontSize: "11px", fontWeight: "700", whiteSpace: "nowrap",
                        background: "transparent",
                        color: activeCategory === cat ? "#818cf8" : "#3e4c5e",
                        borderBottom: activeCategory === cat ? "2px solid #818cf8" : "2px solid transparent",
                        transition: "all 0.2s ease",
                        letterSpacing: "0.3px",
                      }}>{cat}</button>
                    ))}
                  </div>
                </div>

                {/* Scrollable article list with Pull-To-Refresh */}
                <div style={{ flex: 1, position: "relative", overflow: "hidden" }}>
                  {/* Pull-to-refresh indicator */}
                  <div style={{
                    position: "absolute", top: -40, left: 0, right: 0,
                    height: "50px", display: "flex", justifyContent: "center", alignItems: "center", gap: "8px",
                    opacity: refreshing ? 1 : Math.max(0, pullY - 10) / 40,
                    transform: `translateY(${refreshing ? 50 : Math.min(pullY, 60)}px)`,
                    pointerEvents: "none", zIndex: 0,
                    color: "#818cf8", fontSize: "14px", fontWeight: "600"
                  }}>
                    {refreshing ? (
                      <><Spinner size={20} /> <span style={{ color: "#818cf8" }}>Refreshing...</span></>
                    ) : (
                      <span style={{ fontSize: "20px", display: "inline-block", transform: `rotate(${pullY * 2.5}deg)` }}>↻</span>
                    )}
                  </div>

                  <div
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    style={{
                      height: "100%", overflowY: "auto", padding: "0 20px 12px",
                      animation: refreshing ? "none" : "fadeRefresh 0.4s ease",
                      transform: `translateY(${refreshing ? 50 : pullY}px)`,
                      transition: pullY > 0 ? "none" : "transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
                      position: "relative", zIndex: 1, overscrollBehaviorY: "contain",
                      WebkitOverflowScrolling: "touch",
                    }}>
                    {/* Last updated timestamp */}
                    {!loading && articles.length > 0 && (
                      <div style={{ textAlign: "center", padding: "8px 0 4px" }}>
                        <span style={{ fontSize: "10px", color: "#1e293b", fontWeight: "600" }}>
                          Updated {timeAgo(lastUpdated)}
                        </span>
                      </div>
                    )}
                    {error && <ErrorBanner message={error} onRetry={handleRefresh} />}
                    {loading && !refreshing && (
                      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "48px 0", gap: "12px" }}>
                        <Spinner />
                        <span style={{ color: "#334155", fontSize: "12px" }}>Loading stories…</span>
                      </div>
                    )}
                    {!loading && articles.map(a => (
                      <NewsListItem key={a.id} article={a} onOpen={setSelectedArticle} onSave={toggleSave} />
                    ))}
                    {/* Bottom padding for smooth scroll end */}
                    <div style={{ height: "20px" }} />
                  </div>
                </div>
              </div>
            )}

            {activeTab === "home" && showDetail && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                <ArticleDetail article={selectedArticle} onClose={() => setSelectedArticle(null)} onSave={toggleSave} />
              </div>
            )}

            {activeTab === "search" && !showSearchDetail && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                <SearchView onOpenArticle={setSearchOpenArticle} />
              </div>
            )}
            {activeTab === "search" && showSearchDetail && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                <ArticleDetail article={searchOpenArticle} onClose={() => setSearchOpenArticle(null)} onSave={() => { }} />
              </div>
            )}

            {activeTab === "reels" && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                {loading ? <div style={{ display: "flex", justifyContent: "center", padding: "48px" }}><Spinner /></div>
                  : <ReelsView articles={articles} />}
              </div>
            )}

            {activeTab === "saved" && !savedOpenArticle && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                <SavedView onOpenArticle={setSavedOpenArticle} />
              </div>
            )}
            {activeTab === "saved" && savedOpenArticle && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                <ArticleDetail 
                  article={savedOpenArticle} 
                  onClose={() => setSavedOpenArticle(null)} 
                  onSave={async (id) => {
                    setSavedOpenArticle(null);
                    const article = { ...savedOpenArticle, id };
                    try { await toggleSaveArticle({ ...article, saved: false }); } catch (_) { }
                  }} 
                />
              </div>
            )}

            {activeTab === "profile" && (
              <div style={{ height: "100%", animation: "slideUp 0.25s ease" }}>
                <ProfileView />
              </div>
            )}
          </div>

          {/* Bottom Nav */}
          <div style={{
            padding: "8px 6px 14px", display: "flex",
            borderTop: "1px solid rgba(255,255,255,0.03)",
            background: "rgba(8,12,20,0.98)", backdropFilter: "blur(20px)", flexShrink: 0,
          }}>
            {navItems.map(item => (
              <button key={item.id} onClick={() => { setActiveTab(item.id); setSelectedArticle(null); setSearchOpenArticle(null); setSavedOpenArticle(null); }} style={{
                flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
                background: "none", border: "none", cursor: "pointer", padding: "4px 2px",
                transition: "all 0.2s ease",
              }}>
                <div style={{ marginBottom: "2px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <NavIcon type={item.id} active={activeTab === item.id} />
                </div>
                <span style={{
                  fontSize: "9px", fontWeight: "700",
                  color: activeTab === item.id ? "#818cf8" : "#1e293b",
                  letterSpacing: "0.3px",
                  transition: "color 0.2s ease",
                }}>
                  {item.label}
                </span>
                {activeTab === item.id && (
                  <div style={{ width: "14px", height: "2px", background: "#818cf8", borderRadius: "1px", marginTop: "1px" }} />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}

      export default function App() {
  return (
      <AuthProvider>
        <AuthRouter />
      </AuthProvider>
      );
}

      function AuthRouter() {
  const {user} = useAuth();

      if (!user) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#030711", padding: "20px", fontFamily: "'Inter', sans-serif" }}>
        <div style={{ width: "390px", height: "820px", background: "#080c14", borderRadius: "44px", overflow: "hidden", position: "relative", boxShadow: "0 0 0 8px #0f1420, 0 0 0 10px #1a2030, 0 50px 100px rgba(0,0,0,0.9)", display: "flex", flexDirection: "column" }}>
          <LoginScreen />
        </div>
      </div>
      );
  }

      if (user && (!user.preferences || user.preferences.length < 2)) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#030711", padding: "20px", fontFamily: "'Inter', sans-serif" }}>
        <div style={{ width: "390px", height: "820px", background: "#080c14", borderRadius: "44px", overflow: "hidden", position: "relative", boxShadow: "0 0 0 8px #0f1420, 0 0 0 10px #1a2030, 0 50px 100px rgba(0,0,0,0.9)", display: "flex", flexDirection: "column" }}>
          <OnboardingScreen />
        </div>
      </div>
      );
  }

      return <MainScreen />;
}

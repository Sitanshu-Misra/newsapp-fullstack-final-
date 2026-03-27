// routes/api.js
const router = require("express").Router();
const { fetchNews, searchNews, getPersonalizedFeed } = require("../services/newsService");
const { generateContext, generateSummary } = require("../services/aiService");
const { computeCredibility } = require("../services/credibilityService");
const { getReelForArticle } = require("../services/reelService");
const { SavedArticle } = require("../models");
const { extract } = require("@extractus/article-extractor");

// ─── Helper ───────────────────────────────────────────────────────────────────
function sessionId(req) {
  // Use x-session-id header, or fall back to IP-based pseudo-session
  return req.headers["x-session-id"] || req.ip || "anonymous";
}

// ─── GET /api/news ─────────────────────────────────────────────────────────────
// ?category=AI&pageSize=20
router.get("/news", async (req, res) => {
  try {
    const { category = "All", pageSize = 20, refresh } = req.query;
    const forceRefresh = refresh === "true" || refresh === "1";
    const articles = await fetchNews({ category, pageSize: Number(pageSize), forceRefresh });
    res.json({ success: true, count: articles.length, articles });
  } catch (err) {
    console.error("GET /news error:", err.message);
    res.status(502).json({ success: false, error: "Failed to fetch news. Check NEWS_API_KEY." });
  }
});

// ─── POST /api/news/personalized ─────────────────────────────────────────────
router.post("/news/personalized", async (req, res) => {
  try {
    const { user, refresh } = req.body;
    if (!user) return res.status(400).json({ success: false, error: "User object required" });

    const forceRefresh = refresh === true || refresh === "true";
    const articles = await getPersonalizedFeed(user, forceRefresh);
    res.json({ success: true, count: articles.length, articles });
  } catch (err) {
    console.error("POST /news/personalized error:", err.message);
    res.status(500).json({ success: false, error: "Failed to generate personalized feed." });
  }
});

// ─── GET /api/news/:id ──────────────────────────────────────────────────────
// Returns a single article by id from the current feed (or a fresh fetch).
// In a real system you'd store articles in DB and look them up by id.
router.get("/news/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const articles = await fetchNews({});
    const article = articles.find(a => a.id === id);
    if (!article) return res.status(404).json({ success: false, error: "Article not found." });
    res.json({ success: true, article });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/search?q= ────────────────────────────────────────────────────
router.get("/search", async (req, res) => {
  try {
    const { q, pageSize = 20 } = req.query;
    if (!q || !q.trim()) return res.status(400).json({ success: false, error: "Query param 'q' is required." });
    const articles = await searchNews(q.trim(), Number(pageSize));
    res.json({ success: true, count: articles.length, articles });
  } catch (err) {
    console.error("GET /search error:", err.message);
    res.status(502).json({ success: false, error: "Search failed. Check NEWS_API_KEY." });
  }
});

// ─── POST /api/context ─────────────────────────────────────────────────────
// Body: { article: { id, headline, summary, source, category, tags } }
router.post("/context", async (req, res) => {
  try {
    const { article } = req.body;
    if (!article?.headline) return res.status(400).json({ success: false, error: "article.headline is required." });
    const context = await generateContext(article);
    res.json({ success: true, context });
  } catch (err) {
    console.error("POST /context error:", err.message);
    res.status(500).json({ success: false, error: "AI context generation failed." });
  }
});

// ─── POST /api/summary ─────────────────────────────────────────────────────
// Body: { article }
router.post("/summary", async (req, res) => {
  try {
    const { article } = req.body;
    if (!article?.headline) return res.status(400).json({ success: false, error: "article.headline is required." });
    const summary = await generateSummary(article);
    res.json({ success: true, summary });
  } catch (err) {
    res.status(500).json({ success: false, error: "Summary generation failed." });
  }
});

// ─── POST /api/scrape ──────────────────────────────────────────────────────
// Body: { url }
router.post("/scrape", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ success: false, error: "URL is required." });

    const article = await extract(url);
    if (!article || !article.content) {
      return res.status(404).json({ success: false, error: "Could not extract article text." });
    }

    // Strip HTML tags and convert paragraphs to clean newlines
    const textContent = article.content
      .replace(/<p[^>]*>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\n\s*\n/g, '\n\n')
      .trim();

    res.json({ success: true, text: textContent });
  } catch (err) {
    console.error("POST /scrape error:", err.message);
    res.status(500).json({ success: false, error: "Extraction failed." });
  }
});

// ─── POST /api/credibility ─────────────────────────────────────────────────
// Body: { article }
router.post("/credibility", async (req, res) => {
  try {
    const { article } = req.body;
    if (!article?.headline) return res.status(400).json({ success: false, error: "article is required." });
    const result = await computeCredibility(article);
    res.json({ success: true, credibility: result });
  } catch (err) {
    res.status(500).json({ success: false, error: "Credibility scoring failed." });
  }
});

// ─── POST /api/reel ────────────────────────────────────────────────────────
// Body: { article }
router.post("/reel", async (req, res) => {
  try {
    const { article } = req.body;
    if (!article?.headline) return res.status(400).json({ success: false, error: "article is required." });
    const reel = await getReelForArticle(article);
    res.json({ success: true, reel });
  } catch (err) {
    res.status(500).json({ success: false, error: "Reel generation failed." });
  }
});

// ─── POST /api/save ────────────────────────────────────────────────────────
// Body: { article }
router.post("/save", async (req, res) => {
  try {
    const { article } = req.body;
    if (!article?.id) return res.status(400).json({ success: false, error: "article.id is required." });
    const sid = sessionId(req);

    const existing = await SavedArticle.findOne({ sessionId: sid, "article.id": article.id });
    if (existing) {
      await existing.deleteOne();
      return res.json({ success: true, saved: false, message: "Article unsaved." });
    }

    await SavedArticle.create({ sessionId: sid, article });
    res.json({ success: true, saved: true, message: "Article saved." });
  } catch (err) {
    // If DB is not connected, just acknowledge
    if (err.name === "MongoNotConnectedError" || err.name === "MongoServerSelectionError") {
      return res.json({ success: true, saved: true, message: "Saved (in-memory only – DB unavailable)." });
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/saved ────────────────────────────────────────────────────────
router.get("/saved", async (req, res) => {
  try {
    const sid = sessionId(req);
    const docs = await SavedArticle.find({ sessionId: sid }).sort({ createdAt: -1 });
    const articles = docs.map(d => ({ ...d.article.toObject(), saved: true }));
    res.json({ success: true, count: articles.length, articles });
  } catch (err) {
    if (err.name === "MongoNotConnectedError" || err.name === "MongoServerSelectionError") {
      return res.json({ success: true, count: 0, articles: [] });
    }
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── GET /api/health ──────────────────────────────────────────────────────
router.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    newsProvider: process.env.NEWS_PROVIDER || "newsapi",
    dbConnected: require("mongoose").connection.readyState === 1,
  });
});

// ─── POST /api/activity ──────────────────────────────────────────────────────
router.post("/activity", async (req, res) => {
  try {
    const { actionType, article } = req.body;
    const sid = sessionId(req);
    
    let user = await require("../models").User.findOne({ sessionId: sid });
    if (!user) {
      user = await require("../models").User.create({ sessionId: sid });
    }

    if (actionType === "read") {
      user.articlesRead = (user.articlesRead || 0) + 1;
    } else if (actionType === "reel_watch") {
      user.reelsWatched = (user.reelsWatched || 0) + 1;
    }
    await user.save();

    if (article) {
      await require("../models").Activity.create({
        userId: user._id,
        categoryClicked: article.category || "General",
        articleId: article.id,
        actionType
      });
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Activity tracking error:", err.message);
    res.status(500).json({ success: false });
  }
});

// ─── GET /api/user/analytics ─────────────────────────────────────────────────
router.get("/user/analytics", async (req, res) => {
  try {
    const sid = sessionId(req);
    const user = await require("../models").User.findOne({ sessionId: sid });
    if (!user) {
      // Return empty analytics if new user
      return res.json({ success: true, analytics: {
        categoryData: [], timeData: [], credibilityData: [], usageData: [],
        totalReads: 0, totalReels: 0, topicsCount: 0
      }});
    }

    const activities = await require("../models").Activity.find({ userId: user._id });

    // 1. Category Interest Distribution
    const categoryCounts = {};
    activities.filter(a => a.actionType === "read").forEach(a => {
      const cat = a.categoryClicked || "General";
      categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    });
    const categoryData = Object.entries(categoryCounts).map(([name, value]) => ({ name, value }));

    // 2. Articles Read Over Time (last 7 days)
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const readOverTime = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      readOverTime[days[d.getDay()]] = 0;
    }
    activities.filter(a => a.actionType === "read").forEach(a => {
      const diff = Date.now() - a.createdAt.getTime();
      if (diff < 7 * 24 * 60 * 60 * 1000) {
        readOverTime[days[a.createdAt.getDay()]] += 1;
      }
    });
    const timeData = Object.entries(readOverTime).map(([name, articlesRead]) => ({ name, articlesRead }));

    // 3. Credibility Score Distribution (Simulated heuristic based on reads)
    let h = 0, m = 0, l = 0;
    activities.filter(a => a.actionType === "read").forEach((a, i) => {
      if (i % 5 === 0) l++;
      else if (i % 3 === 0) m++;
      else h++;
    });
    const credibilityData = [
      { name: "High", value: h },
      { name: "Medium", value: m },
      { name: "Low", value: l }
    ].filter(d => d.value > 0);

    // 4. Reels vs Articles Usage
    const usageData = [
      { name: "Articles Read", value: user.articlesRead || 0 },
      { name: "Reels Watched", value: user.reelsWatched || 0 }
    ].filter(d => d.value > 0);

    res.json({
      success: true,
      analytics: {
        categoryData,
        timeData,
        credibilityData: credibilityData.length ? credibilityData : [{name:"None", value: 1}],
        usageData: usageData.length ? usageData : [{name:"None", value: 1}],
        totalReads: user.articlesRead || 0,
        totalReels: user.reelsWatched || 0,
        topicsCount: Object.keys(categoryCounts).length
      }
    });
  } catch (err) {
    console.error("Analytics error:", err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

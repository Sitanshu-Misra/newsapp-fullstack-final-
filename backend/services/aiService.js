// services/aiService.js
const Groq = require("groq-sdk");
const { AIContext } = require("../models");

const client = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ─── Core AI call ─────────────────────────────────────────────────────────
async function callAI(system, userMessage, maxTokens = 900) {
  const msg = await client.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    response_format: { type: "json_object" },
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userMessage }
    ],
  });
  return msg.choices[0]?.message?.content || "";
}

function safeParseJSON(raw, fallback = {}) {
  try {
    const match = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      return JSON.parse(match[0]);
    }
    return fallback;
  } catch (err) {
    console.error("JSON parse error for raw:", raw);
    return fallback;
  }
}

// ─── Generate full context ────────────────────────────────────────────────────
async function generateContext(article) {
  // Cache check
  try {
    const cached = await AIContext.findOne({ articleId: article.id });
    if (cached) return cached.toObject();
  } catch (_) {}

  const system = `You are a news context engine. Return ONLY valid JSON, no markdown fences, no commentary.`;
  const user = `
Headline: "${article.headline}"
Summary: "${article.summary}"
Source: ${article.source}
Category: ${article.category}

Return a JSON object with EXACTLY these keys:
{
  "aiSummary": "2-3 sentence plain-language explanation",
  "whyItMatters": "2-3 sentences on significance and broader impact",
  "whatHappenedBefore": "2-3 sentences of historical background",
  "implications": "2-3 sentences on what this means going forward",
  "keyEntities": ["up to 5 key people, orgs, places"],
  "topicTags": ["3-5 topic tags"],
  "reelScript": "3 punchy sentences separated by newlines. First is a hook."
}`.trim();

  const raw = await callAI(system, user);
  const result = safeParseJSON(raw, {
    aiSummary: article.summary,
    whyItMatters: "Analysis unavailable.",
    whatHappenedBefore: "Background context unavailable.",
    implications: "Implications unavailable.",
    keyEntities: article.tags || [],
    topicTags: [article.category],
    reelScript: article.summary,
  });

  result.articleId = article.id;

  // Cache to DB
  try {
    await AIContext.findOneAndUpdate({ articleId: article.id }, result, { upsert: true, new: true });
  } catch (_) {}

  return result;
}

// ─── Generate summary only ────────────────────────────────────────────────────
async function generateSummary(article) {
  const system = `You are a concise news summarizer. Return ONLY JSON, no markdown.`;
  const user = `
Headline: "${article.headline}"
Content: "${(article.content || article.summary || "").slice(0, 2000)}"

Return: { "summary": "3-4 sentence summary", "bulletPoints": ["key point 1","key point 2","key point 3"] }`.trim();

  const raw = await callAI(system, user, 500);
  return safeParseJSON(raw, {
    summary: article.summary,
    bulletPoints: [],
  });
}

// ─── Generate reel script ─────────────────────────────────────────────────────
async function generateReel(article) {
  // Try context cache first
  try {
    const cached = await AIContext.findOne({ articleId: article.id });
    if (cached?.reelScript) return { reelScript: cached.reelScript };
  } catch (_) {}

  const system = `You are a short-form video script writer. Return ONLY JSON, no markdown.`;
  const user = `
Headline: "${article.headline}"
Summary: "${article.summary}"

Return: { "reelScript": "3 sentences separated by newlines. Sentence 1: bold hook. Sentence 2: key fact. Sentence 3: why it matters." }`.trim();

  const raw = await callAI(system, user, 300);
  return safeParseJSON(raw, { reelScript: article.summary });
}

module.exports = { generateContext, generateSummary, generateReel };

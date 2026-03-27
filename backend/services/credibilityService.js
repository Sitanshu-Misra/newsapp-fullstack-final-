// services/credibilityService.js
const { CredibilityScore } = require("../models");
const Groq = require("groq-sdk");

// Trusted source list with baseline scores
const SOURCE_REPUTATION = {
  "Reuters": 95, "AP News": 95, "Associated Press": 95,
  "BBC": 90, "BBC News": 90,
  "The Guardian": 85, "Guardian": 85,
  "NYT": 88, "New York Times": 88,
  "WSJ": 88, "Wall Street Journal": 88,
  "Nature": 98, "Science": 98,
  "MIT Technology Review": 90, "MIT Tech Review": 90,
  "Financial Times": 88,
  "NPR": 87, "PBS": 86,
  "Bloomberg": 87,
};

function getSourceScore(sourceName = "") {
  const name = sourceName.trim();
  if (SOURCE_REPUTATION[name]) return SOURCE_REPUTATION[name];
  // Partial match
  const key = Object.keys(SOURCE_REPUTATION).find(k => name.toLowerCase().includes(k.toLowerCase()));
  return key ? SOURCE_REPUTATION[key] : 60; // neutral
}

function calculateRecencyScore(publishedAt) {
  if (!publishedAt) return 50; 
  const diffHours = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60);
  if (diffHours <= 2) return 100;
  if (diffHours <= 24) return 90;
  if (diffHours <= 48) return 75;
  if (diffHours <= 168) return 50; // Within 1 week
  return 20; // Outdated
}

async function getCrossSourceMatch(headline) {
  try {
    const { searchNews } = require("./newsService");
    const results = await searchNews(headline, 5); 
    const uniqueSources = new Set(results.map(r => r.source));
    const count = uniqueSources.size || 1; 
    let score = count >= 3 ? 100 : count === 2 ? 75 : count === 1 ? 50 : 30;
    return { count, score };
  } catch (err) {
    return { count: 1, score: 50 };
  }
}

async function credibilityScore(article) {
  // Cache check
  try {
    const cached = await CredibilityScore.findOne({ articleId: article.id });
    if (cached) return cached.toObject();
  } catch (_) {}

  // 1. Source Reliability
  const sourceReliability = getSourceScore(article.source);
  
  // 2. Recency Factor
  const recencyScore = calculateRecencyScore(article.publishedAt);
  
  // 3. Cross Source Verification
  const { count: verifiedSources, score: crossSourceMatchScore } = await getCrossSourceMatch(article.headline);

  // 4 & 5. AI Text Classification for Authenticity and Bias Neutrality
  let contentAuthenticity = 70;
  let biasNeutrality = 70;
  let bias = "Neutral";
  let explanation = "Standard credibility assessment.";

  try {
    const client = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const msg = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      response_format: { type: "json_object" },
      max_tokens: 400,
      messages: [
        { role: "system", content: "You evaluate news article credibility. Return ONLY valid JSON." },
        {
          role: "user",
          content: `Analyze the following news article:
Headline: "${article.headline}"
Summary: "${article.summary}"
Source: ${article.source}

Return EXACTLY this JSON format:
{
  "contentAuthenticity": 0-100, // 100=highly authentic/factual, 0=fake/AI-generated/untrustworthy
  "biasNeutrality": 0-100, // 100=completely neutral, 0=highly biased language
  "biasCategory": "Left" or "Center" or "Right" or "Neutral",
  "explanation": "Provide a strict 1 sentence explanation of your credibility findings."
}`
        }
      ],
    });
    const raw = msg.choices[0]?.message?.content || "";
    const match = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
        const parsed = JSON.parse(match[0]);
        contentAuthenticity = parsed.contentAuthenticity ?? 70;
        biasNeutrality = parsed.biasNeutrality ?? 70;
        bias = parsed.biasCategory || "Neutral";
        explanation = parsed.explanation || explanation;
    }
  } catch (_) {}

  // Weighted scoring calculation
  // 0.35 × Source Reliability + 0.25 × Cross Source Match + 0.20 × Content Authenticity + 0.10 × Bias Neutrality + 0.10 × Recency Score
  const score = Math.round(
    (0.35 * sourceReliability) +
    (0.25 * crossSourceMatchScore) +
    (0.20 * contentAuthenticity) +
    (0.10 * biasNeutrality) +
    (0.10 * recencyScore)
  );

  const confidence = score >= 80 ? "High" : score >= 60 ? "Medium" : "Low";

  const result = {
    articleId: article.id,
    score,
    confidence,
    sourceReliability,
    bias,
    verifiedSources,
    recencyScore,
    explanation,
  };

  // Cache
  try {
    await CredibilityScore.findOneAndUpdate({ articleId: article.id }, result, { upsert: true });
  } catch (_) {}

  return result;
}

module.exports = { computeCredibility: credibilityScore, credibilityScore };


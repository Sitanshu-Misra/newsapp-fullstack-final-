// models/index.js  –  all Mongoose schemas

const mongoose = require("mongoose");
const { Schema } = mongoose;

// ─── Article (also used as cache doc) ────────────────────────────────────────
const ArticleSchema = new Schema(
  {
    externalId: { type: String, unique: true, sparse: true }, // provider's id / url hash
    headline:   { type: String, required: true },
    summary:    { type: String, default: "" },
    content:    { type: String, default: "" },
    source:     { type: String, default: "Unknown" },
    category:   { type: String, default: "General" },
    url:        { type: String, default: "" },
    imageUrl:   { type: String, default: "" },
    publishedAt:{ type: Date,   default: Date.now },
    tags:       [{ type: String }],

    // Derived / display fields
    imageGradient: { type: String, default: "linear-gradient(135deg,#0f172a,#1e1b4b)" },
    accentColor:   { type: String, default: "#818cf8" },
    readTime:      { type: String, default: "3 min" },
  },
  { timestamps: true }
);

ArticleSchema.index({ category: 1, publishedAt: -1 });
ArticleSchema.index({ headline: "text", summary: "text", tags: "text" });

// ─── Cached News Feed ─────────────────────────────────────────────────────────
const NewsCacheSchema = new Schema({
  cacheKey:   { type: String, unique: true, required: true }, // e.g. "feed:AI" or "search:climate"
  articles:   [ArticleSchema],
  fetchedAt:  { type: Date, default: Date.now },
  expiresAt:  { type: Date, required: true },
});

NewsCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

// ─── Saved Articles ───────────────────────────────────────────────────────────
const SavedArticleSchema = new Schema(
  {
    sessionId:  { type: String, required: true, index: true }, // browser session or userId
    article:    { type: ArticleSchema, required: true },
  },
  { timestamps: true }
);

// ─── AI Context Cache ─────────────────────────────────────────────────────────
const AIContextSchema = new Schema(
  {
    articleId:        { type: String, required: true, unique: true },
    aiSummary:        String,
    whyItMatters:     String,
    whatHappenedBefore: String,
    implications:     String,
    keyEntities:      [String],
    topicTags:        [String],
    reelScript:       String,
    credibilityScore: Number,
    credibilityLabel: String,
    credibilityFactors: Schema.Types.Mixed,
  },
  { timestamps: true }
);

// ─── Credibility Scores ───────────────────────────────────────────────────────
const CredibilityScoreSchema = new Schema(
  {
    articleId:   { type: String, required: true, unique: true },
    score:       { type: Number, min: 0, max: 100 },
    confidence:  { type: String, enum: ["High", "Medium", "Low", "Unknown"], default: "Unknown" },
    sourceReliability: Number,
    bias:        { type: String, enum: ["Left", "Center", "Right", "Neutral", "Unknown"], default: "Unknown" },
    verifiedSources: Number,
    recencyScore: Number,
    explanation: String,
  },
  { timestamps: true }
);

// ─── Users (Core Profile) ───────────────────────────────────────────────────────
const UserSchema = new Schema(
  {
    sessionId:       { type: String, sparse: true },
    name:            { type: String, default: "" },
    email:           { type: String, unique: true, sparse: true },
    password:        { type: String }, // Hashed
    googleId:        { type: String, unique: true, sparse: true },
    preferences:     [{ type: String }], // Array of selected topics
    topicsFollowing: [{ type: String }],
    articlesRead:    { type: Number, default: 0 },
    reelsWatched:    { type: Number, default: 0 },
  },
  { timestamps: true }
);

// ─── Activity (Tracking user actions) ─────────────────────────────────────────
const ActivitySchema = new Schema(
  {
    userId:          { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    categoryClicked: { type: String },
    articleId:       { type: String },
    actionType:      { type: String, enum: ["read", "save", "reel_watch", "click"], default: "read" },
  },
  { timestamps: true }
);

module.exports = {
  Article:          mongoose.model("Article", ArticleSchema),
  NewsCache:        mongoose.model("NewsCache", NewsCacheSchema),
  SavedArticle:     mongoose.model("SavedArticle", SavedArticleSchema),
  AIContext:        mongoose.model("AIContext", AIContextSchema),
  CredibilityScore: mongoose.model("CredibilityScore", CredibilityScoreSchema),
  User:             mongoose.model("User", UserSchema),
  Activity:         mongoose.model("Activity", ActivitySchema),
};

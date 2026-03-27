// routes/auth.js
const router = require("express").Router();
const { User } = require("../models");

// In a real app we'd use bcrypt. For demo simplicity and speed, we mock hashing.
const hashPassword = (pw) => Buffer.from(pw).toString('base64');
const checkPassword = (pt, hashed) => Buffer.from(pt).toString('base64') === hashed;

// ─── POST /api/auth/register ──────────────────────────────────────────────────
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!email || !password) return res.status(400).json({ success: false, error: "Email and password are required." });

    const existing = await User.findOne({ email });
    if (existing) return res.status(400).json({ success: false, error: "Email already in use." });

    const user = await User.create({
      name: name || email.split("@")[0],
      email,
      password: hashPassword(password),
      preferences: [],
    });

    res.json({ success: true, user: { id: user._id, name: user.name, email: user.email, preferences: user.preferences } });
  } catch (err) {
    if (err.name === "MongoNotConnectedError") return res.status(500).json({ success: false, error: "Database inactive." });
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    const { email, password, googleId } = req.body;

    if (googleId) {
      // Mock Google Login / Auto-Registration
      let user = await User.findOne({ googleId });
      if (!user) {
        user = await User.create({ name: email?.split("@")[0] || "Google User", email, googleId, preferences: [] });
      }
      return res.json({ success: true, user: { id: user._id, name: user.name, email: user.email, preferences: user.preferences } });
    }

    if (!email || !password) return res.status(400).json({ success: false, error: "Email and password are required." });

    const user = await User.findOne({ email });
    if (!user || !checkPassword(password, user.password)) {
      return res.status(401).json({ success: false, error: "Invalid credentials." });
    }

    res.json({ success: true, user: { id: user._id, name: user.name, email: user.email, preferences: user.preferences } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── POST /api/auth/preferences ───────────────────────────────────────────────
router.post("/preferences", async (req, res) => {
  try {
    const { userId, preferences } = req.body;
    if (!userId || !Array.isArray(preferences)) return res.status(400).json({ success: false, error: "Invalid input." });

    const user = await User.findByIdAndUpdate(userId, { preferences }, { new: true });
    if (!user) return res.status(404).json({ success: false, error: "User not found." });

    res.json({ success: true, preferences: user.preferences });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;

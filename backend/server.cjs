require("dotenv").config({
  path: require("path").join(__dirname, ".env")
});

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");

const {
  initializeApp,
  applicationDefault
} = require("firebase-admin/app");

const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

initializeApp({
  credential: applicationDefault(),
  projectId: process.env.FIREBASE_PROJECT_ID
});

const db = getFirestore();
const auth = getAuth();
const app = express();

app.use(helmet());

app.use(cors({
  origin: (process.env.FRONTEND_ORIGIN || "").split(",").map(s => s.trim())
}));

app.use(express.json({ limit: "100kb" }));

app.use(rateLimit({
  windowMs: 60 * 1000,
  limit: 120
}));

const allowedRoles = [
  "round1", "round2", "round3",
  "round4", "round5", "admin"
];

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Authentication required."
      });
    }

    const token = header.slice(7);
    const decoded = await auth.verifyIdToken(token, true);

    const snapshot = await db.collection("users")
      .doc(decoded.uid).get();

    const user = snapshot.data();

    if (
      !user ||
      user.active !== true ||
      !allowedRoles.includes(user.role)
    ) {
      return res.status(403).json({
        error: "Access denied."
      });
    }

    req.user = {
      uid: decoded.uid,
      role: user.role
    };

    next();

  } catch (error) {
    return res.status(401).json({
      error: "Invalid or expired session."
    });
  }
}

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "Vistar Recruitment API"
  });
});

app.get("/api/me", requireAuth, (req, res) => {
  res.json(req.user);
});

app.get("/api/candidates", requireAuth, async (req, res) => {
  try {
    let query = db.collection("candidates");

    if (req.user.role !== "admin") {
      query = query.where(
        "accessibleRounds",
        "array-contains",
        req.user.role
      );
    }

    const snapshot = await query.get();

    const candidates = snapshot.docs.map(doc => ({
      ...doc.data(),
      id: doc.id
    }));

    res.json({ candidates });

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      error: "Unable to load candidates."
    });
  }
});

require("./evaluationRoutes.cjs")(app, db, requireAuth);

require("./applicationRoutes.cjs")(app, db);

require("./resumeRoutes.cjs")(app, db, requireAuth);

const port = process.env.PORT || 5000;

app.listen(port, "0.0.0.0", () => {
  console.log("Vistar Recruitment API running");
  console.log(`http://localhost:${port}`);
});






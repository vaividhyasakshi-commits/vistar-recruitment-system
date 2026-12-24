const supabase = require("./supabase.cjs");

module.exports = function registerResumeRoutes(app, db, requireAuth) {

  app.get("/api/candidates/:id/resume", requireAuth, async (req, res) => {
    try {
      const snapshot = await db.collection("candidates")
        .doc(req.params.id).get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: "Candidate not found." });
      }

      const candidate = snapshot.data();

      if (
        req.user.role !== "admin" &&
        !candidate.accessibleRounds?.includes(req.user.role)
      ) {
        return res.status(403).json({ error: "Access denied." });
      }

      if (!candidate.resumePath) {
        return res.status(404).json({ error: "Resume unavailable." });
      }

      const { data, error } = await supabase.storage
        .from(process.env.SUPABASE_BUCKET || "resumes")
        .createSignedUrl(candidate.resumePath, 60);

      if (error) throw error;

      res.set("Cache-Control", "no-store");

      res.json({
        url: data.signedUrl
      });

    } catch (error) {
      console.error("Resume access failed:", error.message);

      res.status(500).json({
        error: "Unable to open resume."
      });
    }
  });
};

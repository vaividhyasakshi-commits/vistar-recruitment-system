const { FieldValue } = require("firebase-admin/firestore");
const recruitmentMail = require("./recruitmentMail.cjs");

module.exports = function registerEvaluationRoutes(
  app, db, requireAuth
) {
  app.post(
    "/api/candidates/:id/evaluate",
    requireAuth,
    async (req, res) => {
      try {
        const { assessmentConfig } = await import(
          "../src/config/assessmentConfig.js"
        );

        const role = req.user.role;
        const config = assessmentConfig[role];

        if (!config) {
          return res.status(403).json({
            error: "Assessment access denied."
          });
        }

        const {
          scores, remarks, decision,
          observer, expectedVersion
        } = req.body;

        if (
          !["advance", "hold", "reject"].includes(decision) ||
          typeof remarks !== "string" ||
          !remarks.trim() ||
          remarks.length > 3000 ||
          !scores ||
          typeof scores !== "object" ||
          !Number.isInteger(expectedVersion)
        ) {
          return res.status(400).json({
            error: "Invalid assessment details."
          });
        }

        if (
          config.observers &&
          !config.observers.includes(observer)
        ) {
          return res.status(400).json({
            error: "Select a valid observer."
          });
        }

        const verifiedScores = {};
        let total = 0;

        for (const [name, max] of config.criteria) {
          const score = scores[name];

          if (
            !Number.isInteger(score) ||
            score < 0 ||
            score > max
          ) {
            return res.status(400).json({
              error: `Invalid score for ${name}`
            });
          }

          verifiedScores[name] = score;
          total += score;
        }

        const ref = db.collection("candidates")
          .doc(req.params.id);

        const result = await db.runTransaction(async tx => {
          const snapshot = await tx.get(ref);

          if (!snapshot.exists) {
            throw new Error("NOT_FOUND");
          }

          const candidate = snapshot.data();
          const history = candidate.evaluations || [];

          if (
            candidate.currentRound !== role ||
            !["pending", "hold"].includes(candidate.status)
          ) {
            throw new Error("ROUND_CONFLICT");
          }

          if (history.length !== expectedVersion) {
            throw new Error("ROUND_CONFLICT");
          }

          if (
            role === "round4" &&
            history.some(e =>
              e.role === role &&
              e.observer === observer &&
              e.decision === "advance"
            )
          ) {
            throw new Error("OBSERVER_COMPLETED");
          }

          const evaluation = {
            id: require("node:crypto").randomUUID(),
            role,
            observer: config.observers ? observer : null,
            scores: verifiedScores,
            total,
            maxScore: config.maxScore,
            remarks: remarks.trim(),
            decision,
            evaluatedBy: req.user.uid,
            evaluatedAt: new Date().toISOString()
          };

          const evaluations = [...history, evaluation];

          const update = {
            evaluations,
            updatedAt: FieldValue.serverTimestamp()
          };

          if (decision === "reject") {
            update.status = "rejected";

          } else if (decision === "hold") {
            update.status = "hold";

          } else {
            const readyToAdvance = true;

            if (!readyToAdvance) {
              update.status = "pending";

            } else if (config.nextRound) {
              update.currentRound = config.nextRound;
              update.status = "pending";

              update.accessibleRounds =
                FieldValue.arrayUnion(config.nextRound);

            } else {
              update.status = "selected";
              update.currentRound = "admin";
            }
          }

          tx.update(ref, update);
          const emailStatus = recruitmentMail.enqueue(tx, db, ref, candidate, evaluation, update, role);

          return {
            status: update.status,
            currentRound: update.currentRound || role,
            emailStatus
          };
        });

        res.json({
          success: true,
          ...result
        });

      } catch (error) {
        if (error.message === "NOT_FOUND") {
          return res.status(404).json({
            error: "Candidate not found."
          });
        }

        if (error.message === "ROUND_CONFLICT") {
          return res.status(409).json({
            error: "Candidate has changed. Reopen the profile."
          });
        }

        if (error.message === "OBSERVER_COMPLETED") {
          return res.status(409).json({
            error: "This observer has already completed the assessment."
          });
        }

        console.error(error);

        res.status(500).json({
          error: "Unable to save assessment."
        });
      }
    }
  );
};


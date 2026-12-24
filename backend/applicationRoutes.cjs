const multer = require("multer");
const { rateLimit } = require("express-rate-limit");
const { randomUUID } = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const supabase = require("./supabase.cjs");
const { parseResume } = require("./resumeParser.cjs");

const bucket = process.env.SUPABASE_BUCKET || "resumes";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 12,
    fieldSize: 1024,
    parts: 14
  }
});

const applicationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    error: "Too many applications. Please try again later."
  }
});

module.exports = function registerApplicationRoutes(app, db) {

  app.post(
    "/api/apply",
    applicationLimiter,
    upload.single("resume"),
    async (req, res) => {

      let uploadedPath = null;
      let committed = false;

      try {
        const required = [
          "fullName", "email", "phone", "city",
          "position", "qualification",
          "experience", "noticePeriod"
        ];

        const optional = [
          "subject", "currentOrganisation"
        ];

        const candidate = {};

        for (const field of [...required, ...optional]) {
          const value = req.body[field];

          if (value != null && typeof value !== "string") {
            return res.status(400).json({
              error: `Invalid ${field}.`
            });
          }

          candidate[field] = (value || "").trim();

          if (
            candidate[field].length > 150 ||
            (required.includes(field) && !candidate[field])
          ) {
            return res.status(400).json({
              error: `Please provide valid ${field}.`
            });
          }
        }

        candidate.email = candidate.email.toLowerCase();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate.email)) {
          return res.status(400).json({
            error: "Invalid email address."
          });
        }

        if (!/^\+?[0-9]{10,15}$/.test(candidate.phone)) {
          return res.status(400).json({
            error: "Invalid mobile number."
          });
        }

        candidate.experience = Number(candidate.experience);

        if (
          !Number.isFinite(candidate.experience) ||
          candidate.experience < 0 ||
          candidate.experience > 70
        ) {
          return res.status(400).json({
            error: "Invalid experience."
          });
        }

        if (req.body.consent !== "true" || !req.file) {
          return res.status(400).json({
            error: "Resume and consent are required."
          });
        }

        const file = req.file;

        const isPDF =
          /\.pdf$/i.test(file.originalname) &&
          file.buffer.subarray(0, 5).toString() === "%PDF-";

        const isDOCX =
          /\.docx$/i.test(file.originalname) &&
          file.buffer.subarray(0, 4).equals(
            Buffer.from([0x50, 0x4b, 0x03, 0x04])
          );

        if (!isPDF && !isDOCX) {
          return res.status(400).json({
            error: "Please upload a valid PDF or DOCX."
          });
        }

        const mimeType = isPDF
          ? "application/pdf"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

        const extension = isPDF ? "pdf" : "docx";

        const id = randomUUID();
        const resumePath = `${id}/resume.${extension}`;

        let parsed = {
          text: "",
          extractionStatus: "manual_review_required"
        };

        try {
          parsed = await parseResume(file.buffer, mimeType);
        } catch {
          console.warn("Resume extraction requires manual review.");
        }

        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(resumePath, file.buffer, {
            contentType: mimeType,
            upsert: false
          });

        if (uploadError) throw uploadError;

        uploadedPath = resumePath;

        const summary = [
          "Candidate-provided information:",
          `Position: ${candidate.position}`,
          `Qualification: ${candidate.qualification}`,
          `Experience: ${candidate.experience} years`,
          `Specialisation: ${candidate.subject || "Not provided"}`,
          `Current Organisation: ${candidate.currentOrganisation || "Not provided"}`,
          "",
          parsed.text
            ? "Extracted resume text (preview):\n" + parsed.text.slice(0, 3000)
            : "Resume text could not be extracted. Review original resume."
        ].join("\n");

        await db.collection("candidates").doc(id).create({
          ...candidate,
          resumePath,
          resumeFileName: file.originalname.slice(0, 200),
          resumeMimeType: mimeType,
          resumeSize: file.size,
          resumeText: parsed.text,
          resumeSummary: summary,
          extractionStatus: parsed.extractionStatus,
          currentRound: "round1",
          accessibleRounds: ["round1"],
          status: "pending",
          evaluations: [],
          consent: true,
          isDemo: false,
          createdAt: FieldValue.serverTimestamp()
        });

        committed = true;

        res.status(201).json({
          success: true,
          applicationId: id
        });

      } catch (error) {

        if (uploadedPath && !committed) {
          try {
            await supabase.storage
              .from(bucket)
              .remove([uploadedPath]);
          } catch {
            console.error("Resume cleanup failed.");
          }
        }

        console.error("Application submission failed:", error.message);

        res.status(500).json({
          error: "Unable to submit application. Please try again."
        });
      }
    }
  );

  app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        error: error.code === "LIMIT_FILE_SIZE"
          ? "Resume must not exceed 5 MB."
          : "Invalid application upload."
      });
    }

    next(error);
  });
};

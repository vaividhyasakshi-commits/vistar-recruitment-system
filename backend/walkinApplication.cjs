const multer = require("multer");
const { rateLimit } = require("express-rate-limit");
const { randomUUID, createHash } = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const supabase = require("./supabase.cjs");
const {resumeLimitMb,createAdmission,createResumeExtractor}=require("./registrationCapacity.cjs");
const parseResume=createResumeExtractor();
const admission=createAdmission(3);

const {initial,tokenNumber}=require("./walkinWorkflow.cjs");
const {makeMail,drain}=require("./walkinMail.cjs");
const bucket = process.env.SUPABASE_BUCKET || "resumes";

const maxResumeMb=resumeLimitMb(process.env.MAX_RESUME_MB);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxResumeMb * 1024 * 1024,
    files: 1,
    fields: 32,
    fieldSize: 2048,
    parts: 34
  }
});

const applicationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  message: {
    error: "Too many applications. Please try again later."
  }
});

module.exports = function registerApplicationRoutes(app, db) {

  app.post(
    "/api/walkin/apply",
    applicationLimiter,
    (req,res,next)=>{
      const release=admission.acquire();
      if(!release){res.set("Retry-After","10");return res.status(503).json({error:"Registration is busy. Please wait 10 seconds and submit again."});}
      req.releaseRegistration=release;
      const abort=()=>release();
      req.once("aborted",abort);
      upload.single("resume")(req,res,error=>{
        req.removeListener("aborted",abort);
        if(error){release();return next(error);}
        if(req.aborted){release();return;}
        next();
      });
    },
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
          "subject", "currentOrganisation", "curriculum", "professionalQualification", "gradePreference", "boardsTaught", "source", "teachingEligibility", "certifications", "languages", "digitalTools", "reasonForChange"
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

        const duplicate=db.collection("walkinDuplicate").doc(createHash("sha256").update(candidate.email+"|"+candidate.position.toLowerCase()+"|"+candidate.subject.toLowerCase()).digest("hex"));
        if((await duplicate.get()).exists)return res.status(409).json({error:"An application for this position already exists. Please contact HR for your token."});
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

        const receiptSecret=randomUUID()+randomUUID();
        const mode=process.env.WALKIN_SCREENING_MODE==="before"?"before":"after";
        const ref=db.collection("walkinCandidates").doc(id);
        const counter=db.collection("walkinCounters").doc("sequence");
        const record=await db.runTransaction(async tx=>{
          const [seq,dup]=await Promise.all([tx.get(counter),tx.get(duplicate)]);
          if(dup.exists)throw Object.assign(new Error("An application for this position already exists. Please contact HR for your token."),{status:409});
          const n=(seq.data()?.value||0)+1, token=tokenNumber(n);
          const data={...candidate,...initial(mode),token,receiptSecret,resumePath,resumeFileName:file.originalname.slice(0,200),resumeMimeType:mimeType,resumeSize:file.size,resumeText:String(parsed.text||"").slice(0,12000),resumeSummary:summary,extractionStatus:parsed.extractionStatus,consent:true,createdAt:FieldValue.serverTimestamp(),updatedAtMs:Date.now()};
          tx.set(counter,{value:n});
          tx.create(duplicate,{candidateId:id});
          tx.create(ref,data);
          tx.create(db.collection("walkinMail").doc(id+"-application"),makeMail(data,"application",id));
          return data;
        });
        committed=true;
        res.status(201).json({success:true,applicationId:id,token:record.token,receiptSecret,confirmed:mode==="after"});
        void drain(db);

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

        res.status(error.status||500).json({
          error: error.status?error.message:"Unable to submit application. Please try again."
        });
      } finally {
        req.releaseRegistration?.();
      }
    }
  );

  app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        error: error.code === "LIMIT_FILE_SIZE"
          ? "Resume must not exceed "+maxResumeMb+" MB."
          : "Invalid application upload."
      });
    }

    next(error);
  });
};



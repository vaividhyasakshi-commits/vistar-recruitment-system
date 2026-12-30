const multer = require("multer");
const { rateLimit } = require("express-rate-limit");
const { randomUUID, createHash } = require("node:crypto");
const { FieldValue } = require("firebase-admin/firestore");
const supabase = require("./supabase.cjs");
const {resumeLimitMb,createAdmission,extractResume}=require("./registrationCapacity.cjs");
const {resumeFields}=require("./resumeHighlights.cjs");
const admission=createAdmission(3);
const {accessCode}=require("./walkinStatus.cjs");
const {timingSafeEqual}=require("node:crypto");

const onlineClose=Date.parse("2027-01-06T00:00:00+05:30");
const onsiteClose=Date.parse("2027-01-06T14:00:00+05:30");

function registrationWindow(req,res,next){
  const onsite=req.path==="/api/walkin/onsite";
  const now=Date.now();

  const expected=Buffer.from(process.env.WALKIN_TEST_KEY||"");
  const received=Buffer.from(String(req.get("X-Walkin-Test-Key")||""));

  const testAllowed=onsite&&now<onlineClose&&
    expected.length>=32&&
    expected.length===received.length&&
    timingSafeEqual(expected,received);

  if(onsite&&!testAllowed&&(now<onlineClose||now>=onsiteClose)){
    return res.status(403).json({
      error:"On-spot registration is available on 6 January 2027 until 2 PM."
    });
  }

  if(!onsite&&now>=onlineClose){
    return res.status(403).json({
      error:"Online registration is closed. Please contact the recruitment desk."
    });
  }

  req.onsiteRegistration=onsite;
  req.onsiteTest=testAllowed;
  next();
}

const {initial,tokenNumber}=require("./walkinWorkflow.cjs");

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
  limit: req => req.path==="/api/walkin/onsite" ? 180 : 30,
  message: {
    error: "Too many applications. Please try again later."
  }
});

module.exports = function registerApplicationRoutes(app, db) {

  app.post(
    ["/api/walkin/apply","/api/walkin/onsite"],
    registrationWindow,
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
          parsed = await extractResume(file.buffer, mimeType);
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

        const extracted=resumeFields(parsed);

        const receiptSecret=randomUUID()+randomUUID();
        const mode="before";
        const ref=db.collection("walkinCandidates").doc(id);
        const counter=db.collection("walkinCounters").doc("sequence");
        const record=await db.runTransaction(async tx=>{
          const [seq,dup]=await Promise.all([tx.get(counter),tx.get(duplicate)]);
          if(dup.exists)throw Object.assign(new Error("An application for this position already exists. Please contact HR for your token."),{status:409});
          const n=(seq.data()?.value||0)+1, token=tokenNumber(n);
          const data={...candidate,...initial(mode),
            registrationType:req.onsiteRegistration?"walkin":"online",
            ...(req.onsiteRegistration?{stage:"reception"}:{}),
            ...(req.onsiteTest?{onsiteTest:true}:{}),
            token,receiptSecret,resumePath,resumeFileName:file.originalname.slice(0,200),resumeMimeType:mimeType,resumeSize:file.size,...extracted,consent:true,createdAt:FieldValue.serverTimestamp(),updatedAtMs:Date.now()};
          tx.set(counter,{value:n});
          tx.create(duplicate,{candidateId:id});
          tx.create(ref,data);
          
          return data;
        });
        committed=true;
        res.set("Cache-Control","no-store");
        res.status(201).json({
          success:true,
          applicationId:id,
          ...(req.onsiteRegistration?{
            pass:{
              token:record.token,
              accessCode:accessCode(record)
            }
          }:{}),
          message:req.onsiteRegistration
            ?"Registration successful. Download your entry pass."
            :"Your application has been submitted. We will get back to you soon."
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



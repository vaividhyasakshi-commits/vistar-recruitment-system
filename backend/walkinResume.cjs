const {canSee,project}=require("./walkinWorkflow.cjs");
const {createAdmission,extractResume}=require("./registrationCapacity.cjs");
const {resumeFields}=require("./resumeHighlights.cjs");
const {detectResumeMime}=require("./resumeFormat.cjs");
const retryAdmission=createAdmission(1);
const supabase = require("./supabase.cjs");

module.exports = function registerResumeRoutes(app, db, requireAuth) {

  app.post("/api/walkin/candidates/:id/resume/extract",requireAuth,async(req,res)=>{
    if(!["screening","admin"].includes(req.user.role))return res.status(403).json({error:"Access denied."});
    const release=retryAdmission.acquire();
    if(!release)return res.status(503).json({error:"Another CV is being read. Please try again shortly."});
    try{
      const ref=db.collection("walkinCandidates").doc(req.params.id);
      const snapshot=await ref.get(),candidate=snapshot.data();
      if(!candidate)return res.status(404).json({error:"Candidate not found."});
      if(!canSee(candidate,req.user.role))return res.status(403).json({error:"Access denied."});
      if(!candidate.resumePath)return res.status(404).json({error:"Original CV unavailable."});
      const {data,error}=await supabase.storage.from(process.env.SUPABASE_BUCKET||"resumes").download(candidate.resumePath);
      if(error||!data)throw new Error("CV download failed");
      if(data.size>5*1024*1024)return res.status(400).json({error:"Original CV exceeds the supported re-extraction size."});
      const bytes=Buffer.from(await data.arrayBuffer());
      const detected=detectResumeMime(bytes);
      const parsed=detected?await extractResume(bytes,detected):{text:"",extractionStatus:"manual_review_required",reason:"invalid_file"};
      const extracted=resumeFields(parsed);
      console.log("[CV read]",candidate.token,"bytes:",bytes.length,"format:",detected||"unknown","status:",extracted.extractionStatus,"reason:",extracted.extractionReason||"none");
      if(extracted.extractionReason==="busy")return res.status(503).json({error:"CV extraction is busy. Please try again shortly."});
      const result=await db.runTransaction(async tx=>{
        const latest=(await tx.get(ref)).data();
        if(!latest||latest.resumePath!==candidate.resumePath||!canSee(latest,req.user.role))throw new Error("Candidate changed; refresh.");
        if(extracted.extractionStatus!=="extracted"&&latest.extractionStatus==="extracted"&&latest.resumeText)return latest;
        const update={...extracted,...(detected?{resumeMimeType:detected}:{}),updatedAtMs:Date.now()};tx.update(ref,update);return {...latest,...update};
      });
      res.set("Cache-Control","no-store");
      return res.json({candidate:project({...result,id:ref.id},req.user.role)});
    }catch(e){console.warn("CV re-extraction could not complete.");return res.status(500).json({error:"Unable to re-read CV. Please open the original CV or try again."});}
    finally{release();}
  });

  app.get("/api/walkin/candidates/:id/resume", requireAuth, async (req, res) => {
    try {
      const snapshot = await db.collection("walkinCandidates")
        .doc(req.params.id).get();

      if (!snapshot.exists) {
        return res.status(404).json({ error: "Candidate not found." });
      }

      const candidate = snapshot.data();

      if (
        ["frontdesk","testdesk"].includes(req.user.role) || !canSee(candidate,req.user.role)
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


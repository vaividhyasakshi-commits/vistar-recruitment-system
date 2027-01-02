const {FieldPath}=require("firebase-admin/firestore");
const {canSee,project,transition}=require("./walkinWorkflow.cjs");
const {makeMail,mailStatus}=require("./walkinMailQueue.cjs");

function projectList(c, role) {
  return {
    id: c.id,
    token: c.token,
    fullName: c.fullName,
    position: c.position,
    subject: c.subject || "",
    curriculum: c.curriculum || "",
    stage: c.stage === "testdesk" ? "round2" : c.stage,
    status: c.status,
    attendance: c.attendance,
    version: c.version,
    workflowMode: c.workflowMode,
    registrationType:c.registrationType||"online",
    updatedAtMs: c.updatedAtMs,
    roundDecision:
      (c.evaluations || []).findLast(e => e.role === role)?.decision || "",
    screeningDecision:
      (c.evaluations || []).find(e => e.role === "screening")?.decision || "",
    ...(role !== "frontdesk" ? {email: c.email || ""} : {})
  };
}

module.exports=function(app,db,requireAuth){
 const candidates=db.collection("walkinCandidates");
 const outbox=db.collection("walkinMail");
 const handler=fn=>async(req,res)=>{try{res.set("Cache-Control","no-store");await fn(req,res)}catch(e){if(!e.status)console.error("Walk-in:",e.message);res.status(e.status||500).json({error:e.status?e.message:"Unable to complete request."});}};
 const deny=(msg,status)=>{throw Object.assign(new Error(msg),{status})};
 app.get("/api/walkin/candidates",requireAuth,handler(async(req,res)=>{
  const since=Number(req.query.since)||0, watermark=Date.now()-1500;
  const query=since>0?candidates.where("updatedAtMs",">=",since):candidates;
  const s=await query.select(
    "token","fullName","position","subject","curriculum",
    "stage","status","attendance","version","workflowMode",
    "updatedAtMs","evaluations","email","registrationType"
  ).get();
  const records=s.docs.map(d=>({...d.data(),id:d.id})).filter(c=>canSee(c,req.user.role)).map(c=>projectList(c,req.user.role));
  res.json({candidates:records,watermark});
 }));
 app.get("/api/walkin/candidates/:id",requireAuth,handler(async(req,res)=>{
    const snap=await candidates.doc(req.params.id).get();
    if(!snap.exists)deny("Candidate not found.",404);
    const c={...snap.data(),id:snap.id};
    if(!canSee(c,req.user.role))deny("Access denied.",403);
    res.json({candidate:project(c,req.user.role)});
  }));
  app.get("/api/walkin/token/:id/:secret",handler(async(req,res)=>{
  const d=await candidates.doc(req.params.id).get(),c=d.data();
  if(!c||!c.receiptSecret||c.receiptSecret!==req.params.secret)deny("Token not found.",404);
  const admitted=c.registrationType==="walkin"||c.workflowMode!=="before"||c.evaluations?.some(e=>e.role==="screening"&&e.decision==="advance");
  res.json({token:c.token,fullName:c.fullName,position:c.position,subject:c.subject,confirmed:!!admitted&&c.status!=="rejected",status:c.status,eventDate:process.env.WALKIN_DATE||"",reportingTime:process.env.WALKIN_TIME||""});
 }));
 app.post("/api/walkin/candidates/:id/action",requireAuth,handler(async(req,res)=>{
  const ref=candidates.doc(req.params.id);
  const result=await db.runTransaction(async tx=>{
   const snap=await tx.get(ref);if(!snap.exists)deny("Candidate not found.",404);
   const c=snap.data();
   const {update,notice}=transition(c,req.user.role,req.body);
   const last=update.timeline.at(-1);last.actor=req.user.uid;
   if(req.body.action==="evaluate")update.evaluations.at(-1).evaluatedBy=req.user.uid;
   tx.update(ref,update);
   if(["screening_advance","screening_reject"].includes(notice))tx.create(outbox.doc(ref.id+"-"+update.version),makeMail({...c,...update},notice,ref.id));
   return projectList({...c,...update,id:ref.id},req.user.role);
  });
  res.json({candidate:result});
 }));
 app.get("/api/walkin/mail",requireAuth,handler(async(req,res)=>{
  if(req.user.role!=="admin")deny("Access denied.",403);
  if(req.query.summary==="1")return res.json(mailStatus());
  if(req.query.candidateId!==undefined){
   const id=req.query.candidateId;
   if(typeof id!=="string"||!id||id.length>100||id.includes("/"))deny("Invalid candidate ID.",400);
   const [candidate,messages]=await Promise.all([candidates.doc(id).get(),outbox.where("candidateId","==",id).get()]);
   if(!candidate.exists)deny("Candidate not found.",404);
   const jobs=messages.docs.map(d=>{const {candidateId,event,to,subject,body,status,attempts,lastError,createdAtMs,sentAt}=d.data();return {id:d.id,candidateId,event,to,subject,body,status,attempts,lastError,createdAtMs,sentAt};}).sort((a,b)=>(a.createdAtMs||0)-(b.createdAtMs||0)||a.id.localeCompare(b.id));
   return res.json({candidate:project({...candidate.data(),id},"admin"),jobs,...mailStatus()});
  }
  let q=outbox.orderBy("createdAtMs","desc").orderBy(FieldPath.documentId(),"desc");
  if(req.query.cursor){
   const after=await outbox.doc(String(req.query.cursor)).get();
   if(!after.exists)deny("Email page cursor expired; refresh.",400);
   q=q.startAfter(after);
  }
  const s=await q.limit(101).get();
  const docs=s.docs.slice(0,100);
  res.json({nextCursor:s.size>100?docs.at(-1).id:null,jobs:docs.map(d=>{const {candidateId,event,to,name,token,subject,status,attempts,lastError,createdAtMs}=d.data();return {id:d.id,candidateId,event,to,name,token,subject,status,attempts,lastError,createdAtMs}}),...mailStatus()});
 }));
 app.post("/api/walkin/mail/retry",requireAuth,handler(async(req,res)=>{
  if(req.user.role!=="admin")deny("Access denied.",403);
  if(req.body.id){
   const ref=outbox.doc(String(req.body.id));
   await db.runTransaction(async tx=>{const d=await tx.get(ref);if(!d.exists||d.data().deliveryChannel!=="screening-worker-v1"||d.data().status!=="failed")deny("Only confirmed failures can be retried.",409);tx.update(ref,{status:"pending"});});
  }
  res.json({success:true});
 }));
 
 // Render can sleep; processing resumes on incoming requests and while the instance is awake.
 
};



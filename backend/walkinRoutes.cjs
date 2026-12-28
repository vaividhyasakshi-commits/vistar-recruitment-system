const {randomUUID}=require("node:crypto");
const {canSee,project,transition}=require("./walkinWorkflow.cjs");
const {makeMail,drain}=require("./walkinMail.cjs");
module.exports=function(app,db,requireAuth){
 const candidates=db.collection("walkinCandidates");
 const outbox=db.collection("walkinMail");
 const handler=fn=>async(req,res)=>{try{res.set("Cache-Control","no-store");await fn(req,res)}catch(e){if(!e.status)console.error("Walk-in:",e.message);res.status(e.status||500).json({error:e.status?e.message:"Unable to complete request."});}};
 const deny=(msg,status)=>{throw Object.assign(new Error(msg),{status})};
 app.get("/api/walkin/candidates",requireAuth,handler(async(req,res)=>{
  const since=Number(req.query.since)||0, watermark=Date.now()-1500;
  const query=since>0?candidates.where("updatedAtMs",">=",since):candidates;
  const s=await query.get();
  const records=s.docs.map(d=>({...d.data(),id:d.id})).filter(c=>canSee(c,req.user.role)).map(c=>project(c,req.user.role));
  res.json({candidates:records,watermark});
 }));
 app.get("/api/walkin/token/:id/:secret",handler(async(req,res)=>{
  const d=await candidates.doc(req.params.id).get(),c=d.data();
  if(!c||!c.receiptSecret||c.receiptSecret!==req.params.secret)deny("Token not found.",404);
  const admitted=c.workflowMode!=="before"||c.evaluations?.some(e=>e.role==="screening"&&e.decision==="advance");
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
   if(notice)tx.create(outbox.doc(ref.id+"-"+update.version),makeMail({...c,...update},notice,ref.id));
   return project({...c,...update,id:ref.id},req.user.role);
  });
  res.json({candidate:result});void drain(db);
 }));
 app.get("/api/walkin/mail",requireAuth,handler(async(req,res)=>{
  if(req.user.role!=="admin")deny("Access denied.",403);
  const s=await outbox.orderBy("createdAtMs","desc").limit(5000).get();
  res.json({jobs:s.docs.map(d=>{const {candidateId,event,to,name,token,subject,status,attempts,lastError,createdAtMs}=d.data();return {id:d.id,candidateId,event,to,name,token,subject,status,attempts,lastError,createdAtMs}}),configured:!!(process.env.BREVO_API_KEY&&process.env.BREVO_SENDER_EMAIL)});
 }));
 app.post("/api/walkin/mail/retry",requireAuth,handler(async(req,res)=>{
  if(req.user.role!=="admin")deny("Access denied.",403);
  if(req.body.id){
   const ref=outbox.doc(String(req.body.id));
   await db.runTransaction(async tx=>{const d=await tx.get(ref);if(!d.exists||d.data().status!=="failed")deny("Only confirmed failures can be retried.",409);tx.update(ref,{status:"pending"});});
  }
  void drain(db);res.json({success:true});
 }));
 // Render can sleep; processing resumes on incoming requests and while the instance is awake.
 const interval=setInterval(()=>void drain(db),60000);interval.unref();
};

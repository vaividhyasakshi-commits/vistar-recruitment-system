const { FieldValue } = require("firebase-admin/firestore");
const templates={
 application:["Application received","Thank you for applying to Kothari International School, Noida. Your application has been received. Keep your candidature token for verification."],
 screening_advance:["Candidature accepted","Your candidature has been accepted for the position applied for. Please retain your token and follow the recruitment team's instructions."],
 screening_reject:["Application status update","We have reviewed your candidature. At present, we do not have a suitable opening for your skill set. Thank you for your interest; we may consider your profile for future opportunities subject to our retention policy."],
 round1_advance:["Round 1 qualified","Congratulations! You have qualified for the next round with the subject expert. Please report to the subject expert for your manual written test and assessment."],
 round1_reject:["Round 1 result","We regret to inform you that you have not qualified for the preliminary screening round. Thank you for your time and interest."],
 round2_advance:["Subject assessment qualified","Congratulations! You have qualified in the subject assessment and are invited to the final HR discussion."],
 round2_reject:["Subject assessment result","We regret to inform you that you have not qualified for the subject assessment round. Thank you for participating."],
 hr_advance:["Classroom demo invitation","Congratulations! You have been selected for a classroom demonstration. Your demo date and time will be communicated separately."],
 hr_reject:["HR assessment result","We regret to inform you that we will not be proceeding with your candidature at this stage. Thank you for your interest."]
};
function makeMail(c,event,id){
 const [subject,original]=templates[event]; let text=original;
 if(event==="application"&&c.workflowMode!=="before")text+=" Your entry token is confirmed for gate and reception verification; it is not a hiring decision.";
 if(event==="application"&&c.workflowMode==="before")text+=" This is an acknowledgement only; please wait for a confirmed walk-in invitation.";
 if(event==="screening_advance"&&c.workflowMode==="before")text+=" You are invited to attend the walk-in interview. Present your confirmed token at the main gate.";
 const base=(process.env.PUBLIC_PORTAL_URL||"").replace(/\/$/,"");
 const link=base&&c.receiptSecret?base+"/token/"+encodeURIComponent(id)+"/"+encodeURIComponent(c.receiptSecret):"";
 return {candidateId:id,event,to:c.email,name:c.fullName,token:c.token,subject,body:"Dear "+c.fullName+",\n\n"+text+"\n\nCandidature number: "+c.token+"\nPosition: "+c.position+(c.subject?" ("+c.subject+")":"")+(event==="hr_advance"?"\nDemo topic: "+c.demoTopic:"")+(link&&["application","screening_advance"].includes(event)?"\nView / download your token: "+link:"")+"\n\nRegards,\nHuman Resources\nKothari International School, Noida",smtpEligible:true,status:"pending",attempts:0,createdAtMs:Date.now()};
}

const nodemailer = require("nodemailer");

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ""));
}

function configured() {
  return Boolean(
    validEmail(process.env.SMTP_USER) &&
    process.env.SMTP_APP_PASSWORD
  );
}

function transport() {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: String(process.env.SMTP_APP_PASSWORD || "").replace(/\s/g, "")
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000
  });
}

async function sendSmtp(job) {
  if (!validEmail(job.to)) {
    throw Object.assign(new Error("Invalid candidate email"), {
      confirmedFailure: true
    });
  }

  try {
    const result = await transport().sendMail({
      from: {
        name: "Kothari International School - Recruitment",
        address: process.env.SMTP_USER
      },
      to: job.to,
      replyTo: "career@kotharischool.edu.in",
      subject: job.subject,
      text: String(job.body || "") +
        "\n\nThis is a system-generated email. Please do not reply to the sending address. For assistance, contact career@kotharischool.edu.in."
    });

    if (!result.accepted || !result.accepted.length) {
      throw Object.assign(new Error("Recipient not accepted"), {
        confirmedFailure: true
      });
    }

    console.log("[SMTP] Accepted by Gmail:", job.event, job.token);
    return result;

  } catch (error) {
    if (
      error.code === "EAUTH" ||
      error.code === "EENVELOPE" ||
      Number(error.responseCode) >= 400
    ) {
      error.confirmedFailure = true;
    }
    throw error;
  }
}

function mailStatus(){
 const ready=configured();
 const enabled=["test","live"].includes(process.env.SMTP_MODE);
 const testRecipient=process.env.SMTP_MODE==="test"?String(process.env.SMTP_TEST_TO||"").trim().toLowerCase():"";
 return {configured:ready,enabled,mode:!enabled?"disabled":process.env.SMTP_MODE,testRecipient};
}
let running=false, pauseUntil=0, lastRecovery=0;
function portalOrigin(){
 const u=new URL(process.env.PUBLIC_PORTAL_URL||"");
 if(u.protocol!=="https:"&&!(u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname)))throw new Error("PUBLIC_PORTAL_URL must be HTTPS or localhost for testing.");
 return u.href.replace(/\/$/,"");
}
async function drain(db,max=15){
 const state=mailStatus();
 if(running||!state.configured||!state.enabled||Date.now()<pauseUntil)return;
 if(state.mode==="test"&&!validEmail(state.testRecipient))return;
 running=true;
 try{
  // Validate portal URL and OAuth before claiming any messages.
  let portal="";try{const url=portalOrigin();if(url.startsWith("https://"))portal=url;}catch{}
  const cap=Math.max(1,Math.min(400,Number(process.env.SMTP_DAILY_LIMIT)||400));
  const quota=db.collection("walkinMailQuota").doc("smtpRolling24h");
  const q=db.collection("walkinMail").where("smtpEligible","==",true);
  // A Render restart may interrupt a claimed message. Never blindly resend it.
  if(Date.now()-lastRecovery>300000){
   lastRecovery=Date.now();
   const claimed=await q.where("status","==","sending").limit(100).get();
   for(const doc of claimed.docs){
    if(Number(doc.data().lastAttemptAt||0)>Date.now()-600000)continue;
    await db.runTransaction(async tx=>{
     const snap=await tx.get(doc.ref),job=snap.data();
     if(job?.status==="sending"&&Number(job.lastAttemptAt||0)<=Date.now()-600000)tx.update(doc.ref,{status:"uncertain",lastError:"Processing interrupted. Verify Gmail Sent before any resend."});
    });
   }
  }
  const queue=await (state.mode==="test"?q.where("to","==",state.testRecipient).where("status","==","pending").limit(max):q.where("status","==","pending").limit(max)).get();
  for(const doc of queue.docs.filter(d=>d.data().status==="pending").slice(0,max)){
   const job=await db.runTransaction(async tx=>{
    const [s,u]=await Promise.all([tx.get(doc.ref),tx.get(quota)]);
    const v=s.data(),now=Date.now();
    if(v?.smtpEligible!==true||v.status!=="pending"||(state.mode==="test"&&v.to!==state.testRecipient))return null;
    const recent=(u.data()?.attemptTimes||[]).filter(t=>Number.isFinite(t)&&t>now-86400000);
    if(recent.length>=cap)return "quota";
    tx.set(quota,{attemptTimes:[...recent,now]});
    tx.update(doc.ref,{status:"sending",attempts:FieldValue.increment(1),lastAttemptAt:now});
    return v;
   });
   if(job==="quota"){pauseUntil=Date.now()+60000;break;}
   if(!job)continue;
   try{
    // Registration jobs created before OAuth setup still obtain a valid token link.
    if(["application","screening_advance"].includes(job.event)){
     const c=(await db.collection("walkinCandidates").doc(job.candidateId).get()).data();
     if(!c?.receiptSecret)throw Object.assign(new Error("Candidate token is unavailable."),{confirmedFailure:true});
     const url=portal?portal+"/token/"+encodeURIComponent(job.candidateId)+"/"+encodeURIComponent(c.receiptSecret):"";
     job.body=String(job.body||"").replace(/\nView \/ download your token: [^\r\n]+/g,"")+(url?"\n\nView / download your token: "+url:"");
    }
    const sent=await sendSmtp(job);
    await doc.ref.update({status:"sent",sentAt:Date.now(),providerId:sent.messageId,provider:"smtp",lastError:""});
   }catch(e){
    const status=e.notAttempted?"pending":e.confirmedFailure?"failed":"uncertain";
    await doc.ref.update({status,lastError:String(e.message||"Delivery could not be confirmed").slice(0,250)});
    if(e.pause||status==="uncertain"){pauseUntil=Date.now()+60000;break;}
   }
  }
 }catch(e){pauseUntil=Date.now()+60000;console.error("Mail queue:",String(e.message).slice(0,250));}finally{running=false;}
}
module.exports={makeMail,drain,mailStatus};

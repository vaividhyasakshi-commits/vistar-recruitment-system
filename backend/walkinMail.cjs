const { FieldValue } = require("firebase-admin/firestore");
const templates={
 application:["Application received","Thank you for applying to Kothari International School, Noida. Your application has been received. Keep your candidature token for verification."],
 screening_advance:["Candidature accepted","Your candidature has been accepted for the position applied for. Please retain your token and follow the recruitment team's instructions."],
 screening_reject:["Application status update","We have reviewed your candidature. At present, we do not have a suitable opening for your skill set. Thank you for your interest; we may consider your profile for future opportunities subject to our retention policy."],
 round1_advance:["Round 1 qualified","Congratulations! You have qualified for the next round with the subject expert. Please report for your written test as directed."],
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
 return {candidateId:id,event,to:c.email,name:c.fullName,token:c.token,subject,body:"Dear "+c.fullName+",\n\n"+text+"\n\nCandidature number: "+c.token+"\nPosition: "+c.position+(c.subject?" ("+c.subject+")":"")+(event==="hr_advance"?"\nDemo topic: "+c.demoTopic:"")+(link&&["application","screening_advance"].includes(event)?"\nView / download your token: "+link:"")+"\n\nRegards,\nHuman Resources\nKothari International School, Noida",status:"pending",attempts:0,createdAtMs:Date.now()};
}
let running=false;
async function drain(db, max=15){
 if(running||!process.env.BREVO_API_KEY||!process.env.BREVO_SENDER_EMAIL)return;
 running=true;
 try{
  const limit=Math.max(1,Math.min(300,Number(process.env.BREVO_DAILY_LIMIT)||300));
  const day=new Date().toISOString().slice(0,10);
  const quota=db.collection("walkinMailQuota").doc(day);
  const queue=await db.collection("walkinMail").where("status","==","pending").limit(max).get();
  for(const doc of queue.docs){
   const job=await db.runTransaction(async tx=>{
    const [s,q]=await Promise.all([tx.get(doc.ref),tx.get(quota)]);
    if(s.data()?.status!=="pending"||(q.data()?.count||0)>=limit)return null;
    tx.set(quota,{count:(q.data()?.count||0)+1},{merge:true});
    tx.update(doc.ref,{status:"sending",attempts:FieldValue.increment(1),lastAttemptAt:Date.now()});
    return s.data();
   });
   if(!job)continue;
   try{
    const response=await fetch("https://api.brevo.com/v3/smtp/email",{method:"POST",headers:{"api-key":process.env.BREVO_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({sender:{name:"Kothari International School, Noida",email:process.env.BREVO_SENDER_EMAIL},to:[{email:job.to,name:job.name}],subject:job.subject,textContent:job.body}),signal:AbortSignal.timeout(15000)});
    const result=await response.json().catch(()=>({}));
    if(response.ok)await doc.ref.update({status:"sent",sentAt:Date.now(),providerId:result.messageId||""});
    else if(response.status===429){await doc.ref.update({status:"pending",lastError:"Provider rate/daily limit reached"});break;}
    else await doc.ref.update({status:"failed",lastError:"Provider HTTP "+response.status});
   }catch{await doc.ref.update({status:"uncertain",lastError:"Delivery could not be confirmed. Check provider before retrying."});}
  }
 }catch(err){console.error("Mail queue:",err.message)}finally{running=false;}
}
module.exports={makeMail,drain};

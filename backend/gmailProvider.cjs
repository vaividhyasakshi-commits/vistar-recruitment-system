const crypto=require("node:crypto");
const EMAIL=/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
const clean=v=>String(v??"").trim();
const apiError=(message,properties={})=>Object.assign(new Error(message),properties);
function configured(env=process.env){
 return !!(clean(env.GMAIL_CLIENT_ID)&&clean(env.GMAIL_CLIENT_SECRET)&&clean(env.GMAIL_REFRESH_TOKEN)&&EMAIL.test(clean(env.GMAIL_SENDER_EMAIL)));
}
function validEmail(value){return EMAIL.test(clean(value))&&!/[\r\n]/.test(String(value));}
function makeRawMessage(job,sender){
 if(!validEmail(job.to)||!validEmail(sender))throw apiError("Invalid recipient or sender email.",{confirmedFailure:true});
 const subject=Buffer.from(String(job.subject||"Recruitment update"),"utf8").toString("base64");
 const body=Buffer.from(String(job.body||""),"utf8").toString("base64").match(/.{1,76}/g)?.join("\r\n")||"";
 return Buffer.from([
  'From: "Kothari International School, Noida" <'+sender+">",
  "To: "+clean(job.to),
  "Subject: =?UTF-8?B?"+subject+"?=",
  "MIME-Version: 1.0",
  "Content-Type: text/plain; charset=UTF-8",
  "Content-Transfer-Encoding: base64",
  "",
  body
 ].join("\r\n"),"utf8").toString("base64url");
}
let cached=null;
async function accessToken(env=process.env,fetcher=fetch){
 const key=crypto.createHash("sha256").update(env.GMAIL_CLIENT_ID+"|"+env.GMAIL_CLIENT_SECRET+"|"+env.GMAIL_REFRESH_TOKEN).digest("hex");
 if(cached?.key===key&&cached.expiresAt>Date.now()+60000)return cached.token;
 let r, data;
 try{
  r=await fetcher("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:env.GMAIL_CLIENT_ID,client_secret:env.GMAIL_CLIENT_SECRET,refresh_token:env.GMAIL_REFRESH_TOKEN,grant_type:"refresh_token"}),signal:AbortSignal.timeout(15000)});
  data=await r.json();
 }catch{throw apiError("Google authorization unavailable; mail not attempted.",{notAttempted:true,pause:true});}
 if(!r.ok||!data.access_token)throw apiError("Gmail authorization failed ("+String(data.error||r.status).replace(/[^a-z0-9_-]/gi,"").slice(0,60)+"). Recheck OAuth credentials.",{notAttempted:true,pause:true});
 cached={key,token:data.access_token,expiresAt:Date.now()+Math.max(60,Number(data.expires_in)||3600)*1000};
 return cached.token;
}
async function sendGmail(job,token,env=process.env,fetcher=fetch){
 const raw=makeRawMessage(job,clean(env.GMAIL_SENDER_EMAIL));
 let r;
 try{r=await fetcher("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({raw}),signal:AbortSignal.timeout(20000)});}
 catch{throw apiError("Delivery could not be confirmed. Check Sent folder before retrying.",{uncertain:true,pause:true});}
 const data=await r.json().catch(()=>({}));
 if(r.ok)return {id:data.id||""};
 const reasons=(data.error?.errors||[]).map(x=>x.reason);
 if(r.status===401){cached=null;throw apiError("Gmail authorization expired; mail not accepted.",{notAttempted:true,pause:true});}
 if(r.status===429||reasons.some(x=>/rateLimit|quotaExceeded|dailyLimit/i.test(x)))throw apiError("Google sending/rate limit reached; queued for later.",{notAttempted:true,pause:true});
 if(r.status>=500)throw apiError("Gmail server error; delivery could not be confirmed. Check Sent folder.",{uncertain:true,pause:true});
 if(r.status===403)throw apiError("Gmail permission denied. Check Workspace policy and OAuth scope.",{notAttempted:true,pause:true});
 throw apiError("Gmail API rejected message (HTTP "+r.status+").",{confirmedFailure:true});
}
module.exports={configured,validEmail,makeRawMessage,accessToken,sendGmail};

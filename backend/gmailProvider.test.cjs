const test=require("node:test"),assert=require("node:assert/strict");
const {configured,makeRawMessage,accessToken,sendGmail}=require("./gmailProvider.cjs");
const env={GMAIL_CLIENT_ID:"test-client",GMAIL_CLIENT_SECRET:"not-a-real-secret",GMAIL_REFRESH_TOKEN:"test-refresh",GMAIL_SENDER_EMAIL:"sender@example.com"};
const job={to:"test@example.com",subject:"Interview – परीक्षा",body:"Hello\nYour token: AAA00001"};
const respond=(status,data)=>({status,ok:status<300,json:async()=>data});
test("Gmail MIME preserves Unicode, quoted From name and body",()=>{
 assert.equal(configured(env),true);
 const raw=Buffer.from(makeRawMessage(job,env.GMAIL_SENDER_EMAIL),"base64url").toString();
 assert.match(raw,/From: "Kothari International School, Noida" <sender@example.com>/);
 assert.match(raw,/To: test@example.com/);
 const subject=raw.match(/Subject: =\?UTF-8\?B\?([^?]+)\?=/)[1];
 assert.equal(Buffer.from(subject,"base64").toString(),job.subject);
 assert.equal(Buffer.from(raw.split("\r\n\r\n")[1],"base64").toString(),job.body);
 assert.throws(()=>makeRawMessage({...job,to:"test@example.com\r\nBcc: second@example.com"},env.GMAIL_SENDER_EMAIL));
});
test("OAuth refresh and Gmail send use expected endpoints and payload",async()=>{
 const token=await accessToken(env,async(url,opts)=>{
  assert.equal(url,"https://oauth2.googleapis.com/token");
  assert.equal(opts.body.get("grant_type"),"refresh_token");
  return respond(200,{access_token:"test-token",expires_in:3600});
 });
 const result=await sendGmail(job,token,env,async(url,opts)=>{
  assert.equal(url,"https://gmail.googleapis.com/gmail/v1/users/me/messages/send");
  assert.equal(opts.headers.Authorization,"Bearer test-token");
  assert.ok(JSON.parse(opts.body).raw);
  return respond(200,{id:"test-message"});
 });
 assert.equal(result.id,"test-message");
});
test("missing OAuth config, rate limit and uncertain delivery handled",async()=>{
 assert.equal(configured({}),false);
 await assert.rejects(accessToken({...env,GMAIL_REFRESH_TOKEN:"invalid"},async()=>respond(400,{error:"invalid_grant"})),e=>e.notAttempted&&e.pause);
 await assert.rejects(sendGmail(job,"fake",env,async()=>respond(429,{})),e=>e.notAttempted&&e.pause);
 await assert.rejects(sendGmail(job,"fake",env,async()=>{throw Error("network")}),e=>e.uncertain&&e.pause);
 await assert.rejects(sendGmail(job,"fake",env,async()=>respond(400,{})),e=>e.confirmedFailure);
});

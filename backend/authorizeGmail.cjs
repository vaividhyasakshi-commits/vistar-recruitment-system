// Run once on an authorised administrator's Windows workstation. Does not send mail.
const fs=require("node:fs"),http=require("node:http"),path=require("node:path"),crypto=require("node:crypto");
const {validEmail}=require("./gmailProvider.cjs");
const [credentialsFile,emailArg]=process.argv.slice(2);
const email=String(emailArg||"").trim().toLowerCase();
const redirect="http://localhost:53682/oauth2callback";
const state=crypto.randomBytes(24).toString("base64url");
const verifier=crypto.randomBytes(48).toString("base64url");
const challenge=crypto.createHash("sha256").update(verifier).digest("base64url");
async function main(){
 if(!credentialsFile||!validEmail(email))throw new Error('Usage: node authorizeGmail.cjs "<downloaded OAuth JSON path>" "official-sender@example.com"');
 const client=JSON.parse(fs.readFileSync(credentialsFile,"utf8")).web;
 if(!client?.client_id||!client.client_secret||!client.redirect_uris?.includes(redirect))throw new Error("Use Web application OAuth JSON containing the exact localhost redirect.");
 const authorize=new URL("https://accounts.google.com/o/oauth2/v2/auth");
 authorize.search=new URLSearchParams({client_id:client.client_id,redirect_uri:redirect,response_type:"code",scope:"openid email https://www.googleapis.com/auth/gmail.send",access_type:"offline",prompt:"consent",login_hint:email,state,code_challenge:challenge,code_challenge_method:"S256"}).toString();
 const dest=path.join(__dirname,".env.gmail.local");
 if(fs.existsSync(dest))throw new Error("Existing .env.gmail.local found. Back it up privately or remove it before re-authorising.");
 let processing=false;
 const server=http.createServer(async(req,res)=>{
  const u=new URL(req.url,redirect);
  if(u.pathname!=="/oauth2callback"){res.writeHead(404);return res.end("Not found");}
  if(u.searchParams.get("state")!==state||processing){res.writeHead(400);return res.end("Invalid or already processed request");}
  processing=true;
  try{
   if(!u.searchParams.get("code"))throw new Error("Google authorization was not granted.");
   const response=await fetch("https://oauth2.googleapis.com/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({code:u.searchParams.get("code"),client_id:client.client_id,client_secret:client.client_secret,redirect_uri:redirect,grant_type:"authorization_code",code_verifier:verifier}),signal:AbortSignal.timeout(15000)});
   const token=await response.json();if(!response.ok||!token.refresh_token||!token.access_token)throw new Error("Refresh token was not issued. Recheck consent settings.");
   const infoResponse=await fetch("https://openidconnect.googleapis.com/v1/userinfo",{headers:{Authorization:"Bearer "+token.access_token},signal:AbortSignal.timeout(15000)});
   const info=await infoResponse.json();
   if(!infoResponse.ok||info.email_verified!==true||String(info.email||"").toLowerCase()!==email)throw new Error("Wrong Google account was authorized. Select the approved sender.");
   if(!String(token.scope||"").split(" ").includes("https://www.googleapis.com/auth/gmail.send"))throw new Error("Gmail send permission was not granted.");
   const lines={GMAIL_CLIENT_ID:client.client_id,GMAIL_CLIENT_SECRET:client.client_secret,GMAIL_REFRESH_TOKEN:token.refresh_token,GMAIL_SENDER_EMAIL:email};
   fs.writeFileSync(dest,Object.entries(lines).map(([k,v])=>k+"="+JSON.stringify(v)).join("\n")+"\n",{mode:0o600,flag:"wx"});
   res.end("Authorization successful. Close this tab. No email has been sent.");
   console.log("Credentials saved privately in backend/.env.gmail.local. Mail remains disabled until explicitly enabled.");
  }catch(e){res.writeHead(400);res.end("Authorization failed; check terminal.");console.error(e.message);process.exitCode=1;}
  finally{server.close();clearTimeout(timeout);}
 });
 const timeout=setTimeout(()=>{server.close();console.error("Authorization timed out. Run again.");process.exitCode=1},600000);
 server.on("error",e=>{clearTimeout(timeout);console.error(e.message);process.exitCode=1});
 server.listen(53682,"localhost",()=>{
  console.log("Open this OAuth URL in your own browser and select the approved sender:\n"+authorize.href);
  if(process.platform==="win32"){require("node:child_process").spawn("rundll32.exe",["url.dll,FileProtocolHandler",authorize.href],{stdio:"ignore",detached:true}).unref();}
 });
}
main().catch(e=>{console.error(e.message);process.exitCode=1});

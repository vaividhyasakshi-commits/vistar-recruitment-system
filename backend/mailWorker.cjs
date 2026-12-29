const path = require("node:path");
const fs = require("node:fs");
const nodemailer = require("nodemailer");
const {createPass} = require("./walkinPass.cjs");
const {emailTemplate} = require("./walkinEmailTemplate.cjs");

require("dotenv").config({
  path:path.join(__dirname,".env"),
  quiet:true
});

const sender = "careers.kis.noida@gmail.com";
const user = String(process.env.SMTP_USER || "").trim();
const password = String(process.env.SMTP_APP_PASSWORD || "").replace(/\s/g,"");
const key = process.env.MAIL_WORKER_KEY || "";
const base = (process.env.MAIL_WORKER_API || "").replace(/\/$/,"");
const testTo = process.env.MAIL_WORKER_TEST_TO || "";

if (user.toLowerCase() !== sender || !password || key.length < 32) {
  console.error("Missing or invalid mail configuration.");
  process.exit(1);
}

const apiUrl = new URL(base);

if (apiUrl.protocol !== "https:" &&
    !(apiUrl.protocol === "http:" &&
      apiUrl.hostname === "localhost")) {
  throw new Error("Invalid worker API URL");
}

const transport = nodemailer.createTransport({
  host:"smtp.gmail.com",
  port:465,
  secure:true,
  auth:{user,pass:password},
  connectionTimeout:20000,
  greetingTimeout:15000,
  socketTimeout:45000
});

const reportDir = path.join(
  process.env.LOCALAPPDATA || require("node:os").tmpdir(),
  "KIS-MailService",
  "reports"
);

fs.mkdirSync(reportDir,{recursive:true});

const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));

async function api(endpoint,data={}) {
  const response = await fetch(
    `${base}/api/walkin/worker/${endpoint}`,
    {
      method:"POST",
      redirect:"error",
      headers:{
        "Content-Type":"application/json",
        "Authorization":`Bearer ${key}`
      },
      body:JSON.stringify(data),
      signal:AbortSignal.timeout(90000)
    }
  );

  if (!response.ok) {
    throw new Error(`API HTTP ${response.status}`);
  }

  return response.json();
}

async function report(result) {
  const file = path.join(reportDir,result.claimId+".json");

  fs.writeFileSync(file,JSON.stringify(result));

  for (let i=0;i<3;i++) {
    try {
      await api("report",result);
      fs.rmSync(file,{force:true});
      return;
    } catch {
      if (i<2) await sleep(5000);
    }
  }

  console.warn("[MAIL] Report saved for retry.");
}

async function recoverReports() {
  for (const name of fs.readdirSync(reportDir)) {
    if (!name.endsWith(".json")) continue;

    try {
      const file = path.join(reportDir,name);
      await api("report",JSON.parse(fs.readFileSync(file,"utf8")));
      fs.rmSync(file,{force:true});
    } catch {
      console.warn("[MAIL] Previous report awaiting confirmation.");
      return false;
    }
  }
  return true;
}

async function processMail() {
  if (!await recoverReports()) return;

  const {job,quotaReached} = await api("claim");

  if (quotaReached) {
    console.log("[MAIL] Daily safety limit reached.");
    return;
  }

  if (!job) {
    console.log("[MAIL] No pending email.");
    return;
  }

  const result = {
    id:job.id,
    claimId:job.claimId,
    status:"failed",
    messageId:""
  };

  let sending = false;

  try {
    if (process.env.MAIL_WORKER_MODE === "test" &&
        job.to.toLowerCase() !== testTo.toLowerCase()) {
      throw new Error("Test recipient mismatch");
    }

    const template = emailTemplate(
      job.candidate,job.event,job.trackingUrl
    );

    const attachments = [];

    if (job.event === "screening_advance") {
      attachments.push({
        filename:`KIS_Interview_Pass_${job.candidate.token}.pdf`,
        content:await createPass(job.candidate),
        contentType:"application/pdf"
      });
    }

    sending = true;

    const info = await transport.sendMail({
      from:{
        name:"Kothari International School - Recruitment",
        address:sender
      },
      to:job.to,
      subject:template.subject,
      text:template.text,
      html:template.html,
      attachments
    });

    result.status = info.accepted?.length ? "sent" : "failed";
    result.messageId = info.messageId || "";

    console.log("[MAIL]",result.status,job.event,job.candidate.token);

  } catch(error) {
    result.status = sending ? "uncertain" : "failed";
    console.error("[MAIL]",result.status,error.code || error.name);
  }

  await report(result);
}

async function main() {
  await transport.verify();
  console.log("[SMTP] Gmail authentication successful.");

  if (process.argv.includes("--verify")) return;

  if (process.argv.includes("--once")) {
    await processMail();
    return;
  }

  while (true) {
    try {
      await processMail();
    } catch(error) {
      console.warn("[MAIL] Connection or processing error.");
    }
    await sleep(30000);
  }
}

main().catch(error=>{
  console.error("[MAIL]",error.code || error.name);
  process.exitCode = 1;
});

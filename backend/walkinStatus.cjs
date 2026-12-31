
const { createHash, timingSafeEqual } = require("node:crypto");
const { rateLimit } = require("express-rate-limit");
const {createPass}=require("./walkinPass.cjs");

function accessCode(candidate) {
  if (!candidate.receiptSecret) return "";
  return createHash("sha256")
    .update("kis-status:" + candidate.receiptSecret)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
}

function equal(a, b) {
  const x = Buffer.from(String(a || ""));
  const y = Buffer.from(String(b || ""));
  return x.length === y.length && timingSafeEqual(x, y);
}

function publicStatus(c) {
  const evaluations = c.evaluations || [];
  const decision = role =>
    evaluations.find(e => e.role === role)?.decision;

  const stage = c.stage === "testdesk" ? "round2" : c.stage;

  const steps = [
    { label: "Application submitted", status: "completed" },
    ...(c.registrationType==="walkin"
      ?[]
      :[{label:"HR screening",status:"completed"}]),
    {
      label: "Reception attendance",
      status: c.attendance === "present" ? "completed" : "pending"
    },
    ...[
      ["round1", "Round 1 - Communication"],
      ["round2", "Round 2 - Subject Assessment"],
      ["hr", "Final HR Discussion"]
    ].map(([role, label]) => ({
      label,
      status: decision(role) === "reject"
        ? "rejected"
        : decision(role) === "advance"
          ? "completed"
          : stage === role && c.status === "active"
            ? "current"
            : "pending"
    }))
  ];

  const locations = {
    reception: process.env.WALKIN_ROOM_RECEPTION || "Reception",
    round1: process.env.WALKIN_ROOM_ROUND1 || "Round 1 assessment desk",
    round2: process.env.WALKIN_ROOM_ROUND2 || "Subject assessment desk",
    hr: process.env.WALKIN_ROOM_HR || "HR assessment desk"
  };

  let headline = c.registrationType==="walkin"
    ?"On-Spot Registration Confirmed"
    :"Selected for Walk-in Interview";
  let message = "Please attend the walk-in interview on 6 January 2027 with your entry pass.";
  let tone = "success";

  if (c.status === "rejected") {
    headline = "Application Status: Not Selected";
    message = "Thank you for your time and interest in Kothari International School, Noida. We are unable to proceed with your candidature. You may leave for the day.";
    tone = "rejected";
  } else if (c.status === "demo_invited") {
    headline = "Selected for Classroom Demo";
    message = "Our HR team will contact you regarding the classroom demonstration.";
  } else if (c.attendance === "present") {
    headline = stage === "round1"
      ? "Attendance Confirmed"
      : stage === "round2"
        ? "Round 1 Cleared"
        : stage === "hr"
          ? "Round 2 Cleared"
          : "Recruitment in Progress";

    message = "Please proceed to " +
      (locations[stage] || "Reception for assistance") + ".";
  }

  return {
    token: c.token,
    fullName: c.fullName,
    position: c.position,
    subject: c.subject || "",
    attendance: c.attendance,
    headline,
    message,
    tone,
    steps,
    eventDate: process.env.WALKIN_DATE || "6 January 2027",
    reportingTime: process.env.WALKIN_TIME || "",
    updatedAtMs: c.updatedAtMs || null
  };
}

function registerStatusRoutes(app, db) {
  const passLimiter=rateLimit({
    windowMs:60000,
    limit:100,
    standardHeaders:true,
    legacyHeaders:false
  });

  app.post("/api/walkin/pass",passLimiter,async(req,res)=>{
    res.set("Cache-Control","no-store");

    const token=String(req.body?.token||"").trim().toUpperCase();
    const code=String(req.body?.code||"").trim().toUpperCase();

    if(!/^AAA[0-9]{5}$/.test(token)||!/^[A-F0-9]{12}$/.test(code)){
      return res.status(400).json({error:"Invalid pass credentials."});
    }

    try{
      const snap=await db.collection("walkinCandidates")
        .where("token","==",token).limit(2).get();

      if(snap.size!==1){
        return res.status(404).json({error:"Pass unavailable."});
      }

      const c=snap.docs[0].data();

      const approved=c.registrationType==="walkin"||
        (c.evaluations||[]).some(
          e=>e.role==="screening"&&e.decision==="advance"
        );

      if(!approved||c.status==="rejected"||!equal(accessCode(c),code)){
        return res.status(404).json({error:"Pass unavailable."});
      }

      const pdf=await createPass({...c,accessCode:code});

      res.set("Content-Type","application/pdf");
      res.set("Content-Disposition",'attachment; filename="KIS_Interview_Pass_'+token+'.pdf"');

      return res.send(pdf);
    }catch(error){
      console.error("Pass generation failed:",error.name);
      return res.status(503).json({error:"Unable to download pass. Please try again."});
    }
  });
  let cache = new Map();
  let lastSync = 0;
  let lastFullSync = 0;
  let inFlight = null;

  // All candidate phones share one cache.
  // Refresh only when the cache is expired and a request arrives.

  async function sync() {
    if (inFlight) return inFlight;
    if (Date.now() - lastSync < 15000 && lastSync) return;

    inFlight = (async () => {
      const started = Date.now();
      const full = !lastFullSync || started-lastFullSync > 600000;

      let query = db.collection("walkinCandidates");

      if (!full) {
        query = query.where(
          "updatedAtMs", ">=", lastSync - 5000
        );
      }

      const snapshot = await query.select(
        "token",
        "fullName",
        "position",
        "subject",
        "attendance",
        "stage",
        "status",
        "evaluations",
        "receiptSecret",
        "registrationType",
        "updatedAtMs"
      ).get();

      const next = full ? new Map() : new Map(cache);

      for (const doc of snapshot.docs) {
        const c = doc.data();

        if (!c.token) continue;

        const approved = c.registrationType==="walkin" || (c.evaluations || []).some(
          e => e.role === "screening" && e.decision === "advance"
        );

        if (!approved || !c.receiptSecret) {
          next.delete(c.token);
          continue;
        }

        next.set(c.token, {
          code: accessCode(c),
          data: publicStatus(c)
        });
      }

      cache = next;
      lastSync = started;
      if (full) lastFullSync = started;
    })();

    try {
      await inFlight;
    } finally {
      inFlight = null;
    }
  }

  const limiter = rateLimit({
    windowMs: 60000,
    limit: 1200,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: "Too many requests. Please try again shortly."
    }
  });

  app.post("/api/walkin/status", limiter, async (req, res) => {
    res.set("Cache-Control", "no-store");

    const token = String(req.body?.token || "").replace(/[\s\u200B-\u200D\uFEFF]/g,"").toUpperCase();
    const code = String(req.body?.code || "").replace(/[\s\u200B-\u200D\uFEFF]/g,"").toUpperCase();

    if (!/^AAA[0-9]{5}$/.test(token) ||
        !/^[A-F0-9]{12}$/.test(code)) {
      return res.status(400).json({
        error: "Please enter your valid token and private access code."
      });
    }

    try {
      await sync();

      const record = cache.get(token);

      if (!record || !equal(record.code, code)) {
        return res.status(404).json({
          error: "Invalid token or access code."
        });
      }

      return res.json(record.data);
    } catch {
      return res.status(503).json({
        error: "Status service is temporarily unavailable. Please try again."
      });
    }
  });
}

module.exports = { registerStatusRoutes, accessCode };


const crypto = require("node:crypto");
const {accessCode} = require("./walkinStatus.cjs");

const CHANNEL = "screening-worker-v1";
const DAY = 86400000;
const LIMIT = 400;
const EVENTS = new Set(["screening_advance","screening_reject"]);

module.exports = function registerMailWorker(app, db) {
  const jobs = db.collection("walkinMail");
  const candidates = db.collection("walkinCandidates");
  const quota = db.collection("walkinMailQuota").doc("smtpRolling24h");
  const email = value => String(value || "").trim().toLowerCase();

  function authorize(req, res, next) {
    const expected = Buffer.from(process.env.MAIL_WORKER_KEY || "");
    const received = Buffer.from(
      String(req.headers.authorization || "").replace(/^Bearer /i,"")
    );

    if (
      expected.length < 32 ||
      received.length !== expected.length ||
      !crypto.timingSafeEqual(expected, received)
    ) {
      return res.status(401).json({error:"Unauthorized worker"});
    }

    res.set("Cache-Control","no-store");
    next();
  }

  let lastRecovery = 0;

  app.post("/api/walkin/worker/claim", authorize, async (req,res) => {
    try {
      const mode = process.env.MAIL_WORKER_MODE || "disabled";
      if (!["test","live"].includes(mode)) {
        return res.json({job:null,mode:"disabled"});
      }

      const testTo = email(process.env.MAIL_WORKER_TEST_TO);
      const start = Number(process.env.MAIL_WORKER_START_MS);
      const trackingUrl = process.env.MAIL_TRACKING_URL || "";
      const url = new URL(trackingUrl);

      if (
        !Number.isSafeInteger(start) || start <= 0 ||
        (mode === "test" && !testTo) ||
        (url.protocol !== "https:" &&
          !(mode === "test" && url.protocol === "http:" &&
            url.hostname === "localhost"))
      ) {
        return res.status(503).json({error:"Worker configuration invalid"});
      }

      if (Date.now() - lastRecovery > 300000) {
        lastRecovery = Date.now();

        const stale = await jobs
          .where("deliveryChannel","==",CHANNEL)
          .where("status","==","sending")
          .limit(100).get();

        for (const doc of stale.docs) {
          await db.runTransaction(async tx => {
            const data = (await tx.get(doc.ref)).data();

            if (data?.status === "sending" &&
                data.claimedAtMs < Date.now() - 600000) {
              tx.update(doc.ref,{
                status:"uncertain",
                lastError:"Delivery confirmation not received"
              });
            }
          });
        }
      }

      let query = jobs
        .where("deliveryChannel","==",CHANNEL)
        .where("status","==","pending");

      if (mode === "test") {
        query = query.where("to","==",testTo);
      }

      const pending = await query.limit(100).get();

      for (const doc of pending.docs) {
        const result = await db.runTransaction(async tx => {
          const snap = await tx.get(doc.ref);
          const job = snap.data();

          if (!job || job.status !== "pending" ||
              job.deliveryChannel !== CHANNEL ||
              !EVENTS.has(job.event) ||
              job.createdAtMs < start) return null;

          if (mode === "test" && email(job.to) !== testTo) {
            return null;
          }

          const candidate = (await tx.get(
            candidates.doc(job.candidateId)
          )).data();

          const quotaData = (await tx.get(quota)).data() || {};
          const now = Date.now();

          const attempts = (quotaData.attemptTimes || [])
            .filter(t => t > now - DAY);

          const expectedDecision = job.event === "screening_advance"
            ? "advance" : "reject";

          const validDecision = candidate?.evaluations?.some(e =>
            e.role === "screening" &&
            e.decision === expectedDecision
          );

          if (!candidate || !validDecision ||
              email(candidate.email) !== email(job.to) ||
              candidate.token !== job.token) {
            tx.update(doc.ref,{
              status:"cancelled",
              lastError:"Candidate details or decision changed"
            });
            return null;
          }

          if (job.event === "screening_advance" &&
              candidate.status === "rejected") {
            tx.update(doc.ref,{
              status:"cancelled",
              lastError:"Invitation no longer valid"
            });
            return null;
          }

          const code = accessCode(candidate);

          if (job.event === "screening_advance" && !code) {
            return null;
          }

          if (attempts.length >= LIMIT) {
            return {quotaReached:true};
          }

          const claimId = crypto.randomUUID();

          tx.set(quota,{
            attemptTimes:[...attempts,now]
          },{merge:true});

          tx.update(doc.ref,{
            status:"sending",
            claimId,
            claimedAtMs:now,
            attempts:Number(job.attempts || 0)+1
          });

          return {
            id:doc.id,
            claimId,
            event:job.event,
            to:job.to,
            trackingUrl,
            candidate:{
              fullName:candidate.fullName,
              token:candidate.token,
              position:candidate.position,
              subject:candidate.subject,
              accessCode:code
            }
          };
        });

        if (result?.quotaReached) {
          return res.json({job:null,quotaReached:true});
        }

        if (result) return res.json({job:result});
      }

      res.json({job:null});
    } catch (error) {
      console.error("[Mail worker claim]",error.code || error.name);
      res.status(503).json({error:"Unable to claim mail"});
    }
  });

  app.post("/api/walkin/worker/report", authorize, async (req,res) => {
    try {
      const {id,claimId,status,messageId} = req.body || {};

      if (typeof id !== "string" || !id ||
          id.includes("/") || id.length > 200 ||
          typeof claimId !== "string" ||
          !["sent","failed","uncertain"].includes(status)) {
        return res.status(400).json({error:"Invalid report"});
      }

      const ref = jobs.doc(id);

      const ok = await db.runTransaction(async tx => {
        const job = (await tx.get(ref)).data();

        if (!job || job.deliveryChannel !== CHANNEL ||
            job.claimId !== claimId) return false;

        if (job.status === status) return true;
        if (!["sending","uncertain"].includes(job.status)) return false;

        tx.update(ref,{
          status,
          messageId:String(messageId || "").slice(0,250),
          completedAtMs:Date.now(),
          lastError:status === "sent" ? "" : "Worker reported "+status
        });

        return true;
      });

      res.status(ok ? 200 : 409).json({ok});
    } catch(error) {
      res.status(503).json({error:"Unable to save report"});
    }
  });
};

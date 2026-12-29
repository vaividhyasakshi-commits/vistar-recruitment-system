const crypto = require("node:crypto");
const {rateLimit} = require("express-rate-limit");

const digest = value =>
  crypto.createHash("sha256").update(value).digest("hex");

module.exports = function registerMailProvisioning(app,db) {

  const limiter = rateLimit({
    windowMs:60000,
    limit:10,
    standardHeaders:true,
    legacyHeaders:false
  });

  app.post("/api/walkin/worker/activate",limiter,async(req,res)=>{
    res.set("Cache-Control","no-store");

    try {
      if(process.env.MAIL_BOOTSTRAP_ENABLED !== "true"){
        return res.status(403).json({error:"Activation disabled"});
      }

      const token = String(req.body?.token || "");
      const installationId = String(req.body?.installationId || "");
      const expected = process.env.MAIL_BOOTSTRAP_TOKEN_SHA256 || "";
      const expires = Number(process.env.MAIL_BOOTSTRAP_EXPIRES_MS);

      if(
        !/^[a-f0-9]{64}$/.test(token) ||
        !/^[a-f0-9]{32}$/.test(installationId) ||
        !/^[a-f0-9]{64}$/.test(expected) ||
        !Number.isSafeInteger(expires) ||
        Date.now() > expires
      ){
        return res.status(403).json({error:"Invalid activation"});
      }

      if(!crypto.timingSafeEqual(
        Buffer.from(digest(token)),
        Buffer.from(expected)
      )){
        return res.status(403).json({error:"Invalid activation"});
      }

      const password = process.env.MAIL_BOOTSTRAP_SMTP_APP_PASSWORD;
      const key = process.env.MAIL_WORKER_KEY;

      if(!password || !key || key.length < 32){
        return res.status(503).json({error:"Activation unavailable"});
      }

      const ref = db.collection("walkinMailProvisioning").doc(expected);
      const installationHash = digest(installationId);

      const allowed = await db.runTransaction(async tx => {
  const doc = await tx.get(ref);
  const data = doc.data() || {};

  const installations = Array.isArray(data.installations)
    ? data.installations
    : data.installationHash
      ? [{
          installationHash:data.installationHash,
          redeemedAtMs:data.redeemedAtMs
        }]
      : [];

  const existing = installations.find(
    item => item.installationHash === installationHash
  );

  if(existing){
    return Date.now() - existing.redeemedAtMs < 600000;
  }

  const configuredMax = Number(
    process.env.MAIL_BOOTSTRAP_MAX_INSTALLS || 5
  );

  const max = Number.isSafeInteger(configuredMax)
    ? Math.min(10,Math.max(1,configuredMax))
    : 5;

  if(installations.length >= max){
    return false;
  }

  tx.set(ref,{
    installations:[
      ...installations,
      {
        installationHash,
        redeemedAtMs:Date.now()
      }
    ]
  },{merge:true});

  return true;
});

if(!allowed){
        return res.status(409).json({error:"Activation already used"});
      }

      res.json({
        password,
        key,
        api:"https://vistar-recruitment-system.onrender.com"
      });

    }catch{
      res.status(503).json({error:"Activation unavailable"});
    }
  });
};


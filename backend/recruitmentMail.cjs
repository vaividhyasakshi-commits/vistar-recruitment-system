const nodemailer = require("nodemailer");
const { FieldValue } = require("firebase-admin/firestore");

const contact = "career@kotharischool.edu.in";
const collection = "recruitmentEmailOutbox";

const rounds = {
  round1: "Preliminary Screening",
  round2: "HOD Subject Assessment",
  round3: "Principal Interaction",
  round4: "Classroom Demo",
  round5: "HR Assessment"
};

const mode = () => process.env.SMTP_MODE || "off";

const validEmail = value =>
  typeof value === "string" &&
  /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(value);

function transport() {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: (process.env.SMTP_APP_PASSWORD || "").replace(/\s/g, "")
    },
    connectionTimeout: 15000,
    socketTimeout: 30000
  });
}

function enqueue(tx, db, ref, candidate, evaluation, update, role) {
  if (evaluation.decision === "hold") return "not_required";

  if (
    evaluation.decision === "advance" &&
    (!update.currentRound || update.currentRound === role)
  ) return "not_required";

  if (!["test", "live"].includes(mode())) return "disabled";

  if (mode() === "live" && candidate.isDemo === true) {
    return "demo_skipped";
  }

  const to = mode() === "test"
    ? process.env.SMTP_TEST_TO
    : candidate.email;

  if (!validEmail(to)) return "invalid_recipient";

  const ids = [
    candidate.applicationId,
    candidate.applicationCode,
    candidate.applicationNumber,
    candidate.applicationNo,
    candidate.candidateId,
    candidate.candidateCode,
    candidate.registrationId,
    candidate.referenceId,
    ref.id
  ].filter(Boolean);

  const reference = ids.find(id =>
    /^[A-Z]{3}\d{2}-\d+$/i.test(String(id))
  ) || ids[0];

  tx.create(db.collection(collection).doc(evaluation.id), {
    candidateId: ref.id,
    reference: String(reference),
    name: candidate.fullName || "Candidate",
    to,
    role,
    nextRound: update.currentRound || null,
    decision: evaluation.decision,
    mode: mode(),
    status: "queued",
    createdAt: FieldValue.serverTimestamp()
  });

  return "queued";
}

function makeMessage(job) {
  const selected = job.decision === "advance";
  const current = rounds[job.role];
  const next = rounds[job.nextRound];

  let subject;
  let message;

  if (selected && next) {
    subject = "Congratulations! Shortlisted for Round " +
      job.nextRound.slice(-1);

    message =
      "Congratulations! You have successfully cleared Round " +
      job.role.slice(-1) + " - " + current +
      " and have been shortlisted for the next round - " +
      next + ". Further instructions will be communicated separately.";

  } else if (selected) {
    subject = "Recruitment Update - Recommended for Selection";

    message =
      "Congratulations! You have successfully completed the HR Assessment and have been recommended for selection. Our HR team will contact you regarding the next steps. This communication is not an employment offer.";

  } else {
    subject = "Update Regarding Your Job Application";

    message =
      "Thank you for your interest in joining Kothari International School. After reviewing your application during " +
      current +
      ", we regret to inform you that your application has not been shortlisted for the next stage. We appreciate your time and wish you success in your future endeavours.";
  }

  return {
    subject,
    text: [
      "Dear " + job.name + ",",
      "",
      "Application ID: " + job.reference,
      "",
      message,
      "",
      "Best regards,",
      "HR Department",
      "Kothari International School, Noida",
      "",
      "This is an automated notification. Please do not reply to this email.",
      "For any recruitment-related queries, please contact:",
      contact
    ].join("\n")
  };
}

function startWorker(db) {
  if (!["test", "live"].includes(mode())) return;

  if (!process.env.SMTP_USER || !process.env.SMTP_APP_PASSWORD) {
    console.error("SMTP credentials missing.");
    return;
  }

  const activeMode = mode();
  const smtp = transport();
  const quota = db.collection("recruitmentEmailControl").doc("rolling24h");
  let busy = false;

  async function processQueue() {
    if (busy) return;
    busy = true;

    try {
      const snapshot = await db.collection(collection)
        .where("status", "==", "queued").get();

      const pending = snapshot.docs
        .filter(doc => doc.data().mode === activeMode)
        .slice(0, 10);

      for (const doc of pending) {
        const job = await db.runTransaction(async tx => {
          const [fresh, counter] = await Promise.all([
            tx.get(doc.ref),
            tx.get(quota)
          ]);

          const data = fresh.data();

          if (!data || data.status !== "queued" ||
              data.mode !== activeMode) return null;

          const now = Date.now();

          const attempts = (counter.data()?.attempts || [])
            .filter(time => time > now - 86400000);

          if (attempts.length >= 400) return null;

          tx.set(quota, {
            attempts: [...attempts, now]
          });

          tx.update(doc.ref, {
            status: "sending",
            startedAt: FieldValue.serverTimestamp()
          });

          return data;
        });

        if (!job) continue;

        try {
          const message = makeMessage(job);

          const info = await smtp.sendMail({
            from: {
              name: "Kothari International School - Recruitment",
              address: process.env.SMTP_USER
            },
            to: job.to,
            replyTo: contact,
            subject: (activeMode === "test" ? "[TEST] " : "") +
              message.subject,
            text: message.text
          });

          if (!info.accepted?.length) {
            throw new Error("SMTP recipient not accepted");
          }

          await doc.ref.update({
            status: "sent",
            messageId: info.messageId,
            sentAt: FieldValue.serverTimestamp()
          });

          console.log("Recruitment email accepted by SMTP.");

        } catch (error) {
          await doc.ref.update({
            status: "review_required",
            errorCode: error.code || "SMTP_ERROR",
            finishedAt: FieldValue.serverTimestamp()
          });

          console.error("Email requires review:", error.code || "SMTP_ERROR");
        }
      }

    } catch (error) {
      console.error("Email worker error:", error.code || error.name);
    } finally {
      busy = false;
    }
  }

  processQueue();
  setInterval(processQueue, 5000);

  console.log("Recruitment SMTP worker active:", activeMode);
}

module.exports = {
  enqueue,
  startWorker,
  transport,
  makeMessage
};

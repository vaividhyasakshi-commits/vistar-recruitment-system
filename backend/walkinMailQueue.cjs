const {accessCode}=require("./walkinStatus.cjs");

const events = new Set([
  "screening_advance",
  "screening_reject"
]);

function makeMail(c, event, id) {
  if (!events.has(event)) {
    throw new Error("Unsupported email event");
  }

  const accepted = event === "screening_advance";

  return {
    candidateId: id,
    event,
    to: c.email,
    name: c.fullName,
    token: c.token,
    ...(accepted ? {accessCode:accessCode(c)} : {}),
    subject: accepted
      ? "Walk-in Interview Invitation"
      : "Application Status Update",
    body: accepted
      ? "You have been shortlisted for the walk-in interview on 6 January 2027."
      : "Thank you for applying. We regret to inform you that your application has not been shortlisted.",
    deliveryChannel: "screening-worker-v1",
    smtpEligible: false,
    status: "pending",
    attempts: 0,
    createdAtMs: Date.now()
  };
}

function mailStatus() {
  return {
    configured: false,
    enabled: false,
    mode: "external-worker",
    testRecipient: ""
  };
}

module.exports = { makeMail, mailStatus };

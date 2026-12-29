function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;",
    '"':"&quot;", "'":"&#39;"
  }[c]));
}

function emailTemplate(candidate, event, trackingUrl) {
  const name = candidate.fullName || candidate.name || "Candidate";
  const token = candidate.token || "";
  const code = candidate.accessCode || "";

  if (!["screening_advance", "screening_reject"].includes(event)) {
    throw new Error("Unsupported email event");
  }

  const accepted = event === "screening_advance";

  if (accepted && (!token || !code || !trackingUrl)) {
    throw new Error("Missing candidate tracking details");
  }

  const subject = accepted
    ? "Walk-in Interview Invitation | Kothari International School"
    : "Application Status | Kothari International School";

  const lines = accepted ? [
    `Dear ${name},`,
    "",
    "Congratulations! You have been shortlisted for the walk-in interview at Kothari International School, Noida.",
    "",
    "Interview Date: 6 January 2027",
    `Candidate Token: ${token}`,
    `Private Access Code: ${code}`,
    "",
    "Your interview entry pass is attached to this email.",
    "Please present it at the main gate.",
    "",
    "Track your interview status:",
    trackingUrl,
    "",
    "Please keep your token and access code confidential."
  ] : [
    `Dear ${name},`,
    "",
    "Thank you for applying to Kothari International School, Noida.",
    "",
    "After reviewing your application, we regret to inform you that you have not been shortlisted for the upcoming walk-in interview.",
    "",
    "We appreciate your interest and wish you success in your future endeavours."
  ];

  lines.push(
    "",
    "Regards,",
    "Human Resources",
    "Kothari International School, Noida",
    "",
    "This is a system-generated email. Please do not reply."
  );

  const text = lines.join("\n");

  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#102b46">
    <h2>Kothari International School</h2>
    <p>Noida | Recruitment Department</p>
    <hr style="border:1px solid #c3a45d">
    ${lines.map(line => line
      ? `<p>${escapeHtml(line)}</p>`
      : "").join("")}
  </div>`;

  return {subject, text, html};
}

module.exports = {emailTemplate};

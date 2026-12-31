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

  if (!["screening_advance","screening_reject"].includes(event)) {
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
    "Congratulations! We are pleased to invite you to the walk-in interview at Kothari International School, Noida.",
    "",
    "Interview Date: Wednesday, 6 January 2027",
    "Interview Window: 10:00 AM to 2:00 PM",
    "Expected Duration: Approximately 3 hours for the complete interview process. Please plan your schedule accordingly.",
    "",
    `Candidate Token: ${token}`,
    `Private Access Code: ${code}`,
    "",
    "Complimentary coffee and cookies will be served.",
    "Candidates are advised to carry their own lunch.",
    "Please bring a hard copy of your resume and submit it at the Front Desk.",
    "",
    "Your interview entry pass is attached. Please present it at the main gate.",
    "",
    "Track your interview status:",
    trackingUrl,
    "",
    "Please keep your token and private access code confidential.",
    "",
    "We look forward to meeting you."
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
    "Warm regards,",
    "Human Resources",
    "Kothari International School, Noida",
    "",
    "This is a system-generated email. Please do not reply."
  );

  const text = lines.join("\n");

  const body = accepted ? `
    <p>Dear <strong>${escapeHtml(name)}</strong>,</p>

    <p>Congratulations! We are pleased to invite you to the
    walk-in interview at Kothari International School, Noida.</p>

    <div style="background:#102b46;color:white;padding:20px;border-radius:8px;text-align:center">
      <div style="font-size:12px;color:#e2c98b">CANDIDATE TOKEN NUMBER</div>
      <div style="font-size:32px;font-weight:bold;letter-spacing:2px">
        ${escapeHtml(token)}
      </div>
      <p style="font-size:14px;margin-bottom:0">
        Private Access Code: <strong>${escapeHtml(code)}</strong>
      </p>
    </div>

    <h3 style="color:#102b46">Interview Details</h3>

    <table style="width:100%;border-collapse:collapse;background:#f5f7fa">
      <tr>
        <td style="padding:12px"><strong>Date</strong></td>
        <td style="padding:12px">Wednesday, 6 January 2027</td>
      </tr>
      <tr>
        <td style="padding:12px"><strong>Time</strong></td>
        <td style="padding:12px">10:00 AM – 2:00 PM</td>
      </tr>
      <tr>
        <td style="padding:12px"><strong>Duration</strong></td>
        <td style="padding:12px">Approximately 3 hours per candidate</td>
      </tr>
      <tr>
        <td style="padding:12px"><strong>Venue</strong></td>
        <td style="padding:12px">Kothari International School, Noida</td>
      </tr>
    </table>

    <h3>Important Instructions</h3>

    <ul style="padding-left:20px;line-height:1.9">
      <li>Please plan your schedule accordingly, allowing approximately 3 hours for the complete interview process.</li>
      <li>Complimentary coffee and cookies will be served.</li>
      <li>Candidates are advised to carry their own lunch.</li>
      <li>Please bring a hard copy of your resume and submit it at the Front Desk.</li>
      <li>Please present the attached interview entry pass at the main gate.</li>
      <li>Keep your token number and private access code confidential.</li>
    </ul>

    <div style="text-align:center;margin:28px 0">
      <a href="${escapeHtml(trackingUrl)}"
        style="display:inline-block;background:#102b46;color:#ffffff;padding:14px 24px;border-radius:6px;text-decoration:none;font-weight:bold">
        Track Interview Status
      </a>
    </div>

    <p>We look forward to meeting you.</p>
  ` : lines.slice(0,-6).map(line =>
    line ? `<p>${escapeHtml(line)}</p>` : ""
  ).join("");

  const html = `
    <div style="font-family:Arial,sans-serif;background:#f4f6f9;padding:20px;color:#102b46;font-size:14px;line-height:1.7">
      <div style="max-width:640px;margin:auto;background:white;border:1px solid #e1e5ea;border-radius:10px;overflow:hidden">
        <div style="background:#102b46;color:white;padding:24px;border-bottom:4px solid #c3a45d">
          <h2 style="margin:0;font-size:22px">Kothari International School</h2>
          <div style="color:#e2c98b">Noida | Recruitment Department</div>
        </div>
        <div style="padding:25px">
          ${body}
          <p>Warm regards,<br>
          <strong>Human Resources</strong><br>
          Kothari International School, Noida</p>
        </div>
        <div style="background:#f4f6f9;text-align:center;padding:15px;font-size:11px;color:#64748b">
          This is a system-generated email. Please do not reply.
        </div>
      </div>
    </div>`;

  return {subject,text,html};
}

module.exports = {emailTemplate};


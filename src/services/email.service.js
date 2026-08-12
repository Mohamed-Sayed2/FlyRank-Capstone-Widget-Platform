const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function sendSubmissionConfirmation({
  recipient,
  widgetTitle,
  submissionData,
}) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY is not configured");
  }

  // Resend test mode:
  // Without a verified domain, emails can only be sent
  // to the email address associated with the Resend account.
  const testRecipient = "mohamed241sayed@gmail.com";

  const fieldsHtml = Object.entries(submissionData || {})
    .map(
      ([key, value]) => `
        <tr>
          <td style="
            padding:12px;
            border:1px solid #ddd;
            font-weight:600;
            background:#f8f9fa;
          ">
            ${escapeHtml(key)}
          </td>

          <td style="
            padding:12px;
            border:1px solid #ddd;
          ">
            ${escapeHtml(String(value ?? ""))}
          </td>
        </tr>
      `
    )
    .join("");

  const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="UTF-8">
        <title>New FlyRank Submission</title>
      </head>

      <body style="
        margin:0;
        padding:30px;
        background:#f5f5f5;
        font-family:Arial,Helvetica,sans-serif;
      ">
        <div style="
          max-width:600px;
          margin:auto;
          background:#ffffff;
          padding:30px;
          border-radius:12px;
        ">

          <h2 style="color:#111827;">
            New Submission
          </h2>

          <p style="color:#555;">
            You received a new submission from
            <strong>
              ${escapeHtml(widgetTitle || "FlyRank Widget")}
            </strong>.
          </p>

          <table style="
            width:100%;
            border-collapse:collapse;
            margin-top:20px;
          ">
            ${fieldsHtml}
          </table>

          <p style="
            margin-top:30px;
            color:#888;
            font-size:13px;
          ">
            This email was sent automatically by FlyRank.
          </p>

        </div>
      </body>
    </html>
  `;

  const result = await resend.emails.send({
    from: "onboarding@resend.dev",
    to: testRecipient,
    subject: `New submission - ${
      widgetTitle || "FlyRank Widget"
    }`,
    html: htmlContent,
  });

  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

module.exports = {
  sendSubmissionConfirmation,
};
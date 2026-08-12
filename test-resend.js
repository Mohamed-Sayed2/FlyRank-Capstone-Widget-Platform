require("dotenv").config();

const { Resend } = require("resend");

const resend = new Resend(process.env.RESEND_API_KEY);

async function testResend() {
  const { data, error } = await resend.emails.send({
    from: "onboarding@resend.dev",
    to: ["mohamed241sayed@gmail.com"],
    subject: "FlyRank Test Email",
    html: `
      <h2>FlyRank Email Test</h2>
      <p>Congrats on sending your first email!</p>
    `,
  });

  if (error) {
    console.error("RESEND ERROR:");
    console.error(error);
    return;
  }

  console.log("EMAIL SENT SUCCESSFULLY:");
  console.log(data);
}

testResend();
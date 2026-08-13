async function sendSubmissionWebhook({ webhookUrl, submission, widget }) {
  const url = webhookUrl || process.env.WEBHOOK_URL;

  if (!url) {
    throw new Error("WEBHOOK_URL is not configured");
  }

  const payload = {
    event: "submission.created",
    submission: {
      id: submission.id,
      widgetId: submission.widgetId,
      widgetPublicId: widget?.publicId || null,
      data: submission.data,
      ipAddress: submission.ipAddress || null,
      country: submission.country || null,
      city: submission.city || null,
      userAgent: submission.userAgent || null,
      createdAt: submission.createdAt,
    },
  };

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "User-Agent": "FlyRank-Capstone/1.0",
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(
      Number(process.env.WEBHOOK_TIMEOUT_MS || 3000)
    ),
  });

  if (!response.ok) {
    throw new Error(
      `Webhook failed with status ${response.status}`
    );
  }

  return {
    status: response.status,
  };
}

module.exports = {
  sendSubmissionWebhook,
};

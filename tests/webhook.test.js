const { sendSubmissionWebhook } = require("../src/services/webhook.service");

describe("webhook service", () => {
  const originalFetch = global.fetch;
  const originalUrl = process.env.WEBHOOK_URL;

  afterEach(() => {
    global.fetch = originalFetch;

    if (originalUrl === undefined) {
      delete process.env.WEBHOOK_URL;
    } else {
      process.env.WEBHOOK_URL = originalUrl;
    }
  });

  test("posts a submission.created payload and accepts a 2xx response", async () => {
    process.env.WEBHOOK_URL = "https://example.com/webhook";

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });

    const submission = {
      id: "submission-1",
      widgetId: "widget-1",
      data: { name: "Alice", email: "alice@example.com" },
      ipAddress: "8.8.8.8",
      country: "United States",
      city: "Mountain View",
      userAgent: "test-agent",
      createdAt: new Date("2026-08-13T12:00:00.000Z"),
    };

    await expect(
      sendSubmissionWebhook({
        submission,
        widget: { publicId: "public-1" },
      })
    ).resolves.toEqual({ status: 200 });

    expect(global.fetch).toHaveBeenCalledTimes(1);
    expect(global.fetch).toHaveBeenCalledWith(
      "https://example.com/webhook",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          "Content-Type": "application/json",
        }),
      })
    );

    const [, options] = global.fetch.mock.calls[0];
    const body = JSON.parse(options.body);

    expect(body).toMatchObject({
      event: "submission.created",
      submission: {
        id: "submission-1",
        widgetId: "widget-1",
        widgetPublicId: "public-1",
        data: submission.data,
      },
    });
  });

  test("non-2xx webhook response throws", async () => {
    process.env.WEBHOOK_URL = "https://example.com/webhook";

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
    });

    await expect(
      sendSubmissionWebhook({
        submission: { id: "submission-2", widgetId: "widget-2", data: {} },
        widget: { publicId: "public-2" },
      })
    ).rejects.toThrow("Webhook failed with status 500");
  });
});

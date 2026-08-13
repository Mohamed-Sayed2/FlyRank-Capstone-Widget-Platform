jest.mock("../src/config/prisma", () => ({
  submissionEvent: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
}));

jest.mock("../src/services/email.service", () => ({
  sendSubmissionConfirmation: jest.fn(),
}));

jest.mock("../src/services/webhook.service", () => ({
  sendSubmissionWebhook: jest.fn(),
}));

const prisma = require("../src/config/prisma");
const { sendSubmissionConfirmation } = require("../src/services/email.service");
const { sendSubmissionWebhook } = require("../src/services/webhook.service");
const { processSubmissionEvent } = require("../src/services/submission-event.service");

describe("safe submission side effects", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("email failure marks the event failed without deleting the submission", async () => {
    const event = {
      id: "event-1",
      type: "EMAIL",
      status: "PENDING",
      submission: {
        id: "submission-1",
        data: { name: "Alice" },
        widget: {
          title: "Contact",
          user: { email: "owner@example.com" },
        },
      },
    };

    prisma.submissionEvent.findUnique.mockResolvedValue(event);
    prisma.submissionEvent.update.mockResolvedValue({
      ...event,
      status: "FAILED",
      error: "Resend unavailable",
    });
    sendSubmissionConfirmation.mockRejectedValue(
      new Error("Resend unavailable")
    );

    await expect(processSubmissionEvent(event.id)).rejects.toMatchObject({
      statusCode: 502,
      eventId: event.id,
    });

    expect(prisma.submissionEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: event.id },
        data: expect.objectContaining({ status: "FAILED" }),
      })
    );
  });
  test("webhook success marks the event successful", async () => {
    const event = {
      id: "webhook-success",
      type: "WEBHOOK",
      status: "PENDING",
      submission: {
        id: "submission-2",
        widgetId: "widget-2",
        data: { name: "Alice", email: "alice@example.com" },
        ipAddress: "8.8.8.8",
        country: "United States",
        city: "Mountain View",
        widget: {
          publicId: "public-widget-2",
          title: "Contact",
          user: { email: "owner@example.com" },
        },
      },
    };

    prisma.submissionEvent.findUnique.mockResolvedValue(event);
    prisma.submissionEvent.update.mockResolvedValue({
      ...event,
      status: "SUCCESS",
      error: null,
    });
    sendSubmissionWebhook.mockResolvedValue({ status: 200 });

    await expect(processSubmissionEvent(event.id)).resolves.toMatchObject({
      status: "SUCCESS",
    });

    expect(sendSubmissionWebhook).toHaveBeenCalledWith(
      expect.objectContaining({
        submission: event.submission,
        widget: event.submission.widget,
      })
    );

    expect(prisma.submissionEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: event.id },
        data: expect.objectContaining({ status: "SUCCESS" }),
      })
    );
  });

  test("webhook failure marks the event failed without breaking the submission flow", async () => {
    const event = {
      id: "webhook-failure",
      type: "WEBHOOK",
      status: "PENDING",
      submission: {
        id: "submission-3",
        widgetId: "widget-3",
        data: { name: "Bob" },
        widget: {
          publicId: "public-widget-3",
          title: "Contact",
          user: { email: "owner@example.com" },
        },
      },
    };

    prisma.submissionEvent.findUnique.mockResolvedValue(event);
    prisma.submissionEvent.update.mockResolvedValue({
      ...event,
      status: "FAILED",
      error: "Webhook server is down",
    });
    sendSubmissionWebhook.mockRejectedValue(
      new Error("Webhook server is down")
    );

    await expect(processSubmissionEvent(event.id)).rejects.toMatchObject({
      statusCode: 502,
      eventId: event.id,
    });

    expect(prisma.submissionEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: event.id },
        data: expect.objectContaining({
          status: "FAILED",
          error: "Webhook server is down",
        }),
      })
    );
  });

});

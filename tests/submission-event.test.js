jest.mock("../src/config/prisma", () => ({
  submissionEvent: {
    findUnique: jest.fn(),
    update: jest.fn(),
  },
}));

jest.mock("../src/services/email.service", () => ({
  sendSubmissionConfirmation: jest.fn(),
}));

const prisma = require("../src/config/prisma");
const { sendSubmissionConfirmation } = require("../src/services/email.service");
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
});

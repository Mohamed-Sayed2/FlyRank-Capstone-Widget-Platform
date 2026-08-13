jest.mock("../src/services/submission-event.service", () => ({
  processSubmissionEvent: jest.fn(),
}));

jest.mock("../src/config/prisma", () => ({
  submissionEvent: {
    update: jest.fn().mockResolvedValue({}),
  },
}));

const { processSubmissionEvent } = require("../src/services/submission-event.service");
const { submissionEvent } = require("../src/config/prisma");
const { enqueueSubmissionEvent } = require("../src/services/submission-event.queue");

describe("submission event background worker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("processes queued side effects outside the request path", async () => {
    processSubmissionEvent.mockResolvedValue({ status: "SUCCESS" });

    enqueueSubmissionEvent("event-123");
    await new Promise((resolve) => setImmediate(resolve));

    expect(processSubmissionEvent).toHaveBeenCalledWith("event-123");
  });

  test("retries a failed job and resets it to pending", async () => {
    processSubmissionEvent
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce({ status: "SUCCESS" });

    enqueueSubmissionEvent("event-retry");
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(submissionEvent.update).toHaveBeenCalledWith({
      where: { id: "event-retry" },
      data: { status: "PENDING", error: null },
    });
    expect(processSubmissionEvent).toHaveBeenCalledTimes(2);
  });
});

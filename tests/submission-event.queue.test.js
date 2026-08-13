const prisma = require("../src/config/prisma");

jest.mock("../src/config/prisma", () => ({
  submissionEvent: {
    update: jest.fn(),
  },
}));

jest.mock("../src/services/submission-event.service", () => ({
  processSubmissionEvent: jest.fn(),
}));

const {
  processSubmissionEvent,
} = require("../src/services/submission-event.service");

const {
  enqueueSubmissionEvent,
} = require("../src/services/submission-event.queue");

describe("Submission Event Queue", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("should process a submission event successfully", async () => {
    processSubmissionEvent.mockResolvedValueOnce({
      status: "SUCCESS",
    });

    enqueueSubmissionEvent("event-success");

    await new Promise((resolve) => setImmediate(resolve));

    expect(processSubmissionEvent).toHaveBeenCalledWith(
      "event-success"
    );
  });

  test("should retry failed submission events", async () => {
    processSubmissionEvent
      .mockRejectedValueOnce(new Error("temporary failure"))
      .mockResolvedValueOnce({
        status: "SUCCESS",
      });

    enqueueSubmissionEvent("event-retry");

    await new Promise((resolve) => setImmediate(resolve));

    await new Promise((resolve) => setTimeout(resolve, 350));

    await new Promise((resolve) => setImmediate(resolve));

    expect(processSubmissionEvent).toHaveBeenCalledTimes(2);

    expect(prisma.submissionEvent.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: "event-retry",
        },
        data: {
          status: "PENDING",
          error: null,
        },
      })
    );
  });
});
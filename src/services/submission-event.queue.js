const prisma = require("../config/prisma");
const { processSubmissionEvent } = require("./submission-event.service");

const queue = [];
let workerRunning = false;
const MAX_RETRIES = Number(process.env.EVENT_MAX_RETRIES || 3);
const RETRY_DELAY_MS = Number(process.env.EVENT_RETRY_DELAY_MS || 250);

function enqueueSubmissionEvent(eventId, attempt = 0) {
  queue.push({ eventId, attempt });
  scheduleWorker();
}

function scheduleWorker() {
  if (workerRunning) return;
  workerRunning = true;

  setImmediate(async () => {
    try {
      const job = queue.shift();
      if (!job) return;

      try {
        await processSubmissionEvent(job.eventId);
      } catch (error) {
        if (job.attempt < MAX_RETRIES) {
          try {
            await prisma.submissionEvent.update({
              where: { id: job.eventId },
              data: { status: "PENDING", error: null },
            });
          } catch (updateError) {
            if (updateError?.code !== "P2025") {
              console.error(
                "[Submission Event] Failed to reset retry state:",
                updateError.message
              );
              return;
            }
            // Event was already removed; do not keep retrying a missing record.
            return;
          }

          setTimeout(
            () => enqueueSubmissionEvent(job.eventId, job.attempt + 1),
            RETRY_DELAY_MS * (job.attempt + 1)
          );
        } else {
          console.error(
            `[Submission Event] Job failed permanently after ${MAX_RETRIES + 1} attempts:`,
            error.message
          );
        }
      }
    } finally {
      workerRunning = false;
      if (queue.length > 0) scheduleWorker();
    }
  });
}

function getQueueSize() {
  return queue.length;
}

module.exports = {
  enqueueSubmissionEvent,
  getQueueSize,
};

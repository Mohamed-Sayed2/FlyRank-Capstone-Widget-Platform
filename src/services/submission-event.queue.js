const prisma = require("../config/prisma");
const {
  processSubmissionEvent,
} = require("./submission-event.service");

const queue = [];
const retryTimers = new Set();

let workerRunning = false;
let shuttingDown = false;

const MAX_RETRIES = Number(
  process.env.EVENT_MAX_RETRIES || 3
);

const RETRY_DELAY_MS = Number(
  process.env.EVENT_RETRY_DELAY_MS || 250
);

function enqueueSubmissionEvent(eventId, attempt = 0) {
  if (shuttingDown) {
    return;
  }

  queue.push({
    eventId,
    attempt,
  });

  scheduleWorker();
}

function scheduleWorker() {
  if (workerRunning || shuttingDown) {
    return;
  }

  workerRunning = true;

  setImmediate(async () => {
    try {
      if (shuttingDown) {
        return;
      }

      const job = queue.shift();

      if (!job) {
        return;
      }

      try {
        await processSubmissionEvent(job.eventId);
      } catch (error) {
        if (
          job.attempt < MAX_RETRIES &&
          !shuttingDown
        ) {
          try {
            await prisma.submissionEvent.update({
              where: {
                id: job.eventId,
              },
              data: {
                status: "PENDING",
                error: null,
              },
            });
          } catch (updateError) {
            if (updateError?.code !== "P2025") {
              console.error(
                "[Submission Event] Failed to reset retry state:",
                updateError.message
              );
            }

            return;
          }

          if (!shuttingDown) {
            const delay =
              RETRY_DELAY_MS *
              (job.attempt + 1);

            const timer = setTimeout(() => {
              retryTimers.delete(timer);

              if (!shuttingDown) {
                enqueueSubmissionEvent(
                  job.eventId,
                  job.attempt + 1
                );
              }
            }, delay);

            retryTimers.add(timer);
          }
        } else if (!shuttingDown) {
          console.error(
            `[Submission Event] Job failed permanently after ${
              MAX_RETRIES + 1
            } attempts:`,
            error.message
          );
        }
      }
    } finally {
      workerRunning = false;

      if (
        queue.length > 0 &&
        !shuttingDown
      ) {
        scheduleWorker();
      }
    }
  });
}

function getQueueSize() {
  return queue.length;
}

async function shutdownQueue() {
  shuttingDown = true;

  // Cancel scheduled retries
  for (const timer of retryTimers) {
    clearTimeout(timer);
  }

  retryTimers.clear();

  // Remove jobs that haven't started
  queue.length = 0;

  // Give an already-running job a chance to finish
  while (workerRunning) {
    await new Promise((resolve) =>
      setTimeout(resolve, 10)
    );
  }
}

function resetQueueForTests() {
  shuttingDown = false;
}

module.exports = {
  enqueueSubmissionEvent,
  getQueueSize,
  shutdownQueue,
  resetQueueForTests,
};
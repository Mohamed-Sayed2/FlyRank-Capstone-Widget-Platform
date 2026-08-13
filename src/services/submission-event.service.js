const prisma = require("../config/prisma");

const {
  sendSubmissionConfirmation,
} = require("./email.service");
const {
  sendSubmissionWebhook,
} = require("./webhook.service");

async function processSubmissionEvent(eventId) {
  const event = await prisma.submissionEvent.findUnique({
    where: {
      id: eventId,
    },
    include: {
      submission: {
        include: {
          widget: {
            include: {
              user: true,
            },
          },
        },
      },
    },
  });

  if (!event) {
    const error = new Error("Submission event not found");
    error.statusCode = 404;
    throw error;
  }

  if (event.status !== "PENDING") {
    return event;
  }

  try {
    if (event.type === "EMAIL") {
      const submissionData = event.submission.data;

      // Email of the Widget owner
      const recipient = event.submission.widget.user.email;

      if (!recipient) {
        throw new Error(
          "Widget owner does not have an email address"
        );
      }

      await sendSubmissionConfirmation({
        recipient,
        widgetTitle: event.submission.widget.title,
        submissionData,
      });
    }

    if (event.type === "NOTIFICATION") {
      // Reserved for future internal notifications.
    }

    if (event.type === "WEBHOOK") {
      await sendSubmissionWebhook({
        submission: event.submission,
        widget: event.submission.widget,
      });
    }

    const updatedEvent = await prisma.submissionEvent.update({
      where: {
        id: event.id,
      },
      data: {
        status: "SUCCESS",
        error: null,
      },
    });

    return updatedEvent;
  } catch (error) {
    const failedEvent = await prisma.submissionEvent.update({
      where: {
        id: event.id,
      },
      data: {
        status: "FAILED",
        error: error.message,
      },
    });

    console.error(
      `[Submission Event] ${event.type} failed:`,
      error.message
    );

    const processingError = new Error(error.message);
    processingError.statusCode = 502;
    processingError.eventId = failedEvent.id;
    throw processingError;
  }
}

module.exports = {
  processSubmissionEvent,
};
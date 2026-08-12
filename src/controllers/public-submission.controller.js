const prisma = require("../config/prisma");
const {
  processSubmissionEvent,
} = require("../services/submission-event.service");

async function createSubmission(req, res, next) {
  try {
    const { widgetId, data } = req.body;

    if (!widgetId) {
      return res.status(400).json({
        success: false,
        message: "widgetId is required",
      });
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return res.status(400).json({
        success: false,
        message: "Submission data is required",
      });
    }

    const widget = await prisma.widget.findUnique({
      where: {
        publicId: widgetId,
      },
    });

    if (!widget) {
      return res.status(404).json({
        success: false,
        message: "Widget not found",
      });
    }

    if (widget.status !== "ACTIVE") {
      return res.status(400).json({
        success: false,
        message: "Widget is inactive",
      });
    }

    // Create submission + initial event in one transaction
    const result = await prisma.$transaction(async (tx) => {
      const submission = await tx.submission.create({
        data: {
          widgetId: widget.id,
          userId: widget.userId,
          data,
          ipAddress: req.ip || null,
          userAgent: req.get("user-agent") || null,
        },
      });

      const event = await tx.submissionEvent.create({
        data: {
          submissionId: submission.id,
          type: "EMAIL",
          status: "PENDING",
        },
      });

      return {
        submission,
        event,
      };
    });

    // Process event after successful transaction
    let processedEvent;

    try {
      processedEvent = await processSubmissionEvent(result.event.id);
    } catch (eventError) {
      console.error(
        "[Submission Event] Processing failed:",
        eventError
      );

      processedEvent = await prisma.submissionEvent.findUnique({
        where: {
          id: result.event.id,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: "Submission created successfully",
      data: {
        submission: result.submission,
        event: processedEvent,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createSubmission,
};
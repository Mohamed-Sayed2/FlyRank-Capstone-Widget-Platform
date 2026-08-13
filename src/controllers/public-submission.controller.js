const prisma = require("../config/prisma");
const { getGeoLocation } = require("../services/geo.service");
const { enqueueSubmissionEvent } = require("../services/submission-event.queue");
const { validateSubmissionData } = require("../validators/submission.validator");

function getClientIp(req) {
  const forwardedFor = req.headers["x-forwarded-for"];

  if (typeof forwardedFor === "string") {
    const firstIp = forwardedFor.split(",")[0].trim();
    if (firstIp) return firstIp;
  }

  return req.ip || null;
}

function getIdempotencyKey(req) {
  const value = req.get("Idempotency-Key");
  if (!value) return null;
  const normalized = value.trim();
  return normalized ? normalized.slice(0, 200) : null;
}

async function createSubmission(req, res, next) {
  try {
    const { widgetId, data } = req.body || {};
    const idempotencyKey = getIdempotencyKey(req);

    if (typeof widgetId !== "string" || !widgetId.trim()) {
      return res.status(400).json({
        success: false,
        message: "widgetId is required",
      });
    }

    if (!data || typeof data !== "object" || Array.isArray(data) || Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Submission data is required",
      });
    }

    const honeypot = data.website;
    if (
      honeypot !== undefined &&
      honeypot !== null &&
      String(honeypot).trim() !== ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Spam submission detected",
      });
    }

    const widget = await prisma.widget.findUnique({
      where: { publicId: widgetId.trim() },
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

    if (idempotencyKey) {
      const existing = await prisma.submission.findFirst({
        where: {
          userId: widget.userId,
          widgetId: widget.id,
          idempotencyKey,
        },
        include: {
          events: { orderBy: { createdAt: "desc" } },
        },
      });

      if (existing) {
        return res.status(200).json({
          success: true,
          message: "Submission already processed",
          data: {
            submission: existing,
            event: existing.events[0] || null,
            idempotent: true,
          },
        });
      }
    }

    const cleanedData = validateSubmissionData(widget.fields, data);
    const clientIp = getClientIp(req);
    const geo = await getGeoLocation(clientIp);

    let result;

    try {
      result = await prisma.$transaction(async (tx) => {
        const submission = await tx.submission.create({
          data: {
            widgetId: widget.id,
            userId: widget.userId,
            data: cleanedData,
            ipAddress: clientIp,
            country: geo.country,
            city: geo.city,
            userAgent: req.get("user-agent") || null,
            idempotencyKey,
          },
        });

        const event = await tx.submissionEvent.create({
          data: {
            submissionId: submission.id,
            type: "EMAIL",
            status: "PENDING",
          },
        });

        let webhookEvent = null;

        // Webhook is an optional secondary side effect.
        // It is persisted atomically with the submission when configured.
        if (process.env.WEBHOOK_URL) {
          webhookEvent = await tx.submissionEvent.create({
            data: {
              submissionId: submission.id,
              type: "WEBHOOK",
              status: "PENDING",
            },
          });
        }

        return { submission, event, webhookEvent };
      });
    } catch (error) {
      if (error && error.code === "P2002" && idempotencyKey) {
        const existing = await prisma.submission.findFirst({
          where: {
            userId: widget.userId,
            widgetId: widget.id,
            idempotencyKey,
          },
          include: {
            events: { orderBy: { createdAt: "desc" } },
          },
        });

        if (existing) {
          return res.status(200).json({
            success: true,
            message: "Submission already processed",
            data: {
              submission: existing,
              event: existing.events[0] || null,
              idempotent: true,
            },
          });
        }
      }

      throw error;
    }

    // Secondary side effects are queued after the main DB transaction.
    // They must never block the successful submission response.
    enqueueSubmissionEvent(result.event.id);

    if (result.webhookEvent) {
      enqueueSubmissionEvent(result.webhookEvent.id);
    }

    return res.status(201).json({
      success: true,
      message: "Submission created successfully",
      data: {
        submission: result.submission,
        event: result.event,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createSubmission,
};

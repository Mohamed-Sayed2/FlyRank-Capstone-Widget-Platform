const express = require("express");

const authMiddleware = require("../middleware/auth.middleware");

const widgetController = require("../controllers/widget.controller");

const submissionController = require("../controllers/submission.controller");

const router = express.Router();

/**
 * All widget routes require authentication.
 */
router.use(authMiddleware);

// ==========================================
// Widget Management
// ==========================================

router.post(
  "/",
  widgetController.createWidget
);

router.get(
  "/",
  widgetController.getWidgets
);

// ==========================================
// Widget Submissions
// ==========================================

router.get(
  "/:widgetId/submissions",
  submissionController.getWidgetSubmissions
);

/**
 * IMPORTANT:
 * Export route must be before "/:id"
 */
router.get(
  "/:widgetId/submissions/export",
  submissionController.exportWidgetSubmissions
);

router.get(
  "/:widgetId/submissions/:submissionId",
  submissionController.getSubmissionById
);

// ==========================================
// Single Widget
// ==========================================

router.get(
  "/:id/embed",
  widgetController.getWidgetEmbed
);

router.get(
  "/:id",
  widgetController.getWidget
);

router.put(
  "/:id",
  widgetController.updateWidget
);

router.delete(
  "/:id",
  widgetController.deleteWidget
);

module.exports = router;
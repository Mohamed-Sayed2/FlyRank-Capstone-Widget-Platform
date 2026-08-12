const submissionService = require("../services/submission.service");

async function getWidgetSubmissions(req, res, next) {
  try {
    const { widgetId } = req.params;
    const userId = req.user.id;

    const {
      page = 1,
      limit = 10,
      search = "",
      status = "ALL",
    } = req.query;

    const result = await submissionService.getWidgetSubmissions(
      widgetId,
      userId,
      page,
      limit,
      search,
      status
    );

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

async function getSubmissionById(req, res, next) {
  try {
    const { submissionId } = req.params;
    const userId = req.user.id;

    const submission = await submissionService.getSubmissionById(
      submissionId,
      userId
    );

    return res.status(200).json({
      success: true,
      data: submission,
    });
  } catch (error) {
    next(error);
  }
}

async function exportWidgetSubmissions(req, res, next) {
  try {
    const { widgetId } = req.params;
    const userId = req.user.id;

    const {
      search = "",
      status = "ALL",
    } = req.query;

    const csv = await submissionService.exportWidgetSubmissions(
      widgetId,
      userId,
      search,
      status
    );

    const filename = `flyrank-submissions-${widgetId}.csv`;

    res.setHeader(
      "Content-Type",
      "text/csv; charset=utf-8"
    );

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    return res.status(200).send(csv);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getWidgetSubmissions,
  getSubmissionById,
  exportWidgetSubmissions,
};
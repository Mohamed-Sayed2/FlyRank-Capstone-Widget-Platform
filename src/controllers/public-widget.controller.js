const publicWidgetService = require("../services/public-widget.service");

async function getConfig(req, res, next) {
  try {
    const widget = await publicWidgetService.getPublicWidgetConfig(
      req.params.publicId
    );

    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=300");

    res.json({
      success: true,
      data: widget,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getConfig,
};
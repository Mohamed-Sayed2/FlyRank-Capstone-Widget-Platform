const widgetService = require("../services/widget.service");
const {
  createWidgetSchema,
  updateWidgetSchema,
} = require("../validators/widget.validator");

async function createWidget(req, res, next) {
  try {
    const data = createWidgetSchema.parse(req.body);

    const widget = await widgetService.createWidget(
      req.user.id,
      data
    );

    res.status(201).json({
      success: true,
      data: widget,
    });
  } catch (error) {
    next(error);
  }
}

async function getWidgets(req, res, next) {
  try {
    const widgets = await widgetService.getWidgets(req.user.id);

    res.json({
      success: true,
      data: widgets,
    });
  } catch (error) {
    next(error);
  }
}

async function getWidget(req, res, next) {
  try {
    const widget = await widgetService.getWidgetById(
      req.user.id,
      req.params.id
    );

    if (!widget) {
      return res.status(404).json({
        success: false,
        message: "Widget not found",
      });
    }

    res.json({
      success: true,
      data: widget,
    });
  } catch (error) {
    next(error);
  }
}

async function updateWidget(req, res, next) {
  try {
    const data = updateWidgetSchema.parse(req.body);

    const widget = await widgetService.updateWidget(
      req.user.id,
      req.params.id,
      data
    );

    res.json({
      success: true,
      data: widget,
    });
  } catch (error) {
    next(error);
  }
}

async function deleteWidget(req, res, next) {
  try {
    await widgetService.deleteWidget(
      req.user.id,
      req.params.id
    );

    res.json({
      success: true,
      message: "Widget deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}

async function getWidgetEmbed(req, res, next) {
  try {
    const widget = await widgetService.getWidgetById(
      req.user.id,
      req.params.id
    );

    if (!widget) {
      return res.status(404).json({
        success: false,
        message: "Widget not found",
      });
    }

    const baseUrl =
      (process.env.WIDGET_BASE_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");

    const snippet = `<script src="${baseUrl}/widget.js?id=${encodeURIComponent(
      widget.publicId
    )}"></script>`;

    return res.json({
      success: true,
      data: {
        widgetId: widget.id,
        publicId: widget.publicId,
        snippet,
      },
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createWidget,
  getWidgets,
  getWidget,
  updateWidget,
  deleteWidget,
  getWidgetEmbed,
};
const prisma = require("../config/prisma");

async function getPublicWidgetConfig(publicId) {
  const widget = await prisma.widget.findFirst({
    where: {
      publicId,
      status: "ACTIVE",
    },
    select: {
      publicId: true,
      type: true,
      title: true,
      description: true,
      buttonText: true,
      fields: true,
      displayOptions: true,
      version: true,
    },
  });

  if (!widget) {
    const error = new Error("Widget not found");
    error.statusCode = 404;
    throw error;
  }

  return widget;
}

module.exports = {
  getPublicWidgetConfig,
};
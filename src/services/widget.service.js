const prisma = require("../config/prisma");

async function createWidget(userId, data) {
  return prisma.widget.create({
    data: {
      userId,
      type: data.type,
      title: data.title,
      description: data.description,
      buttonText: data.buttonText,
      fields: data.fields,
      displayOptions: data.displayOptions,
    },
  });
}

async function getWidgets(userId) {
  return prisma.widget.findMany({
    where: {
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

async function getWidgetById(userId, widgetId) {
  return prisma.widget.findFirst({
    where: {
      id: widgetId,
      userId,
    },
  });
}

async function updateWidget(userId, widgetId, data) {
  const widget = await prisma.widget.findFirst({
    where: {
      id: widgetId,
      userId,
    },
  });

  if (!widget) {
    const error = new Error("Widget not found");
    error.statusCode = 404;
    throw error;
  }

  return prisma.widget.update({
    where: {
      id: widgetId,
    },
    data: {
      ...data,
      version: {
        increment: 1,
      },
    },
  });
}

async function deleteWidget(userId, widgetId) {
  const widget = await prisma.widget.findFirst({
    where: {
      id: widgetId,
      userId,
    },
  });

  if (!widget) {
    const error = new Error("Widget not found");
    error.statusCode = 404;
    throw error;
  }

  await prisma.widget.delete({
    where: {
      id: widgetId,
    },
  });

  return true;
}

module.exports = {
  createWidget,
  getWidgets,
  getWidgetById,
  updateWidget,
  deleteWidget,
};
const prisma = require("../config/prisma");

function startOfDay(date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function formatDay(date) {
  return date.toISOString().slice(0, 10);
}

async function getDashboard(userId) {
  const now = new Date();
  const startOfToday = startOfDay(now);
  const startOfLast7Days = new Date(startOfToday);
  startOfLast7Days.setDate(startOfLast7Days.getDate() - 6);

  const [
    widgetsCount,
    submissionsCount,
    todaySubmissions,
    last7DaysSubmissions,
    emailEvents,
    recentSubmissions,
    widgets,
    recentForTimeline,
    perWidgetGroups,
    geoGroups,
  ] = await Promise.all([
    prisma.widget.count({ where: { userId } }),

    prisma.submission.count({ where: { userId } }),

    prisma.submission.count({
      where: { userId, createdAt: { gte: startOfToday } },
    }),

    prisma.submission.count({
      where: { userId, createdAt: { gte: startOfLast7Days } },
    }),

    prisma.submissionEvent.findMany({
      where: { type: "EMAIL", submission: { userId } },
      select: { status: true },
    }),

    prisma.submission.findMany({
      where: { userId },
      include: {
        widget: {
          select: { id: true, publicId: true, title: true },
        },
        events: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),

    prisma.widget.findMany({
      where: { userId },
      select: {
        id: true,
        publicId: true,
        type: true,
        title: true,
        status: true,
        version: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),

    prisma.submission.findMany({
      where: { userId, createdAt: { gte: startOfLast7Days } },
      select: { createdAt: true },
    }),

    prisma.submission.groupBy({
      by: ["widgetId"],
      where: { userId },
      _count: { _all: true },
    }),

    prisma.submission.groupBy({
      by: ["country", "city"],
      where: { userId },
      _count: { _all: true },
    }),
  ]);

  const emails = {
    total: emailEvents.length,
    success: emailEvents.filter((event) => event.status === "SUCCESS").length,
    failed: emailEvents.filter((event) => event.status === "FAILED").length,
    pending: emailEvents.filter((event) => event.status === "PENDING").length,
  };

  const timeline = [];
  for (let index = 0; index < 7; index += 1) {
    const day = new Date(startOfLast7Days);
    day.setDate(day.getDate() + index);
    timeline.push({ date: formatDay(day), submissions: 0 });
  }

  for (const submission of recentForTimeline) {
    const key = formatDay(submission.createdAt);
    const point = timeline.find((item) => item.date === key);
    if (point) point.submissions += 1;
  }

  const widgetMap = new Map(widgets.map((widget) => [widget.id, widget]));
  const perWidget = perWidgetGroups.map((group) => {
    const widget = widgetMap.get(group.widgetId);
    return {
      widgetId: group.widgetId,
      publicId: widget?.publicId || null,
      title: widget?.title || "Unknown widget",
      submissions: group._count._all,
    };
  });

  const geoBreakdown = geoGroups
    .map((group) => ({
      country: group.country || "Unknown",
      city: group.city || "Unknown",
      submissions: group._count._all,
    }))
    .sort((a, b) => b.submissions - a.submissions)
    .slice(0, 20);

  return {
    stats: {
      widgets: widgetsCount,
      submissions: submissionsCount,
      todaySubmissions,
      last7DaysSubmissions,
    },
    emails,
    overTime: timeline,
    perWidget,
    geoBreakdown,
    recentSubmissions,
    widgets,
  };
}

module.exports = { getDashboard };

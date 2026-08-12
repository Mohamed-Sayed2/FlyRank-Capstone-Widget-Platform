const prisma = require("../config/prisma");

async function getDashboard(userId) {
  const now = new Date();

  // Start of today
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  // Last 7 days
  const startOfLast7Days = new Date(now);
  startOfLast7Days.setDate(
    startOfLast7Days.getDate() - 7
  );

  const [
    widgetsCount,
    submissionsCount,
    todaySubmissions,
    last7DaysSubmissions,
    emailEvents,
    recentSubmissions,
    widgets,
  ] = await Promise.all([
    // Total widgets
    prisma.widget.count({
      where: {
        userId,
      },
    }),

    // Total submissions
    prisma.submission.count({
      where: {
        userId,
      },
    }),

    // Today's submissions
    prisma.submission.count({
      where: {
        userId,
        createdAt: {
          gte: startOfToday,
        },
      },
    }),

    // Last 7 days
    prisma.submission.count({
      where: {
        userId,
        createdAt: {
          gte: startOfLast7Days,
        },
      },
    }),

    // Email events
    prisma.submissionEvent.findMany({
      where: {
        type: "EMAIL",
        submission: {
          userId,
        },
      },
      select: {
        status: true,
      },
    }),

    // Recent submissions
    prisma.submission.findMany({
      where: {
        userId,
      },
      include: {
        widget: {
          select: {
            id: true,
            publicId: true,
            title: true,
          },
        },
        events: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 10,
    }),

    // User widgets
    prisma.widget.findMany({
      where: {
        userId,
      },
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
      orderBy: {
        createdAt: "desc",
      },
    }),
  ]);

  const emails = {
    total: emailEvents.length,
    success: emailEvents.filter(
      (event) => event.status === "SUCCESS"
    ).length,
    failed: emailEvents.filter(
      (event) => event.status === "FAILED"
    ).length,
    pending: emailEvents.filter(
      (event) => event.status === "PENDING"
    ).length,
  };

  return {
    stats: {
      widgets: widgetsCount,
      submissions: submissionsCount,
      todaySubmissions,
      last7DaysSubmissions,
    },

    emails,

    recentSubmissions,

    widgets,
  };
}

module.exports = {
  getDashboard,
};
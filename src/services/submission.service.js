const prisma = require("../config/prisma");

/**
 * Escape a value so it is safe inside CSV.
 */
function escapeCsv(value) {
  if (value === null || value === undefined) {
    return "";
  }

  let stringValue = String(value);

  // Handle arrays / objects
  if (typeof value === "object") {
    try {
      stringValue = JSON.stringify(value);
    } catch {
      stringValue = String(value);
    }
  }

  // CSV escaping
  if (
    stringValue.includes(",") ||
    stringValue.includes('"') ||
    stringValue.includes("\n") ||
    stringValue.includes("\r")
  ) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }

  return stringValue;
}

/**
 * Get EMAIL event status.
 */
function getEmailStatus(events = []) {
  const emailEvent = events.find(
    (event) => event.type === "EMAIL"
  );

  return emailEvent?.status || "";
}

/**
 * Get submissions for a widget.
 */
async function getWidgetSubmissions(
  widgetId,
  userId,
  page = 1,
  limit = 10,
  search = "",
  status = "ALL"
) {
  const widget = await prisma.widget.findFirst({
    where: {
      id: widgetId,
      userId,
    },
    select: {
      id: true,
      publicId: true,
      title: true,
    },
  });

  if (!widget) {
    const error = new Error("Widget not found");
    error.statusCode = 404;
    throw error;
  }

  const safePage = Math.max(
    Number(page) || 1,
    1
  );

  const safeLimit = Math.min(
    Math.max(Number(limit) || 10, 1),
    100
  );

  const safeSearch = String(search || "").trim();

  const where = {
    widgetId: widget.id,
  };

  /**
   * Search inside common submission fields.
   */
  if (safeSearch) {
    where.OR = [
      {
        data: {
          path: ["name"],
          string_contains: safeSearch,
        },
      },
      {
        data: {
          path: ["email"],
          string_contains: safeSearch,
        },
      },
      {
        data: {
          path: ["message"],
          string_contains: safeSearch,
        },
      },
    ];
  }

  const skip =
    (safePage - 1) * safeLimit;

  const [submissions, total] =
    await Promise.all([
      prisma.submission.findMany({
        where,

        include: {
          events: {
            orderBy: {
              createdAt: "desc",
            },
          },
        },

        orderBy: {
          createdAt: "desc",
        },

        skip,
        take: safeLimit,
      }),

      prisma.submission.count({
        where,
      }),
    ]);

  let filteredSubmissions =
    submissions;

  /**
   * Filter by email event status.
   */
  if (status !== "ALL") {
    filteredSubmissions =
      submissions.filter((submission) => {
        const emailEvent =
          submission.events.find(
            (event) =>
              event.type === "EMAIL"
          );

        return (
          emailEvent?.status === status
        );
      });
  }

  return {
    widget,
    submissions: filteredSubmissions,

    filters: {
      search: safeSearch,
      status,
    },

    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(
        total / safeLimit
      ),
    },
  };
}

/**
 * Get a single submission.
 */
async function getSubmissionById(
  submissionId,
  userId
) {
  const submission =
    await prisma.submission.findFirst({
      where: {
        id: submissionId,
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
    });

  if (!submission) {
    const error = new Error(
      "Submission not found"
    );

    error.statusCode = 404;

    throw error;
  }

  return submission;
}

/**
 * Dynamic CSV Export.
 *
 * The CSV columns are generated from:
 *
 * 1. Widget fields
 * 2. Any additional submission.data fields
 * 3. System fields
 */
async function exportWidgetSubmissions(
  widgetId,
  userId,
  search = "",
  status = "ALL"
) {
  /**
   * Get widget + fields.
   */
  const widget =
    await prisma.widget.findFirst({
      where: {
        id: widgetId,
        userId,
      },

      select: {
        id: true,
        publicId: true,
        title: true,
        fields: true,
      },
    });

  if (!widget) {
    const error = new Error(
      "Widget not found"
    );

    error.statusCode = 404;

    throw error;
  }

  const safeSearch =
    String(search || "").trim();

  const where = {
    widgetId: widget.id,
  };

  /**
   * Search.
   */
  if (safeSearch) {
    where.OR = [
      {
        data: {
          path: ["name"],
          string_contains: safeSearch,
        },
      },
      {
        data: {
          path: ["email"],
          string_contains: safeSearch,
        },
      },
      {
        data: {
          path: ["message"],
          string_contains: safeSearch,
        },
      },
    ];
  }

  /**
   * Get ALL submissions.
   *
   * Important:
   * CSV export should not use pagination.
   */
  const submissions =
    await prisma.submission.findMany({
      where,

      include: {
        events: {
          orderBy: {
            createdAt: "desc",
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

  /**
   * Filter by email status.
   */
  let filteredSubmissions =
    submissions;

  if (status !== "ALL") {
    filteredSubmissions =
      submissions.filter((submission) => {
        const emailEvent =
          submission.events.find(
            (event) =>
              event.type === "EMAIL"
          );

        return (
          emailEvent?.status === status
        );
      });
  }

  /**
   * ----------------------------------------
   * Build Dynamic Columns
   * ----------------------------------------
   */

  const columns = [];

  /**
   * Add widget fields first.
   */
  if (Array.isArray(widget.fields)) {
    for (const field of widget.fields) {
      if (
        field &&
        typeof field === "object" &&
        field.name
      ) {
        if (
          !columns.includes(field.name)
        ) {
          columns.push(field.name);
        }
      }
    }
  }

  /**
   * Add any extra fields found
   * inside submission.data.
   */
  for (const submission of filteredSubmissions) {
    const data = submission.data;

    if (
      data &&
      typeof data === "object" &&
      !Array.isArray(data)
    ) {
      for (const key of Object.keys(data)) {
        if (!columns.includes(key)) {
          columns.push(key);
        }
      }
    }
  }

  /**
   * ----------------------------------------
   * System Columns
   * ----------------------------------------
   */

  const systemColumns = [
    "id",
    "ipAddress",
    "country",
    "city",
    "createdAt",
    "emailStatus",
  ];

  /**
   * Final column order:
   *
   * Widget fields
   * +
   * extra fields
   * +
   * system fields
   */
  const finalColumns = [
    ...columns,
    ...systemColumns,
  ];

  /**
   * ----------------------------------------
   * CSV Header
   * ----------------------------------------
   */

  const header = finalColumns
    .map((column) => {
      /**
       * Make headers nicer.
       *
       * emailStatus -> Email Status
       * ipAddress   -> IP Address
       */
      const formatted =
        column
          .replace(
            /([A-Z])/g,
            " $1"
          )
          .replace(/^./, (char) =>
            char.toUpperCase()
          );

      return escapeCsv(formatted);
    })
    .join(",");

  /**
   * ----------------------------------------
   * CSV Rows
   * ----------------------------------------
   */

  const rows =
    filteredSubmissions.map(
      (submission) => {
        const data =
          submission.data || {};

        const emailStatus =
          getEmailStatus(
            submission.events
          );

        return finalColumns
          .map((column) => {
            /**
             * Submission data field
             */
            if (
              Object.prototype.hasOwnProperty.call(
                data,
                column
              )
            ) {
              return escapeCsv(
                data[column]
              );
            }

            /**
             * System fields
             */
            switch (column) {
              case "id":
                return escapeCsv(
                  submission.id
                );

              case "ipAddress":
                return escapeCsv(
                  submission.ipAddress
                );

              case "country":
                return escapeCsv(
                  submission.country
                );

              case "city":
                return escapeCsv(
                  submission.city
                );

              case "createdAt":
                return escapeCsv(
                  submission.createdAt
                    .toISOString()
                );

              case "emailStatus":
                return escapeCsv(
                  emailStatus
                );

              default:
                return "";
            }
          })
          .join(",");
      }
    );

  /**
   * UTF-8 BOM.
   *
   * This makes Arabic display
   * correctly in Microsoft Excel.
   */
  return (
    "\uFEFF" +
    [header, ...rows].join("\r\n")
  );
}

module.exports = {
  getWidgetSubmissions,
  getSubmissionById,
  exportWidgetSubmissions,
};
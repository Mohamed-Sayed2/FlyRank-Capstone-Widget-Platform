describe("email and geo behavior", () => {
  beforeEach(() => {
    jest.resetModules();
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.RESEND_FROM_NAME;
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_FROM_EMAIL;
    delete process.env.RESEND_FROM_NAME;
  });

  test("sends to the widget owner and respects configured sender details", async () => {
    process.env.RESEND_API_KEY = "test-key";
    process.env.RESEND_FROM_EMAIL = "noreply@flyrank.example";
    process.env.RESEND_FROM_NAME = "FlyRank";

    const sendMock = jest.fn().mockResolvedValue({
      data: { id: "msg_123" },
      error: null,
    });

    jest.doMock("resend", () => ({
      Resend: jest.fn().mockImplementation(() => ({
        emails: {
          send: sendMock,
        },
      })),
    }));

    const { sendSubmissionConfirmation } = require("../src/services/email.service");

    await sendSubmissionConfirmation({
      recipient: "owner@example.com",
      widgetTitle: "Demo widget",
      submissionData: {
        name: "Alice",
        email: "alice@example.com",
      },
    });

    expect(sendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "owner@example.com",
        from: "FlyRank <noreply@flyrank.example>",
      })
    );
  });

  test("returns null geo values for localhost and falls back cleanly when providers fail", async () => {
    const { getGeoLocation } = require("../src/services/geo.service");

    await expect(getGeoLocation("127.0.0.1")).resolves.toEqual({
      country: null,
      city: null,
    });

    const https = require("https");
    const getSpy = jest.spyOn(https, "get");

    getSpy.mockImplementation((url, options, callback) => {
      const response = {
        statusCode: 500,
        on: (event, handler) => {
          if (event === "data") {
            return null;
          }
          if (event === "end") {
            setImmediate(() => handler());
          }
          return response;
        },
      };

      const request = {
        setTimeout: jest.fn(),
        destroy: jest.fn(),
        on: jest.fn(),
      };

      setImmediate(() => {
        if (callback) {
          callback(response);
        }
      });

      return request;
    });

    await expect(getGeoLocation("8.8.8.8")).resolves.toEqual({
      country: null,
      city: null,
    });
  });
});

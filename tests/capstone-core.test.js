const request = require("supertest");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
jest.setTimeout(30000);
const { generateToken } = require("../src/utils/jwt");
const {
  shutdownQueue,
} = require("../src/services/submission-event.queue");
function makeWidgetData(overrides = {}) {
  return {
    userId: undefined,
    type: "contact",
    title: "Test Widget",
    description: "desc",
    buttonText: "Send",
    fields: [
      { name: "name", label: "Name", type: "text", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "age", label: "Age", type: "number", required: false },
      { name: "message", label: "Message", type: "textarea", required: false },
      { name: "source", label: "Source", type: "select", required: false, options: ["web", "ads"] },
    ],
    displayOptions: { theme: "light" },
    ...overrides,
  };
}

describe("capstone core requirements", () => {
  let user;
  let token;
  let widget;

  beforeAll(async () => {
    const email = `capstone_${Date.now()}@example.com`;
    user = await prisma.user.create({
      data: { email, passwordHash: "placeholder" },
    });
    token = generateToken({ id: user.id, email: user.email });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.submissionEvent.deleteMany({});
    await prisma.submission.deleteMany({});
    await prisma.widget.deleteMany({});
    await prisma.user.deleteMany({});
    await shutdownQueue();
    await prisma.$disconnect();
  });

  async function createDbWidget(overrides = {}) {
    return prisma.widget.create({
      data: makeWidgetData({ userId: user.id, ...overrides }),
    });
  }

  test("public config exposes cache headers and safe fields", async () => {
    const created = await createDbWidget({ publicId: `cache-${Date.now()}` });

    const response = await request(app)
      .get(`/api/public/widgets/${created.publicId}/config`)
      .expect(200);

    expect(response.headers["cache-control"]).toContain("public");
    expect(response.body.data).toMatchObject({
      publicId: created.publicId,
      title: created.title,
      type: created.type,
    });
    expect(response.body.data).not.toHaveProperty("userId");
  });

  test("embed snippet endpoint returns the widget publicId", async () => {
    const created = await createDbWidget({ publicId: `snippet-${Date.now()}` });

    const response = await request(app)
      .get(`/api/widgets/${created.id}/embed`)
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.snippet).toContain("widget.js?id=");
    expect(response.body.data.snippet).toContain(created.publicId);
  });

  test("public submissions reject missing required fields and unknown fields", async () => {
    const created = await createDbWidget({ publicId: `validation-${Date.now()}` });

    await request(app)
      .post("/api/public/submissions")
      .send({ widgetId: created.publicId, data: { email: "user@example.com" } })
      .expect(400);

    await request(app)
      .post("/api/public/submissions")
      .send({
        widgetId: created.publicId,
        data: { name: "User", email: "user@example.com", unexpected: "x" },
      })
      .expect(400);

    await request(app)
      .post("/api/public/submissions")
      .send({
        widgetId: created.publicId,
        data: { name: "User", email: "not-an-email" },
      })
      .expect(400);
  });

  test("honeypot blocks spam before storage", async () => {
    const created = await createDbWidget({ publicId: `spam-${Date.now()}` });

    await request(app)
      .post("/api/public/submissions")
      .send({
        widgetId: created.publicId,
        data: { website: "bot", name: "Bot", email: "bot@example.com" },
      })
      .expect(400);

    const count = await prisma.submission.count({ where: { widgetId: created.id } });
    expect(count).toBe(0);
  });

  test("CORS preflight works for the customer origin", async () => {
    const response = await request(app)
      .options("/api/public/submissions")
      .set("Origin", "http://localhost:5500")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type,idempotency-key")
      .expect(204);

    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5500");
    expect(response.headers["access-control-allow-methods"]).toContain("POST");
  });

  test("disallowed origins are rejected with 403", async () => {
    const response = await request(app)
      .options("/api/public/submissions")
      .set("Origin", "http://evil.example")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "content-type")
      .expect(403);

    expect(response.body.message).toMatch(/CORS origin not allowed/i);
  });

  test("malformed payload never becomes a 500", async () => {
    const response = await request(app)
      .post("/api/public/submissions")
      .send({ widgetId: 123, data: "bad" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  test("oversized payload returns 413 JSON", async () => {
    const payload = {
      widgetId: "does-not-matter",
      data: { name: "x".repeat(60 * 1024) },
    };

    const response = await request(app)
      .post("/api/public/submissions")
      .send(payload);

    expect(response.status).toBe(413);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toMatch(/too large/i);
  });

  test("Provider A failure falls back to Provider B", async () => {
    const { getGeoLocation } = require("../src/services/geo.service");
    const https = require("https");
    const getSpy = jest.spyOn(https, "get");
    let calls = 0;

    getSpy.mockImplementation((url, options, callback) => {
      calls += 1;
      if (calls === 1) {
        const response = {
          statusCode: 500,
          on(event, handler) {
            if (event === "end") process.nextTick(handler);
            return response;
          },
        };
        process.nextTick(() => callback(response));
        return { setTimeout() {}, destroy() {}, on() {} };
      }

      const body = JSON.stringify({ country_name: "Canada", city: "Toronto" });
      const response = {
        statusCode: 200,
        on(event, handler) {
          if (event === "data") process.nextTick(() => handler(body));
          if (event === "end") process.nextTick(handler);
          return response;
        },
      };
      process.nextTick(() => callback(response));
      return { setTimeout() {}, destroy() {}, on() {} };
    });

    await expect(getGeoLocation("8.8.8.8")).resolves.toEqual({
      country: "Canada",
      city: "Toronto",
    });
  });

  test("both geo providers down still allow a submission", async () => {
    const created = await createDbWidget({ publicId: `geo-${Date.now()}` });
    const https = require("https");
    jest.spyOn(https, "get").mockImplementation((url, options, callback) => {
      const response = {
        statusCode: 500,
        on(event, handler) {
          if (event === "end") process.nextTick(handler);
          return response;
        },
      };
      process.nextTick(() => callback(response));
      return { setTimeout() {}, destroy() {}, on() {} };
    });

    const response = await request(app)
      .post("/api/public/submissions")
      .send({
        widgetId: created.publicId,
        data: { name: "Geo User", email: "geo@example.com" },
      })
      .expect(201);

    expect(response.body.data.submission.country).toBeNull();
    expect(response.body.data.submission.city).toBeNull();
  });

  test("idempotency key prevents duplicate submissions", async () => {
    const created = await createDbWidget({ publicId: `idem-${Date.now()}` });
    const key = `idem-${Date.now()}`;
    const payload = {
      widgetId: created.publicId,
      data: { name: "Idempotent", email: "idem@example.com" },
    };

    const first = await request(app)
      .post("/api/public/submissions")
      .set("Idempotency-Key", key)
      .send(payload)
      .expect(201);

    const second = await request(app)
      .post("/api/public/submissions")
      .set("Idempotency-Key", key)
      .send(payload)
      .expect(200);

    expect(second.body.data.idempotent).toBe(true);
    expect(second.body.data.submission.id).toBe(first.body.data.submission.id);

    const count = await prisma.submission.count({
      where: { widgetId: created.id, idempotencyKey: key },
    });
    expect(count).toBe(1);
  });

  test("rate limiter returns 429 after a burst", async () => {
    const created = await createDbWidget({ publicId: `rate-${Date.now()}` });
    const recoveryWidget = await createDbWidget({ publicId: `rate-recovery-${Date.now()}` });
    const payload = {
      widgetId: created.publicId,
      data: { name: "Rate User", email: "rate@example.com" },
    };

    const responses = [];
    for (let index = 0; index < 11; index += 1) {
      responses.push(
        await request(app)
          .post("/api/public/submissions")
          .send(payload)
      );
    }

    expect(responses.some((response) => response.status === 429)).toBe(true);

    // A different widget remains available, proving the service itself is still up.
    await request(app)
      .post("/api/public/submissions")
      .send({
        widgetId: recoveryWidget.publicId,
        data: { name: "Recovery", email: "recovery@example.com" },
      })
      .expect(201);
  });


  test("invalid widget CRUD payload returns 400 instead of 500", async () => {
    const response = await request(app)
      .post("/api/widgets")
      .set("Authorization", `Bearer ${token}`)
      .send({
        type: "contact",
        title: "",
        buttonText: "Send",
        fields: [],
      });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid request data");
  });

  test("dashboard exposes timeline, per-widget stats, and geo breakdown", async () => {
    const response = await request(app)
      .get("/api/dashboard")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);

    expect(Array.isArray(response.body.data.overTime)).toBe(true);
    expect(response.body.data.overTime).toHaveLength(7);
    expect(Array.isArray(response.body.data.perWidget)).toBe(true);
    expect(Array.isArray(response.body.data.geoBreakdown)).toBe(true);
  });

  test("widget script renders a form from fetched configuration", async () => {
    const fs = require("fs");
    const vm = require("vm");
    const script = fs.readFileSync(
      require("path").join(__dirname, "../widget/widget.v1.js"),
      "utf8"
    );

    function createElement(tagName) {
      return {
        tagName,
        style: {},
        children: [],
        attributes: {},
        appendChild(child) {
          this.children.push(child);
          return child;
        },
        setAttribute(name, value) {
          this.attributes[name] = value;
        },
        getAttribute(name) {
          return this.attributes[name] || null;
        },
        addEventListener() {},
        textContent: "",
        value: "",
      };
    }

    const body = createElement("body");
    const currentScript = createElement("script");
    currentScript.src = "http://localhost:3000/widget.v1.js?id=render-test";

    const context = {
      document: {
        currentScript,
        body,
        head: null,
        createElement,
        querySelector: () => currentScript,
      },
      window: { location: { href: "http://localhost:5500/" } },
      URL,
      console,
      fetch: jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          success: true,
          data: {
            publicId: "render-test",
            title: "Render Test",
            description: "Test",
            buttonText: "Send",
            fields: [
              { name: "name", label: "Name", type: "text", required: true },
            ],
          },
        }),
      }),
      setTimeout,
      clearTimeout,
    };

    vm.runInNewContext(script, context);
    await new Promise((resolve) => setImmediate(resolve));

    expect(context.fetch).toHaveBeenCalled();
    expect(body.children).toHaveLength(1);
    expect(body.children[0].id).toBe("flyrank-widget-render-test");
    expect(body.children[0].children.some((child) => child.tagName === "form")).toBe(true);
  });

  test("versioned widget script is served with immutable cache headers", async () => {
    const response = await request(app)
      .get("/widget.v1.js")
      .expect(200);

    expect(response.headers["cache-control"]).toContain("immutable");
    expect(response.text).toContain("website");
  });
});

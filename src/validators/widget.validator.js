const { z } = require("zod");

const widgetFieldSchema = z.object({
  name: z.string().min(1).max(100).regex(/^[A-Za-z_][A-Za-z0-9_-]*$/, "Field name must be alphanumeric, underscore, or hyphen"),
  label: z.string().min(1).max(200),
  type: z.enum([
    "text",
    "email",
    "tel",
    "number",
    "textarea",
    "select",
  ]),
  required: z.boolean().default(false),
  options: z.array(z.string().min(1).max(200)).max(100).optional(),
}).superRefine((field, ctx) => {
  if (field.name.toLowerCase() === "website") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["name"],
      message: "website is reserved for spam protection",
    });
  }

  if (field.type === "select" && (!field.options || field.options.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["options"],
      message: "Select fields require at least one option",
    });
  }
});

const createWidgetSchema = z.object({
  type: z.string().min(1).max(50),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  buttonText: z.string().min(1).max(100),
  fields: z.array(widgetFieldSchema).min(1).max(50).superRefine((fields, ctx) => {
    const seen = new Set();
    fields.forEach((field, index) => {
      if (seen.has(field.name)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [index, "name"],
          message: `Duplicate field name '${field.name}'`,
        });
      }
      seen.add(field.name);
    });
  }),
  displayOptions: z.record(z.string(), z.any()).optional(),
});

const updateWidgetSchema = createWidgetSchema.partial();

module.exports = {
  createWidgetSchema,
  updateWidgetSchema,
};

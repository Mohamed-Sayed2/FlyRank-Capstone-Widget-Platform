const { z } = require("zod");

const createWidgetSchema = z.object({
  type: z.string().min(1).max(50),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  buttonText: z.string().min(1).max(100),
  fields: z.array(
    z.object({
      name: z.string().min(1).max(100),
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
      options: z.array(z.string()).optional(),
    })
  ).min(1),
  displayOptions: z.record(z.string(), z.any()).optional(),
});

const updateWidgetSchema = createWidgetSchema.partial();

module.exports = {
  createWidgetSchema,
  updateWidgetSchema,
};
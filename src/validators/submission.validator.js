const { z } = require("zod");

const RESERVED_FIELDS = new Set(["website"]);
const MAX_FIELD_LENGTH = 5000;

class SubmissionValidationError extends Error {
  constructor(message, details = []) {
    super(message);
    this.name = "SubmissionValidationError";
    this.statusCode = 400;
    this.details = details;
  }
}

function normalizeFieldValue(field, value) {
  if (value === undefined || value === null) {
    return value;
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!field.required && trimmed === "") return undefined;
    return trimmed;
  }

  return value;
}

function buildFieldSchema(field) {
  const name = field.name;
  let schema;

  switch (field.type) {
    case "email":
      schema = z.string().max(320).email("Invalid email address");
      break;

    case "number":
      schema = z.union([
        z.number().finite("Must be a finite number"),
        z.string().regex(/^-?\d+(?:\.\d+)?$/, "Must be a valid number").transform(Number),
      ]);
      break;

    case "textarea":
      schema = z.string().max(MAX_FIELD_LENGTH);
      break;

    case "select":
      schema = z.string().max(MAX_FIELD_LENGTH);
      if (Array.isArray(field.options) && field.options.length > 0) {
        schema = schema.refine(
          (value) => field.options.includes(value),
          `Invalid value for ${name}`
        );
      }
      break;

    case "tel":
    case "text":
    default:
      schema = z.string().max(MAX_FIELD_LENGTH);
      break;
  }

  if (!field.required) {
    schema = schema.optional();
  }

  return schema;
}

function validateSubmissionData(widgetFields, input) {
  if (!Array.isArray(widgetFields) || widgetFields.length === 0) {
    throw new SubmissionValidationError(
      "Widget does not have a valid field configuration"
    );
  }

  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new SubmissionValidationError("Submission data must be an object");
  }

  const fields = widgetFields.filter(
    (field) => field && typeof field === "object" && field.name
  );

  const shape = {};
  const fieldNames = new Set();

  for (const field of fields) {
    if (RESERVED_FIELDS.has(field.name)) {
      throw new SubmissionValidationError(
        `Field name '${field.name}' is reserved for spam protection`
      );
    }

    if (fieldNames.has(field.name)) {
      throw new SubmissionValidationError(
        `Duplicate widget field '${field.name}'`
      );
    }

    fieldNames.add(field.name);
    shape[field.name] = buildFieldSchema(field);
  }

  const normalized = {};
  for (const [key, value] of Object.entries(input)) {
    if (RESERVED_FIELDS.has(key)) continue;
    normalized[key] = normalizeFieldValue(
      fields.find((field) => field.name === key) || { type: "text" },
      value
    );
  }

  const schema = z.object(shape).strict();
  const parsed = schema.safeParse(normalized);

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      path: issue.path,
      message: issue.message,
    }));

    throw new SubmissionValidationError(
      "Submission data failed widget field validation",
      details
    );
  }

  for (const field of fields) {
    if (!field.required) continue;

    const value = parsed.data[field.name];
    if (
      value === undefined ||
      value === null ||
      (typeof value === "string" && value.trim() === "")
    ) {
      throw new SubmissionValidationError(
        `Field '${field.name}' is required`,
        [{ path: [field.name], message: "Required field is missing" }]
      );
    }
  }

  return parsed.data;
}

module.exports = {
  validateSubmissionData,
  SubmissionValidationError,
};

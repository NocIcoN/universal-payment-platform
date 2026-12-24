import { describe, expect, it } from "vitest";
import { ApiError, describeError, errorFromResponse, kindFromStatus, mapFieldErrors } from "@/lib/api/errors";

describe("errorFromResponse", () => {
  it("collects class-validator message arrays", async () => {
    const response = new Response(JSON.stringify({ statusCode: 400, message: ["slug must be longer", "name must be a string"] }), {
      status: 400,
    });
    const error = await errorFromResponse(response);
    expect(error.kind).toBe("validation");
    expect(error.messages).toHaveLength(2);
  });

  it("never reads 5xx bodies", async () => {
    const error = await errorFromResponse(new Response(JSON.stringify({ message: "SELECT * FROM users" }), { status: 500 }));
    expect(error.message).not.toContain("SELECT");
    expect(error.kind).toBe("server");
  });
});

describe("mapFieldErrors", () => {
  it("assigns messages to the field they start with and keeps the rest as form errors", () => {
    const error = new ApiError({
      status: 400,
      kind: "validation",
      message: "x",
      messages: ["slug must contain lowercase letters, numbers, and single hyphens", "contactEmail must be an email", "property foo should not exist"],
    });
    const { fieldErrors, formErrors } = mapFieldErrors(error, ["name", "slug", "contactEmail"]);
    expect(fieldErrors.slug).toMatch(/^Slug must contain/);
    expect(fieldErrors.contactEmail).toMatch(/^ContactEmail/);
    expect(formErrors).toEqual(["property foo should not exist"]);
  });
});

describe("describeError and kindFromStatus", () => {
  it("has a safe message for every kind", () => {
    for (const status of [0, 400, 401, 403, 404, 409, 429, 500, 503, 418]) {
      const message = describeError(new ApiError({ status, kind: kindFromStatus(status), message: "Message supplied by the API" }));
      expect(message.length).toBeGreaterThan(10);
    }
  });

  it("uses Retry-After when present", () => {
    const error = new ApiError({ status: 429, kind: "rate_limited", message: "m", retryAfterSeconds: 30 });
    expect(describeError(error)).toContain("30 seconds");
  });
});

export type ApiErrorKind =
  | "network"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "validation"
  | "rate_limited"
  | "unavailable"
  | "server"
  | "unknown";

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  /** Raw validation messages as returned by the API (class-validator). */
  readonly messages: string[];
  readonly retryAfterSeconds?: number;

  constructor(init: {
    status: number;
    kind: ApiErrorKind;
    message: string;
    messages?: string[];
    retryAfterSeconds?: number;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.kind = init.kind;
    this.messages = init.messages ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds;
  }
}

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status === 502 || status === 503 || status === 504) return "unavailable";
  if (status >= 500) return "server";
  return "unknown";
}

export function networkError(): ApiError {
  return new ApiError({
    status: 0,
    kind: "network",
    message: "Could not reach the server.",
  });
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : undefined;
}

/**
 * Builds an ApiError from a failed response. Server error bodies are only read
 * for 4xx responses; 5xx bodies may contain internals and are never surfaced.
 */
export async function errorFromResponse(response: Response): Promise<ApiError> {
  const kind = kindFromStatus(response.status);
  const retryAfterSeconds = parseRetryAfter(response.headers.get("retry-after"));

  let message = "Something went wrong.";
  let messages: string[] = [];

  if (response.status < 500) {
    try {
      const body: unknown = await response.json();
      if (body && typeof body === "object" && "message" in body) {
        const raw = (body as { message: unknown }).message;
        if (Array.isArray(raw)) {
          messages = raw.filter((item): item is string => typeof item === "string");
          message = messages[0] ?? message;
        } else if (typeof raw === "string") {
          messages = [raw];
          message = raw;
        }
      }
    } catch {
      // Non-JSON error body: keep the generic message.
    }
  }

  return new ApiError({
    status: response.status,
    kind,
    message,
    messages,
    retryAfterSeconds,
  });
}

/**
 * class-validator messages begin with the property name ("slug must contain…").
 * Splits an error's messages into per-field errors for the given form fields
 * and everything else.
 */
export function mapFieldErrors(
  error: ApiError,
  fields: readonly string[],
): { fieldErrors: Record<string, string>; formErrors: string[] } {
  const fieldErrors: Record<string, string> = {};
  const formErrors: string[] = [];

  for (const message of error.messages) {
    const field = fields.find((name) => message.startsWith(`${name} `));

    if (field) {
      if (!fieldErrors[field]) {
        fieldErrors[field] = message.charAt(0).toUpperCase() + message.slice(1);
      }
    } else {
      formErrors.push(message);
    }
  }

  return { fieldErrors, formErrors };
}

/** Plain-language message that is safe to show for any ApiError. */
export function describeError(error: unknown): string {
  if (!(error instanceof ApiError)) {
    return "Something went wrong. Try again.";
  }

  switch (error.kind) {
    case "network":
      return "Could not reach the server. Check your connection and try again.";
    case "unauthorized":
      return "Your session has ended. Sign in again to continue.";
    case "forbidden":
      return "You do not have permission to do this.";
    case "not_found":
      return "This item no longer exists or is not available to you.";
    case "conflict":
      return error.message;
    case "validation":
      return error.message;
    case "rate_limited":
      return error.retryAfterSeconds
        ? `Too many requests. Try again in ${error.retryAfterSeconds} seconds.`
        : "Too many requests. Wait a few minutes before trying again.";
    case "unavailable":
      return "The service is temporarily unavailable. Try again shortly.";
    case "server":
      return "The server hit an error. Try again, and contact support if it continues.";
    default:
      return "Something went wrong. Try again.";
  }
}

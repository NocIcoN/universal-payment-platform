/**
 * Client-side checks exist for fast feedback only. The API validates again and
 * its response is authoritative.
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function validateEmail(value: string, { required = true } = {}): string | null {
  const trimmed = value.trim();
  if (!trimmed) return required ? "Enter an email address." : null;
  if (trimmed.length > 254 || !EMAIL.test(trimmed)) return "Enter a valid email address.";
  return null;
}

export function validateRequiredText(
  value: string,
  label: string,
  { min = 1, max }: { min?: number; max: number },
): string | null {
  const trimmed = value.trim();
  if (!trimmed) return `Enter ${label}.`;
  if (trimmed.length < min) return `${capitalise(label)} must be at least ${min} characters.`;
  if (trimmed.length > max) return `${capitalise(label)} must be ${max} characters or fewer.`;
  return null;
}

export function validateOptionalText(
  value: string,
  label: string,
  max: number,
): string | null {
  return value.trim().length > max
    ? `${capitalise(label)} must be ${max} characters or fewer.`
    : null;
}

export function validateSlug(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return "Enter a slug.";
  if (trimmed.length < 3) return "Slug must be at least 3 characters.";
  if (trimmed.length > 80) return "Slug must be 80 characters or fewer.";
  if (!SLUG.test(trimmed)) {
    return "Use lowercase letters, numbers, and single hyphens.";
  }
  return null;
}

export function validateWebsite(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 2048) return "Website must be 2048 characters or fewer.";
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:"
      ? null
      : "Website must start with http:// or https://.";
  } catch {
    return "Enter a full web address, for example https://example.com.";
  }
}

export function slugFromName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

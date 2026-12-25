/**
 * Reads one cookie from a raw Cookie header. Only the named cookie is
 * decoded; anything malformed is treated as absent.
 */
export function readCookie(
  header: string | undefined,
  name: string,
): string | undefined {
  if (!header) {
    return undefined;
  }

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) {
      continue;
    }

    if (part.slice(0, separator).trim() !== name) {
      continue;
    }

    const rawValue = part.slice(separator + 1).trim();
    const unquoted =
      rawValue.length >= 2 && rawValue.startsWith('"') && rawValue.endsWith('"')
        ? rawValue.slice(1, -1)
        : rawValue;

    try {
      return decodeURIComponent(unquoted);
    } catch {
      return undefined;
    }
  }

  return undefined;
}

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function withoutComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
}

/**
 * Guard for the session design: credentials live in memory (access token) and
 * an HttpOnly cookie (refresh token). Nothing in the app may persist them in
 * script-readable storage.
 */
describe("browser storage", () => {
  it("is never used by application code", () => {
    const offenders = sourceFiles(join(__dirname, "../src")).filter((file) =>
      /\b(localStorage|sessionStorage|indexedDB)\b|document\.cookie/.test(withoutComments(readFileSync(file, "utf8"))),
    );
    expect(offenders).toEqual([]);
  });

  it("does not talk to a payment provider from the browser", () => {
    const offenders = sourceFiles(join(__dirname, "../src")).filter((file) =>
      /midtrans\.com|xendit\.co/i.test(withoutComments(readFileSync(file, "utf8"))),
    );
    expect(offenders).toEqual([]);
  });
});

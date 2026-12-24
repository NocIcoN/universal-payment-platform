import { describe, expect, it } from "vitest";
import { parseProfile } from "@/lib/api/auth";
import { formatDate, formatDateTime } from "@/lib/format";
import { presentMerchantStatus, statusActionsFor } from "@/lib/merchant-status";
import {
  slugFromName,
  validateEmail,
  validateSlug,
  validateWebsite,
} from "@/lib/validation";
import {
  buildPayload,
  EMPTY_MERCHANT_VALUES,
  validateMerchantValues,
  type MerchantFormValues,
} from "@/features/merchants/merchant-form-logic";

describe("parseProfile (fails closed)", () => {
  const admin = { id: "u1", email: "a@example.test", role: "SUPER_ADMIN", merchantId: null, merchant: null };

  it("accepts known roles", () => {
    expect(parseProfile(admin).role).toBe("SUPER_ADMIN");
    expect(
      parseProfile({ ...admin, role: "MERCHANT", merchantId: "m1", merchant: { id: "m1", name: "N", slug: "n", status: "ACTIVE" } }).merchant?.slug,
    ).toBe("n");
  });

  it("rejects unknown roles, missing fields, and merchants without merchant data", () => {
    expect(() => parseProfile({ ...admin, role: "OWNER" })).toThrow();
    expect(() => parseProfile({ ...admin, email: undefined })).toThrow();
    expect(() => parseProfile({ ...admin, role: "MERCHANT" })).toThrow();
    expect(() => parseProfile(null)).toThrow();
    expect(() => parseProfile("admin")).toThrow();
  });
});

describe("merchant status presentation", () => {
  it("labels known statuses and never treats unknown ones as active", () => {
    expect(presentMerchantStatus("ACTIVE")).toEqual({ label: "Active", tone: "success" });
    expect(presentMerchantStatus("SUSPENDED").tone).toBe("danger");
    expect(presentMerchantStatus("ARCHIVED")).toEqual({ label: "Unknown", tone: "neutral" });
  });

  it("offers only sensible transitions and none for unknown states", () => {
    expect(statusActionsFor("PENDING").map((a) => a.target)).toEqual(["ACTIVE"]);
    expect(statusActionsFor("ACTIVE").map((a) => a.target)).toEqual(["SUSPENDED"]);
    expect(statusActionsFor("SUSPENDED").map((a) => a.target)).toEqual(["ACTIVE"]);
    expect(statusActionsFor("ARCHIVED")).toEqual([]);
  });
});

describe("validation", () => {
  it("mirrors the API slug rules", () => {
    expect(validateSlug("melval-labskin")).toBeNull();
    for (const bad of ["", "ab", "Has-Caps", "double--hyphen", "-lead", "trail-", "under_score", "a".repeat(81)]) {
      expect(validateSlug(bad)).not.toBeNull();
    }
  });

  it("validates email and website", () => {
    expect(validateEmail("a@b.co")).toBeNull();
    expect(validateEmail("nope")).not.toBeNull();
    expect(validateEmail("", { required: false })).toBeNull();
    expect(validateWebsite("https://example.com")).toBeNull();
    expect(validateWebsite("javascript:alert(1)")).not.toBeNull();
    expect(validateWebsite("example.com")).not.toBeNull();
    expect(validateWebsite("")).toBeNull();
  });

  it("derives a slug from a name", () => {
    expect(slugFromName("Melval Labskin")).toBe("melval-labskin");
    expect(slugFromName("  Café  Déjà-Vu!! ")).toBe("cafe-deja-vu");
  });
});

describe("merchant form payloads", () => {
  const initial: MerchantFormValues = {
    name: "Old", slug: "old", legalName: "Old PT", contactEmail: "old@example.test", phone: "", website: "",
  };

  it("create sends required fields plus only non-empty optional ones", () => {
    const payload = buildPayload({ ...EMPTY_MERCHANT_VALUES, name: " New ", slug: "new", phone: "  " }, "create", EMPTY_MERCHANT_VALUES);
    expect(payload).toEqual({ name: "New", slug: "new" });
  });

  it("edit sends only changed fields, never the slug", () => {
    const payload = buildPayload({ ...initial, name: "Renamed", slug: "hacked", legalName: "" }, "edit", initial);
    expect(payload).toEqual({ name: "Renamed", legalName: "" });
  });

  it("blocks removing a contact email the API cannot clear", () => {
    const errors = validateMerchantValues({ ...initial, contactEmail: "" }, "edit", initial);
    expect(errors.contactEmail).toMatch(/can be changed but not removed/);
    expect(validateMerchantValues(initial, "edit", initial)).toEqual({});
  });
});

describe("date formatting", () => {
  it("returns a dash for missing or invalid dates", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDateTime("not a date")).toBe("—");
    expect(formatDate("2026-12-18T10:00:00.000Z")).toMatch(/2026/);
  });
});

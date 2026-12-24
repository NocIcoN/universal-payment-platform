import {
  validateEmail,
  validateOptionalText,
  validateRequiredText,
  validateSlug,
  validateWebsite,
} from "@/lib/validation";

export interface MerchantFormValues {
  name: string;
  slug: string;
  legalName: string;
  contactEmail: string;
  phone: string;
  website: string;
}

export const EMPTY_MERCHANT_VALUES: MerchantFormValues = {
  name: "",
  slug: "",
  legalName: "",
  contactEmail: "",
  phone: "",
  website: "",
};

export type FieldName = keyof MerchantFormValues;
export const FIELD_ORDER: FieldName[] = ["name", "slug", "legalName", "contactEmail", "phone", "website"];

export type Errors = Partial<Record<FieldName, string>>;

export function validateMerchantValues(
  values: MerchantFormValues,
  mode: "create" | "edit",
  initial: MerchantFormValues,
): Errors {
  const errors: Errors = {};
  const set = (field: FieldName, message: string | null) => {
    if (message) errors[field] = message;
  };

  set("name", validateRequiredText(values.name, "a merchant name", { min: 2, max: 120 }));
  if (mode === "create") set("slug", validateSlug(values.slug));
  set("legalName", validateOptionalText(values.legalName, "legal name", 160));
  set("contactEmail", validateEmail(values.contactEmail, { required: false }));
  set("phone", validateOptionalText(values.phone, "phone", 40));
  set("website", validateWebsite(values.website));

  // The API accepts a new contact email but not an empty one, so removing an
  // existing address is rejected here instead of failing after submit.
  if (mode === "edit" && initial.contactEmail.trim() && !values.contactEmail.trim()) {
    errors.contactEmail = "The contact email can be changed but not removed.";
  }

  return errors;
}

/** Only the fields that changed, trimmed, in the shape each endpoint expects. */
export function buildPayload(
  values: MerchantFormValues,
  mode: "create" | "edit",
  initial: MerchantFormValues,
): Record<string, string> {
  const payload: Record<string, string> = {};
  const fields: FieldName[] = mode === "create" ? FIELD_ORDER : FIELD_ORDER.filter((f) => f !== "slug");

  for (const field of fields) {
    const value = values[field].trim();

    if (mode === "create") {
      if (field === "name" || field === "slug" || value) payload[field] = value;
    } else if (value !== initial[field].trim()) {
      payload[field] = value;
    }
  }

  return payload;
}

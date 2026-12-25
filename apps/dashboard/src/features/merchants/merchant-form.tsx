"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { ApiError, describeError, mapFieldErrors } from "@/lib/api/errors";
import { slugFromName } from "@/lib/validation";
import {
  buildPayload,
  FIELD_ORDER,
  validateMerchantValues,
  type Errors,
  type FieldName,
  type MerchantFormValues,
} from "./merchant-form-logic";

export function MerchantForm({
  mode,
  initialValues,
  submitLabel,
  onSubmit,
  onCancel,
  successMessage,
}: {
  mode: "create" | "edit";
  initialValues: MerchantFormValues;
  submitLabel: string;
  onSubmit: (payload: Record<string, string>) => Promise<void>;
  onCancel?: () => void;
  successMessage?: string | null;
}) {
  const [values, setValues] = useState<MerchantFormValues>(initialValues);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);

  const dirty = FIELD_ORDER.some((field) => values[field].trim() !== initialValues[field].trim());

  function update(field: FieldName, value: string) {
    setValues((current) => {
      const next = { ...current, [field]: value };
      if (mode === "create" && field === "name" && !slugTouched) {
        next.slug = slugFromName(value);
      }
      return next;
    });
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function focusField(field: FieldName) {
    const element = formRef.current?.elements.namedItem(field);
    if (element instanceof HTMLElement) element.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const found = validateMerchantValues(values, mode, initialValues);
    setErrors(found);
    setFormError(null);

    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) return focusField(firstInvalid);

    setSubmitting(true);
    try {
      await onSubmit(buildPayload(values, mode, initialValues));
    } catch (error) {
      if (error instanceof ApiError && (error.kind === "validation" || error.kind === "conflict")) {
        const { fieldErrors, formErrors } = mapFieldErrors(error, FIELD_ORDER);
        const mapped: Errors = { ...fieldErrors };

        if (error.kind === "conflict") mapped.slug = error.message;

        setErrors(mapped);
        const first = FIELD_ORDER.find((field) => mapped[field]);
        if (first) {
          focusField(first);
        } else {
          setFormError(formErrors[0] ?? describeError(error));
          window.setTimeout(() => alertRef.current?.focus(), 0);
        }
      } else {
        setFormError(describeError(error));
        window.setTimeout(() => alertRef.current?.focus(), 0);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="form-grid" aria-label={submitLabel}>
      {formError ? (
        <Alert tone="danger" alertRef={alertRef}>
          {formError}
        </Alert>
      ) : null}
      {successMessage && !formError ? <Alert tone="success">{successMessage}</Alert> : null}

      <div className="form-grid form-grid--2">
        <div className="span-2">
          <Field label="Merchant name" error={errors.name} required>
            {(control) => (
              <Input
                {...control}
                name="name"
                value={values.name}
                onChange={(event) => update("name", event.target.value)}
                disabled={submitting}
                maxLength={120}
                autoComplete="off"
              />
            )}
          </Field>
        </div>

        <Field
          label="Slug"
          error={errors.slug}
          required={mode === "create"}
          hint={
            mode === "create"
              ? "Lowercase letters, numbers, and hyphens. It cannot be changed later."
              : "The slug is fixed once a merchant is created."
          }
        >
          {(control) => (
            <Input
              {...control}
              name="slug"
              className="mono"
              value={values.slug}
              onChange={(event) => {
                setSlugTouched(true);
                update("slug", event.target.value);
              }}
              disabled={submitting || mode === "edit"}
              maxLength={80}
              autoComplete="off"
              spellCheck={false}
            />
          )}
        </Field>

        <Field label="Legal name" error={errors.legalName} optionalLabel>
          {(control) => (
            <Input
              {...control}
              name="legalName"
              value={values.legalName}
              onChange={(event) => update("legalName", event.target.value)}
              disabled={submitting}
              maxLength={160}
              autoComplete="off"
            />
          )}
        </Field>

        <Field label="Contact email" error={errors.contactEmail} optionalLabel>
          {(control) => (
            <Input
              {...control}
              name="contactEmail"
              type="email"
              inputMode="email"
              value={values.contactEmail}
              onChange={(event) => update("contactEmail", event.target.value)}
              disabled={submitting}
              autoComplete="off"
              spellCheck={false}
            />
          )}
        </Field>

        <Field label="Phone" error={errors.phone} optionalLabel>
          {(control) => (
            <Input
              {...control}
              name="phone"
              type="tel"
              inputMode="tel"
              value={values.phone}
              onChange={(event) => update("phone", event.target.value)}
              disabled={submitting}
              maxLength={40}
              autoComplete="off"
            />
          )}
        </Field>

        <div className="span-2">
          <Field label="Website" error={errors.website} optionalLabel>
            {(control) => (
              <Input
                {...control}
                name="website"
                type="url"
                inputMode="url"
                placeholder="https://"
                value={values.website}
                onChange={(event) => update("website", event.target.value)}
                disabled={submitting}
                autoComplete="off"
                spellCheck={false}
              />
            )}
          </Field>
        </div>
      </div>

      <div className="form-actions">
        <Button type="submit" variant="primary" loading={submitting} disabled={mode === "edit" && !dirty}>
          {submitLabel}
        </Button>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

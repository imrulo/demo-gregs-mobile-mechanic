"use client";

import { useState, type FormEvent } from "react";
import { quoteForm, site } from "@/content/site";

type FieldName = (typeof quoteForm.fields)[number]["name"];
type Values = Record<FieldName, string>;

const initialValues: Values = {
  name: "",
  phone: "",
  vehicle: "",
  problem: "",
  when: "",
  place: "",
};

function digits(value: string) {
  return value.replace(/\D/g, "");
}

function validate(values: Values) {
  const errors: Partial<Values> = {};
  if (!values.name.trim()) errors.name = "Enter your name.";
  if (!values.phone.trim()) errors.phone = "Enter a phone number.";
  else if (digits(values.phone).length < 10) {
    errors.phone = "Enter a phone number with at least 10 digits.";
  }
  if (!values.vehicle.trim()) {
    errors.vehicle = "Enter the year, make, and model.";
  }
  if (!values.problem.trim()) errors.problem = "Describe what is wrong.";
  if (!values.when.trim()) errors.when = "Enter a day or time.";
  return errors;
}

export function QuoteForm() {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<Partial<Values>>({});
  const [sent, setSent] = useState(false);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = validate(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setSent(true);
  }

  if (sent) {
    return (
      <div className="form-success" role="status">
        <p>{quoteForm.success}</p>
        <a className="button button-call" href={`tel:${site.phone.tel}`}>
          Call {site.phone.display}
        </a>
      </div>
    );
  }

  return (
    <form className="quote-form" noValidate onSubmit={onSubmit}>
      {quoteForm.fields.map((field) => {
        const error = errors[field.name];
        const errorId = `${field.name}-error`;
        const shared = {
          id: field.name,
          name: field.name,
          value: values[field.name],
          required: field.required,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": error ? errorId : undefined,
          onChange: (
            event: FormEvent<HTMLInputElement | HTMLTextAreaElement>,
          ) => {
            const value = event.currentTarget.value;
            setValues((current) => ({ ...current, [field.name]: value }));
          },
        };

        return (
          <div className="field" key={field.name}>
            <label htmlFor={field.name}>{field.label}</label>
            {field.name === "problem" ? (
              <textarea {...shared} rows={4} autoComplete="off" />
            ) : (
              <input
                {...shared}
                type={field.name === "phone" ? "tel" : "text"}
                inputMode={field.name === "phone" ? "tel" : undefined}
                autoComplete={
                  field.name === "name"
                    ? "name"
                    : field.name === "phone"
                      ? "tel"
                      : "off"
                }
              />
            )}
            {error ? (
              <p className="field-error" id={errorId}>
                {error}
              </p>
            ) : null}
          </div>
        );
      })}
      <button className="button button-call" type="submit">
        Request a quote
      </button>
    </form>
  );
}

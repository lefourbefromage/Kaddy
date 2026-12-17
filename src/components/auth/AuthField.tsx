"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { Icon } from "@/components/icons/Icon";
import styles from "./authForm.module.css";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "id"> & {
  label: string;
  hint?: string;
  invalid?: boolean;
  /** Ids of messages outside the field that describe it (the form's error slot). */
  describedBy?: string;
  /** A password field gets the eye button that shows or hides it. */
  password?: boolean;
};

/** Field of the sign-in pages (Figma « Auth · Champ »: label, mono value, hint). */
export function AuthField({ label, hint, invalid, describedBy, password, type, ...input }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const hintId = hint ? `${id}-aide` : undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <div className={styles.input} data-invalid={invalid || undefined}>
        <input
          id={id}
          type={password ? (shown ? "text" : "password") : type}
          aria-invalid={invalid || undefined}
          aria-describedby={[hintId, describedBy].filter(Boolean).join(" ") || undefined}
          {...input}
        />
        {password && (
          <button
            type="button"
            className={styles.eye}
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            aria-pressed={shown}
          >
            <Icon name="oeil" size={22} />
            {shown && <span className={styles.eyeSlash} aria-hidden="true" />}
          </button>
        )}
      </div>
      {hint && (
        <p id={hintId} className={styles.hint} data-invalid={invalid || undefined}>
          {hint}
        </p>
      )}
    </div>
  );
}

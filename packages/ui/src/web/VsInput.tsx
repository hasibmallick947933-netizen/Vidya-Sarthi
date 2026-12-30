import React, { useId, useState } from "react";

export interface VsInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  allowPasswordToggle?: boolean;
}

export function VsInput({
  label,
  hint,
  error,
  id,
  type = "text",
  allowPasswordToggle = false,
  required,
  className = "",
  ...props
}: VsInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const warningId = `${inputId}-toggle-warn`;

  const [revealed, setRevealed] = useState(false);
  const isPasswordField = type === "password" && allowPasswordToggle;
  const effectiveType = isPasswordField ? (revealed ? "text" : "password") : type;

  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="vs-field">
      <label className="vs-label" htmlFor={inputId}>
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>

      {hint ? (
        <span id={hintId} className="vs-hint">
          {hint}
        </span>
      ) : null}

      <div className="vs-input-wrap">
        <input
          id={inputId}
          type={effectiveType}
          required={required}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy}
          className={`vs-input ${isPasswordField ? "vs-input--with-toggle" : ""} ${className}`.trim()}
          {...props}
        />

        {isPasswordField ? (
          <>
            <button
              type="button"
              className="vs-input-toggle"
              aria-pressed={revealed}
              aria-label={revealed ? "Hide password" : "Show password"}
              aria-describedby={warningId}
              onClick={() => setRevealed((prev) => !prev)}
            >
              {revealed ? "Hide" : "Show"}
            </button>
            <span id={warningId} className="vs-sr-only">
              Warning: toggling this reveals your password on screen.
            </span>
          </>
        ) : null}
      </div>

      {error ? (
        <span id={errorId} className="vs-error-text" role="alert">
          <span aria-hidden="true">!</span>
          <span>{error}</span>
        </span>
      ) : null}
    </div>
  );
}

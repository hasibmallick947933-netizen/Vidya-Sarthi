import React from "react";

export interface VsButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "accent" | "secondary" | "ghost";
  isLoading?: boolean;
}

export function VsButton({
  variant = "primary",
  isLoading = false,
  disabled,
  type = "button",
  className = "",
  children,
  ...props
}: VsButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`vs-btn vs-btn--${variant} ${className}`.trim()}
      {...props}
    >
      {isLoading ? "Please wait…" : children}
    </button>
  );
}

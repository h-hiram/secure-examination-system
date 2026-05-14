import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, className = "", ...props }, ref) => {
    return (
      <div className="form-group" style={{ marginBottom: "1.25rem" }}>
        {label && (
          <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem", color: "var(--muted-foreground)" }}>
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={`input ${error ? "border-destructive" : ""} ${className}`}
          {...props}
        />
        {error && (
          <p style={{ marginTop: "0.25rem", fontSize: "0.75rem", color: "var(--destructive)" }}>
            {error}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";

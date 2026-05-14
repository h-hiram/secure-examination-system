"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

export type Severity = "error" | "warning" | "success" | "info";

type AlertState = {
  message: string;
  severity: Severity;
} | null;

type AlertContextType = {
  alert: AlertState;
  showAlert: (message: string, severity?: Severity) => void;
  clearAlert: () => void;
};

const AlertContext = createContext<AlertContextType | null>(null);

const severityStyles: Record<Severity, { bg: string; border: string; text: string }> = {
  error: { bg: "#7f1d1d", border: "#dc2626", text: "#fecaca" },
  warning: { bg: "#78350f", border: "#f59e0b", text: "#fef3c7" },
  success: { bg: "#14532d", border: "#22c55e", text: "#bbf7d0" },
  info: { bg: "#1e3a8a", border: "#3b82f6", text: "#bfdbfe" },
};

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [alert, setAlert] = useState<AlertState>(null);

  const showAlert = useCallback((message: string, severity: Severity = "info") => {
    setAlert({ message, severity });
    setTimeout(() => setAlert(null), 5000);
  }, []);

  const clearAlert = useCallback(() => setAlert(null), []);

  return (
    <AlertContext.Provider value={{ alert, showAlert, clearAlert }}>
      {children}
      {alert && (
        <div
          className="center-alert-overlay"
          role="alert"
          onClick={clearAlert}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.6)",
            padding: "1rem",
          }}
        >
          <div
            className="center-alert-box"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: severityStyles[alert.severity].bg,
              border: `2px solid ${severityStyles[alert.severity].border}`,
              color: severityStyles[alert.severity].text,
              padding: "1.5rem 2rem",
              borderRadius: "12px",
              maxWidth: "420px",
              width: "100%",
              boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
              fontWeight: 600,
              textAlign: "center",
            }}
          >
            <p style={{ margin: 0, fontSize: "1.05rem" }}>{alert.message}</p>
            <button
              type="button"
              onClick={clearAlert}
              style={{
                marginTop: "1rem",
                padding: "0.5rem 1.25rem",
                borderRadius: "8px",
                border: "none",
                background: "rgba(255,255,255,0.2)",
                color: "inherit",
                cursor: "pointer",
                fontWeight: 600,
                minWidth: "6rem",
                whiteSpace: "nowrap",
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const ctx = useContext(AlertContext);
  if (!ctx) return { alert: null, showAlert: () => {}, clearAlert: () => {} };
  return ctx;
}

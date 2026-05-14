"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api } from "@/lib/api";
import { useAlert } from "@/context/AlertContext";
import { PasswordInput } from "@/components/PasswordInput";

const ROLES = [
  { value: "student", label: "Student" },
  { value: "examination administrator", label: "Examination Administrator/Lecturer" },
];

export default function SignupPage() {
  const [role, setRole] = useState("student");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { showAlert } = useAlert();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      showAlert("Full name required.", "warning");
      return;
    }
    if (!email.trim()) {
      showAlert("Email required.", "warning");
      return;
    }
    if (!password || password.length < 6) {
      showAlert("Password must be at least 6 characters.", "warning");
      return;
    }
    if (role === "student" && !registrationNumber.trim()) {
      showAlert("Registration number required for students.", "warning");
      return;
    }
    setLoading(true);
    try {
      const res = await api<{ token: string; user: { role: string } }>("/auth/signup", {
        method: "POST",
        body: {
          role,
          full_name: fullName.trim(),
          email: email.trim(),
          password,
          registration_number: role === "student" ? registrationNumber.trim() : undefined,
        },
      });
      if (typeof window !== "undefined") localStorage.setItem("token", res.token);
      showAlert("Account created successfully.", "success");
      if (res.user.role === "exam_admin") router.push("/exam-admin");
      else router.push("/student");
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : "Signup failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <nav className="nav">
        <Link href="/" className="brand">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-shield-check"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
          SecureExam
        </Link>
        <div className="nav-links">
          <Link href="/login" className="btn btn-ghost">Sign in</Link>
        </div>
      </nav>
      <main className="main-content" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "calc(100vh - var(--nav-height))" }}>
        <div className="card auth-card" style={{ maxWidth: "450px" }}>
          <div style={{ textAlign: "center", marginBottom: "2rem" }}>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.5rem" }}>Create an account</h1>
            <p style={{ color: "var(--muted-foreground)", fontSize: "0.9375rem" }}>Join SecureExam to start your journey</p>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Account Type</label>
              <select value={role} onChange={(e) => setRole(e.target.value)} style={{ appearance: "none", backgroundImage: "url(\"data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e\")", backgroundRepeat: "no-repeat", backgroundPosition: "right 0.75rem center", backgroundSize: "1rem" }}>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your Full Name"
                required
              />
            </div>
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />
            </div>
            {role === "student" && (
              <div className="form-group">
                <label>Registration Number</label>
                <input
                  type="text"
                  value={registrationNumber}
                  onChange={(e) => setRegistrationNumber(e.target.value)}
                  placeholder="e.g. S12345"
                  required
                />
              </div>
            )}
            <div className="form-group">
              <label>Password</label>
              <PasswordInput
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                aria-label="Password"
              />
              <p style={{ fontSize: "0.75rem", color: "var(--muted-foreground)", marginTop: "0.375rem" }}>Must be at least 6 characters long</p>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: "100%", marginTop: "1rem", padding: "0.75rem" }}>
              {loading ? (
                <>
                  <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: "0.5rem" }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                  Creating account...
                </>
              ) : "Create account"}
            </button>
          </form>
          <div style={{ marginTop: "2rem", textAlign: "center", fontSize: "0.875rem", color: "var(--muted-foreground)" }}>
            Already have an account? <Link href="/login" style={{ color: "var(--primary)", fontWeight: 600 }}>Sign in</Link>
          </div>
        </div>
      </main>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { PasswordInput } from "@/components/PasswordInput";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  const [inquiryForm, setInquiryForm] = useState({
    name: "",
    idNumber: "",
    idType: "registration", // registration or employee
    institution: "",
    department: "",
  });
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const { login, user } = useAuth();
  const { showAlert } = useAlert();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      showAlert("Email and password required.", "warning");
      return;
    }
    setLoading(true);
    try {
      await login(email.trim(), password);
      showAlert("Logged in successfully.", "success");
      if (user?.role === "system_admin") {
        router.push("/admin");
      } else if (user?.role === "exam_admin") {
        router.push("/exam-admin");
      } else if (user?.role === "student") {
        router.push("/student");
      } else {
        router.push("/");
      }
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : "Login failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryForm.name.trim() || !inquiryForm.idNumber.trim() || !inquiryForm.institution.trim() || !inquiryForm.department.trim()) {
      showAlert("All fields are required.", "warning");
      return;
    }
    setSubmittingInquiry(true);
    try {
      // TODO: Connect to backend endpoint to submit inquiry
      console.log("Inquiry submitted:", inquiryForm);
      showAlert("Inquiry submitted successfully! We will contact you soon.", "success");
      setShowInquiryModal(false);
      setInquiryForm({
        name: "",
        idNumber: "",
        idType: "registration",
        institution: "",
        department: "",
      });
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : "Failed to submit inquiry.", "error");
    } finally {
      setSubmittingInquiry(false);
    }
  };

  return (
    <div className="app-shell">
      <nav className="nav">
        <Link href="/" className="brand">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-shield-check"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
          SecureExam
        </Link>
        <div className="nav-links"></div>
      </nav>
      <main className="main-content" style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "calc(100vh - var(--nav-height))" }}>
        <div className="card auth-card">
          <div style={{ textAlign: "center", marginBottom: "2rem" }}>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700, marginBottom: "0.5rem" }}>Welcome back</h1>
            <p style={{ color: "var(--muted-foreground)", fontSize: "0.9375rem" }}>Enter your credentials to access your account</p>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
                required
              />
            </div>
            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.375rem" }}>
                <label style={{ marginBottom: 0 }}>Password</label>
                <Link href="#" style={{ fontSize: "0.75rem", color: "var(--primary)" }}>Forgot password?</Link>
              </div>
              <PasswordInput
                value={password}
                onChange={setPassword}
                autoComplete="current-password"
                aria-label="Password"
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading} style={{ width: "100%", marginTop: "0.5rem", padding: "0.75rem" }}>
              {loading ? (
                <>
                  <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: "0.5rem" }}><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                  Signing in...
                </>
              ) : "Sign in"}
            </button>
          </form>
          <div style={{ marginTop: "2rem", paddingTop: "2rem", borderTop: "1px solid var(--border)", textAlign: "center" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", marginBottom: "1rem" }}>
              Don&apos;t have an account?
            </p>
            <div style={{ 
              backgroundColor: "#FFF3E0", 
              border: "1px solid #FFB74D",
              borderRadius: "0.5rem",
              padding: "1rem",
              marginBottom: "1.5rem",
              textAlign: "left"
            }}>
              <p style={{ fontSize: "0.813rem", color: "#E65100", lineHeight: "1.5", margin: 0 }}>
                User accounts are created by your institution administrator. Please contact your institution if you need to request an account.
              </p>
            </div>
            <button 
              type="button"
              onClick={() => setShowInquiryModal(true)}
              style={{ 
                fontSize: "0.875rem", 
                padding: "0.75rem 1.5rem",
                backgroundColor: "#2196F3",
                color: "white",
                border: "none",
                borderRadius: "0.375rem",
                cursor: "pointer",
                fontWeight: 500,
                transition: "background-color 0.2s"
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#1976D2")}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#2196F3")}
            >
              Send Inquiry
            </button>
          </div>
        </div>

        {/* Inquiry Modal */}
        {showInquiryModal && (
          <div style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000
          }}>
            <div style={{
              backgroundColor: "white",
              borderRadius: "0.5rem",
              padding: "2rem",
              maxWidth: "500px",
              width: "90%",
              boxShadow: "0 10px 25px rgba(0, 0, 0, 0.1)"
            }}>
              <h2 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "1.5rem", margin: "0 0 1.5rem 0" }}>
                Submit Account Request
              </h2>
              <form onSubmit={handleInquirySubmit}>
                <div style={{ marginBottom: "1.25rem" }}>
                  <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem" }}>
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={inquiryForm.name}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, name: e.target.value })}
                    placeholder="Enter your full name"
                    style={{
                      width: "100%",
                      padding: "0.625rem 0.75rem",
                      border: "1px solid #E5E7EB",
                      borderRadius: "0.375rem",
                      fontSize: "0.875rem",
                      boxSizing: "border-box"
                    }}
                    required
                  />
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem" }}>
                    ID Type
                  </label>
                  <select
                    value={inquiryForm.idType}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, idType: e.target.value })}
                    style={{
                      width: "100%",
                      padding: "0.625rem 0.75rem",
                      border: "1px solid #E5E7EB",
                      borderRadius: "0.375rem",
                      fontSize: "0.875rem",
                      boxSizing: "border-box"
                    }}
                  >
                    <option value="registration">Registration Number</option>
                    <option value="employee">Employee ID</option>
                  </select>
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem" }}>
                    {inquiryForm.idType === "registration" ? "Registration Number" : "Employee ID"} *
                  </label>
                  <input
                    type="text"
                    value={inquiryForm.idNumber}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, idNumber: e.target.value })}
                    placeholder={inquiryForm.idType === "registration" ? "e.g., REG123456" : "e.g., EMP123456"}
                    style={{
                      width: "100%",
                      padding: "0.625rem 0.75rem",
                      border: "1px solid #E5E7EB",
                      borderRadius: "0.375rem",
                      fontSize: "0.875rem",
                      boxSizing: "border-box"
                    }}
                    required
                  />
                </div>

                <div style={{ marginBottom: "1.25rem" }}>
                  <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem" }}>
                    School / Institution *
                  </label>
                  <input
                    type="text"
                    value={inquiryForm.institution}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, institution: e.target.value })}
                    placeholder="e.g., School of Engineering"
                    style={{
                      width: "100%",
                      padding: "0.625rem 0.75rem",
                      border: "1px solid #E5E7EB",
                      borderRadius: "0.375rem",
                      fontSize: "0.875rem",
                      boxSizing: "border-box"
                    }}
                    required
                  />
                </div>

                <div style={{ marginBottom: "1.5rem" }}>
                  <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 500, marginBottom: "0.375rem" }}>
                    Department *
                  </label>
                  <input
                    type="text"
                    value={inquiryForm.department}
                    onChange={(e) => setInquiryForm({ ...inquiryForm, department: e.target.value })}
                    placeholder="e.g., Computer Science"
                    style={{
                      width: "100%",
                      padding: "0.625rem 0.75rem",
                      border: "1px solid #E5E7EB",
                      borderRadius: "0.375rem",
                      fontSize: "0.875rem",
                      boxSizing: "border-box"
                    }}
                    required
                  />
                </div>

                <div style={{ display: "flex", gap: "0.75rem" }}>
                  <button
                    type="submit"
                    disabled={submittingInquiry}
                    style={{
                      flex: 1,
                      padding: "0.75rem 1rem",
                      backgroundColor: "#2196F3",
                      color: "white",
                      border: "none",
                      borderRadius: "0.375rem",
                      cursor: submittingInquiry ? "not-allowed" : "pointer",
                      fontWeight: 500,
                      opacity: submittingInquiry ? 0.7 : 1,
                      transition: "opacity 0.2s"
                    }}
                  >
                    {submittingInquiry ? "Submitting..." : "Submit Request"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowInquiryModal(false)}
                    style={{
                      flex: 1,
                      padding: "0.75rem 1rem",
                      backgroundColor: "#F5F5F5",
                      color: "#333",
                      border: "1px solid #E5E7EB",
                      borderRadius: "0.375rem",
                      cursor: "pointer",
                      fontWeight: 500,
                      transition: "background-color 0.2s"
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#E5E7EB")}
                    onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "#F5F5F5")}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

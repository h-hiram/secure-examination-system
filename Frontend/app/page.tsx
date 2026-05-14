"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { Skeleton } from "@/components/Skeleton";

export default function Home() {
  const [showInquiryModal, setShowInquiryModal] = useState(false);
  const [inquiryForm, setInquiryForm] = useState({
    name: "",
    idNumber: "",
    idType: "registration",
    institution: "",
    department: "",
  });
  const [submittingInquiry, setSubmittingInquiry] = useState(false);
  const { user, loading } = useAuth();
  const { showAlert } = useAlert();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user) {
      if (user.role === "system_admin") router.replace("/admin");
      else if (user.role === "exam_admin") router.replace("/exam-admin");
      else router.replace("/student");
      return;
    }
  }, [user, loading, router]);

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

  if (loading) {
    return (
      <div className="app-shell">
        <nav className="nav">
          <Skeleton variant="text" width={150} height={24} />
          <div className="nav-links">
            <Skeleton variant="text" width={60} height={20} />
            <Skeleton variant="text" width={60} height={20} />
          </div>
        </nav>
        <main className="main-content" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "2rem" }}>
          <Skeleton variant="rect" width={300} height={40} />
          <Skeleton variant="text" width={450} height={24} />
          <div style={{ display: "flex", gap: "1rem" }}>
            <Skeleton variant="rect" width={120} height={40} />
            <Skeleton variant="rect" width={120} height={40} />
          </div>
        </main>
      </div>
    );
  }

  if (user) {
    return (
      <div className="app-shell" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <Skeleton variant="circle" width={48} height={48} style={{ margin: '0 auto 1rem' }} />
          <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>Redirecting to your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell" style={{ background: 'var(--secondary)' }}>
      <main className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '1rem' }}>
        <div className="card" style={{ maxWidth: '1000px', width: '100%', padding: 0, overflow: 'hidden', display: 'grid', gridTemplateColumns: '1.1fr 1fr', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15)' }}>
          {/* Left Side: Branding & Info */}
          <div style={{ padding: '3rem', background: 'var(--primary)', color: 'white', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2rem' }}>
              <div style={{ background: 'rgba(255,255,255,0.2)', padding: '0.5rem', borderRadius: '0.5rem' }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
              </div>
              <span style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.025em' }}>SecureExam</span>
            </div>
            
            <p style={{ fontSize: '1.125rem', opacity: 0.9, lineHeight: 1.5, marginBottom: '2.5rem' }}>
              A secure online examination platform designed for real classrooms. Integrity rules help keep sessions fair, while offline-safe saving reduces disruption.
            </p>

            <div style={{ display: 'grid', gap: '1.25rem' }}>
              {[
                { title: "Integrity rules", desc: "Tab switching, copy/paste, and other actions can be flagged." },
                { title: "Results workflow", desc: "Automatic marking for MCQs and manual marking for essays." },
                { title: "Offline-safe saving", desc: "Continue answering if the network drops; sync resumes automatically." },
              ].map((feature, i) => (
                <div key={i} style={{ display: 'flex', gap: '1rem' }}>
                  <div style={{ marginTop: '0.25rem' }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>{feature.title}</div>
                    <div style={{ fontSize: '0.875rem', opacity: 0.8 }}>{feature.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Side: CTA */}
          <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', justifyContent: 'center', background: 'white' }}>
            <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 700, color: 'var(--foreground)', marginBottom: '0.5rem' }}>Get Started</h2>
              <p style={{ color: 'var(--muted-foreground)' }}>Sign in to continue</p>
            </div>

            <div style={{ display: 'grid', gap: '1rem' }}>
              <Link href="/login" className="btn btn-primary" style={{ padding: '1rem', fontSize: '1rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }}>
                Sign in
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-7-7 7 7-7 7"/></svg>
              </Link>
            </div>

            <div style={{ marginTop: '3rem', paddingTop: '2rem', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)', marginBottom: '1rem', margin: 0 }}>
                Don&apos;t have an account?
              </p>
              <div style={{ 
                backgroundColor: "#FFF3E0", 
                border: "1px solid #FFB74D",
                borderRadius: "0.5rem",
                padding: "1rem",
                marginTop: "1rem",
                textAlign: "left",
                marginBottom: "1rem"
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
        </div>
      </main>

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
    </div>
  );
}

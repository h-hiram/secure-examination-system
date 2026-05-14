"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api } from "@/lib/api";
import { PasswordInput } from "@/components/PasswordInput";
import { BackIcon } from "@/components/NavIcons";

import { DashboardLayout } from "@/components/layout/DashboardLayout";

export default function ProfilePage() {
  const { user, setUser, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.full_name || "");
      setEmail(user.email || "");
      setRegistrationNumber(user.registration_number || "");
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const body: Record<string, string> = { full_name: fullName.trim(), email: email.trim() };
      if (user?.role === "student") body.registration_number = registrationNumber.trim();
      if (password) body.password = password;
      const updated = await api<typeof user>("/auth/profile", { method: "PUT", body });
      setUser(updated);
      setPassword("");
      showAlert("Profile updated.", "success");
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : "Update failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return <DashboardLayout>Loading profile...</DashboardLayout>;
  if (!user) return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: '2.5rem', alignItems: 'start' }}>
          <aside>
            <div className="card" style={{ padding: '2rem', textAlign: 'center', position: 'sticky', top: '100px' }}>
              <div style={{ 
                width: '100px', 
                height: '100px', 
                borderRadius: '24px', 
                background: 'var(--primary)', 
                color: 'white', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontSize: '2.5rem', 
                fontWeight: 800, 
                margin: '0 auto 1.5rem',
                boxShadow: '0 8px 16px rgba(37, 99, 235, 0.2)'
              }}>
                {user.full_name?.charAt(0).toUpperCase()}
              </div>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.25rem' }}>{user.full_name}</h2>
              <p style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '2rem' }}>
                {user.role.replace('_', ' ')}
              </p>
              
              <div style={{ textAlign: 'left', borderTop: '1px solid var(--border)', paddingTop: '1.5rem' }}>
                <div style={{ marginBottom: '1.25rem' }}>
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Email Address</p>
                  <p style={{ fontSize: '0.9375rem', fontWeight: 600 }}>{user.email}</p>
                </div>
                {user.registration_number && (
                  <div>
                    <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.4rem' }}>Registration No.</p>
                    <code style={{ fontSize: '0.875rem', background: 'var(--accent)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700 }}>{user.registration_number}</code>
                  </div>
                )}
              </div>
            </div>
          </aside>

          <section>
            <div style={{ marginBottom: '2.5rem' }}>
              <h1 style={{ fontSize: '2.25rem', fontWeight: 800, letterSpacing: '-0.025em', marginBottom: '0.5rem' }}>Account Settings</h1>
              <p style={{ color: 'var(--muted-foreground)', fontSize: '1.1rem' }}>Update your security preferences and profile information.</p>
            </div>

            <div className="card" style={{ padding: '2.5rem' }}>
              <form onSubmit={handleSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600 }}>Full Name</label>
                    <input 
                      value={fullName} 
                      onChange={(e) => setFullName(e.target.value)} 
                      placeholder="Your Name" 
                      required 
                      disabled={user.role !== "system_admin"}
                      style={{ padding: '0.75rem 1rem' }}
                    />
                    {user.role !== "system_admin" && (
                      <p style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '0.5rem', fontStyle: 'italic' }}>
                        * Contact a system administrator to change your display name.
                      </p>
                    )}
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600 }}>Email Address</label>
                    <input 
                      type="email" 
                      value={email} 
                      onChange={(e) => setEmail(e.target.value)} 
                      placeholder="email@example.com" 
                      required 
                      style={{ padding: '0.75rem 1rem' }}
                    />
                  </div>
                </div>

                {user.role === "student" && (
                  <div className="form-group">
                    <label style={{ fontWeight: 600 }}>Registration Number</label>
                    <input 
                      value={registrationNumber} 
                      onChange={(e) => setRegistrationNumber(e.target.value)} 
                      placeholder="REG/123/456" 
                      disabled={true}
                      style={{ padding: '0.75rem 1rem', background: 'var(--accent)' }}
                    />
                  </div>
                )}

                <div style={{ marginTop: '3rem', paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
                  <div style={{ marginBottom: '1.5rem' }}>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.25rem' }}>Security</h3>
                    <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>Update your password to keep your account secure.</p>
                  </div>
                  <div className="form-group" style={{ maxWidth: '450px' }}>
                    <label style={{ fontWeight: 600 }}>New Password</label>
                    <PasswordInput value={password} onChange={setPassword} placeholder="Enter new password to change" />
                    <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', marginTop: '0.6rem' }}>
                      Leave blank if you don't want to change your current password.
                    </p>
                  </div>
                </div>

                <div style={{ marginTop: '3rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
                  <button type="submit" className="btn btn-primary" disabled={loading} style={{ padding: '0.75rem 2.5rem', fontWeight: 700 }}>
                    {loading ? "Saving..." : "Save Settings"}
                  </button>
                </div>
              </form>
            </div>
          </section>
        </div>
      </div>
    </DashboardLayout>
  );
}

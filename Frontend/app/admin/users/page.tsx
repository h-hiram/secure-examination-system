"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, User } from "@/lib/api";
import { Skeleton, TableRowSkeleton } from "@/components/Skeleton";
import { PasswordInput } from "@/components/PasswordInput";
import { DEMO_FEATURES } from "@/lib/demoMode";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export default function AdminUsersPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const { showAlert } = useAlert();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  
  
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [editForm, setEditForm] = useState({ full_name: "", email: "", registration_number: "", role: "student", password: "" });
  const [savingEdit, setSavingEdit] = useState(false);

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  const fetchUsers = () => {
    setLoading(true);
    api<User[]>("/users")
      .then(res => {
        // Filter out the current system admin from the list to prevent self-deletion
        setUsers(res.filter(u => u.id !== user?.id));
      })
      .catch(() => showAlert("Failed to load users.", "error"))
      .finally(() => {
        setLoading(false);
        // Handle ?create=true from sidebar
        if (window.location.search.includes("create=true")) {
          openCreate();
          // Remove the query param to avoid re-opening on manual refresh
          window.history.replaceState({}, '', window.location.pathname);
        }
      });
  };

  useEffect(() => {
    if (!DEMO_FEATURES.canManageUsers) {
      router.push("/admin");
      return;
    }
    if (!user || user.role !== "system_admin") return;
    fetchUsers();
  }, [user?.id, router]);

  const openEdit = (u: User) => {
    setEditingUser(u);
    setIsCreating(false);
    setEditForm({
      full_name: u.full_name || "",
      email: u.email || "",
      registration_number: u.registration_number || "",
      role: u.role || "",
      password: ""
    });
  };

  const openCreate = () => {
    setEditingUser(null);
    setIsCreating(true);
    setEditForm({
      full_name: "",
      email: "",
      registration_number: "",
      role: "student",
      password: ""
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const body: any = { ...editForm };
      if (!body.password) delete body.password;
      
      if (isCreating) {
        await api("/users", {
          method: "POST",
          body
        });
        showAlert("User created successfully.", "success");
      } else if (editingUser) {
        await api(`/users/${editingUser.id}`, {
          method: "PUT",
          body
        });
        showAlert("User updated successfully.", "success");
      }
      
      setEditingUser(null);
      setIsCreating(false);
      fetchUsers();
    } catch (err: any) {
      showAlert(err.message || "Action failed.", "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleActive = async (u: User) => {
    try {
      const updated = await api<User>(`/users/${u.id}`, {
        method: "PUT",
        body: { is_active: !u.is_active },
      });
      setUsers((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      showAlert(updated.is_active ? "User enabled successfully." : "User disabled successfully.", "success");
    } catch {
      showAlert("Failed to update user status.", "error");
    }
  };

  const deleteUser = async (u: User) => {
    if (!confirm(`Are you sure you want to PERMANENTLY delete ${u.full_name}? This cannot be undone.`)) return;
    try {
      
      
      await api(`/users/${u.id}`, { method: "DELETE" });
      showAlert("User account has been disabled/removed.", "success");
      fetchUsers();
    } catch {
      showAlert("Failed to delete user.", "error");
    }
  };

  if (authLoading) {
    return (
      <DashboardLayout>
        <header style={{ marginBottom: "2rem" }}>
          <Skeleton variant="text" width="30%" height={32} />
        </header>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>User</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <TableRowSkeleton columns={4} />
              <TableRowSkeleton columns={4} />
            </tbody>
          </table>
        </div>
      </DashboardLayout>
    );
  }

  if (!user || user.role !== "system_admin") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <header style={{ marginBottom: "2rem", display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <h1 style={{ fontSize: "1.75rem", fontWeight: 700 }}>User Management</h1>
            <p style={{ color: "var(--muted-foreground)" }}>Monitor and manage all system users and their access levels.</p>
          </div>
          <button className="btn btn-primary" onClick={openCreate}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
            Add New User
          </button>
        </header>

        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div className="table-container" style={{ border: 'none', padding: '2rem' }}>
              <table>
                <tbody>
                  <TableRowSkeleton columns={6} />
                  <TableRowSkeleton columns={6} />
                  <TableRowSkeleton columns={6} />
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-container" style={{ border: 'none' }}>
              <table>
                <thead>
                  <tr>
                    <th>User Details</th>
                    <th>Registration</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{u.email}</div>
                      </td>
                      <td>
                        <code style={{ background: 'var(--accent)', padding: '0.2rem 0.4rem', borderRadius: '4px', fontSize: '0.75rem' }}>
                          {u.registration_number || "N/A"}
                        </code>
                      </td>
                      <td>
                        <span style={{ fontSize: '0.875rem', textTransform: 'capitalize' }}>
                          {u.role?.replace("_", " ")}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${u.is_active !== false ? 'badge-success' : 'badge-warning'}`}>
                          {u.is_active !== false ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {u.role !== "system_admin" && (
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button 
                              type="button" 
                              className="btn btn-secondary" 
                              style={{ padding: "0.4rem 0.8rem", fontSize: "0.8125rem" }} 
                              onClick={() => openEdit(u)}
                            >
                              Edit
                            </button>
                            <button 
                              type="button" 
                              className={`btn ${u.is_active !== false ? 'btn-ghost' : 'btn-primary'}`} 
                              style={{ padding: "0.4rem 0.8rem", fontSize: "0.8125rem", color: u.is_active !== false ? "var(--destructive)" : "" }} 
                              onClick={() => toggleActive(u)}
                            >
                              {u.is_active !== false ? "Disable" : "Enable"}
                            </button>
                            <button 
                              type="button" 
                              className="btn btn-ghost" 
                              style={{ padding: "0.4rem 0.8rem", fontSize: "0.8125rem", color: "var(--destructive)" }} 
                              onClick={() => deleteUser(u)}
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Create/Edit User Modal */}
        {(editingUser || isCreating) && (
          <div className="warning-popup" style={{ zIndex: 10000, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}>
            <div className="card" style={{ maxWidth: "500px", width: '100%', padding: '2.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <h2 style={{ margin: 0 }}>{isCreating ? "Add New User" : "Edit User"}</h2>
                <button className="btn btn-ghost" onClick={() => { setEditingUser(null); setIsCreating(false); }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
                </button>
              </div>

              <form onSubmit={handleEditSubmit}>
                <div className="form-group">
                  <label>Full Name</label>
                  <input 
                    value={editForm.full_name} 
                    onChange={(e) => setEditForm({...editForm, full_name: e.target.value})} 
                    placeholder="User's Full Name" 
                    required 
                  />
                </div>

                <div className="form-group">
                  <label>Email Address</label>
                  <input 
                    type="email"
                    value={editForm.email} 
                    onChange={(e) => setEditForm({...editForm, email: e.target.value})} 
                    placeholder="email@example.com" 
                    required 
                  />
                </div>

                <div className="form-group">
                  <label>Role</label>
                  <select 
                    value={editForm.role} 
                    onChange={(e) => setEditForm({...editForm, role: e.target.value})}
                    required
                  >
                    <option value="student">Student</option>
                    <option value="exam_admin">Exam Administrator</option>
                    <option value="system_admin">System Administrator</option>
                  </select>
                </div>

                {editForm.role === "student" && (
                  <div className="form-group">
                    <label>Registration Number</label>
                    <input 
                      value={editForm.registration_number} 
                      onChange={(e) => setEditForm({...editForm, registration_number: e.target.value})} 
                      placeholder="e.g. S12/34567/20" 
                      required={editForm.role === "student"}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label>{isCreating ? "Password" : "Change Password (optional)"}</label>
                  <PasswordInput 
                    value={editForm.password} 
                    onChange={(value) => setEditForm({...editForm, password: value})} 
                    placeholder={isCreating ? "Enter password" : "Leave blank to keep current"}
                    required={isCreating}
                  />
                </div>

                <div style={{ display: 'flex', gap: '1rem', marginTop: '2.5rem' }}>
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    style={{ flex: 1 }} 
                    onClick={() => { setEditingUser(null); setIsCreating(false); }}
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="btn btn-primary" 
                    style={{ flex: 1 }} 
                    disabled={savingEdit}
                  >
                    {savingEdit ? "Saving..." : isCreating ? "Create User" : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
    </DashboardLayout>
  );
}

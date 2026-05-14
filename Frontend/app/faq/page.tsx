"use client";

import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

const FAQ_ITEMS = [
  {
    q: "What is the Secure Exam System?",
    a: "A rule-based online examination platform with integrity monitoring. Students take exams under proctoring rules (webcam, no tab switch, no copy/paste, nearby device scan). Exam administrators create exams and mark subjective questions; students join by exam code and view results when published.",
  },
  {
    q: "How do I join an exam as a student?",
    a: "Sign in as a student, go to the Join Exam section in the sidebar, and enter the exam code shared by your lecturer (e.g. EXAM-A1B2C3). Click Continue to open the exam preview, accept the consent, then Start exam. Ensure your webcam is allowed and you are in a quiet place with only one person in view.",
  },
  {
    q: "Why does the timer show 0m 0s?",
    a: "The countdown is based on when you started the attempt and the exam duration, in UTC. If your device time is wrong, the timer can be off. Ensure your device date and time are set correctly, or contact your lecturer. All displayed times in the system use East Africa Time (EAT).",
  },
  {
    q: "What counts as a violation?",
    a: "Tab or window switch, copy/paste/right-click, leaving the camera view, multiple faces in the webcam, nearby devices detected (e.g. phone), and similar behaviour. Each violation is recorded; after a set number (e.g. 5) the exam is locked and submitted automatically. Warnings are shown on screen.",
  },
  {
    q: "Do I have to allow the webcam?",
    a: "Yes. The webcam must be on for the duration of the exam. No face detected or multiple faces count as violations and can lead to lockout. Please allow camera access when prompted otherwise you will not be allowed access.",
  },
  {
    q: "What are “nearby devices”?",
    a: "The system may scan for Bluetooth devices (e.g. phones, laptops) nearby. If other devices are detected, it is logged as a violation. Keep only one device in use for the exam to avoid lockout.",
  },
  {
    q: "When can I see my results?",
    a: "After the examiner marks any short-answer or essay questions and publishes results, you will see your score and details under My results. Results may also become visible after a release delay. Times are shown in East Africa Time (EAT).",
  },
  {
    q: "How do I create an exam as a lecturer?",
    a: "Sign in as Exam Administrator, go to Create exam, fill in title, unit code, and start date/time (in East Africa Time). After creating, copy the exam code and add questions (multiple choice and/or short answer/essay). Share the code with students so they can join.",
  },
  {
    q: "How do I mark non-multiple-choice answers?",
    a: "As an exam administrator, open the exam, go to Attempts and results, then click Mark answers for a submitted attempt. You can award marks and optional feedback for each short-answer and essay question, then Save marks.",
  },
  {
    q: "Who can I contact for help?",
    a: "Contact your course lecturer or institution administrator for exam codes, timing issues, and result queries. For technical issues with the platform, refer to your institution’s IT support.",
  },
];

export default function FAQPage() {
  const { user } = useAuth();

  const content = (
    <div className={user ? "" : "card"} style={{ maxWidth: "800px", margin: user ? "0" : "0 auto", padding: user ? "0" : "3rem" }}>
      <header style={{ marginBottom: '3rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '1rem' }}>Support Center</h1>
        <p style={{ color: "var(--muted-foreground)", fontSize: '1.125rem' }}>
          Everything you need to know about the examination platform.
        </p>
      </header>

      <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
        {FAQ_ITEMS.map((item, i) => (
          <div key={i} style={{ paddingBottom: "2rem", borderBottom: "1px solid var(--border)" }}>
            <h3 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.75rem", color: "var(--foreground)" }}>{item.q}</h3>
            <p style={{ margin: 0, color: "var(--secondary-foreground)", lineHeight: 1.7 }}>{item.a}</p>
          </div>
        ))}
      </div>
      
      {!user && (
        <div style={{ marginTop: "3rem", textAlign: "center", paddingTop: '2rem', borderTop: '1px solid var(--border)' }}>
          <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem' }}>Still have questions?</p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <Link href="/" className="btn btn-secondary">Back to Home</Link>
            <Link href="/login" className="btn btn-primary">Sign in</Link>
          </div>
        </div>
      )}
    </div>
  );

  if (user) {
    return <DashboardLayout>{content}</DashboardLayout>;
  }

  return (
    <div className="app-shell">
      <nav className="nav">
        <Link href="/" className="brand">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-shield-check"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1-1z"/><path d="m9 12 2 2 4-4"/></svg>
          SecureExam
        </Link>
        <div className="nav-links">
          <Link href="/login" className="btn btn-ghost">Sign in</Link>
          <Link href="/signup" className="btn btn-primary">Get Started</Link>
        </div>
      </nav>
      <main className="main-content">
        {content}
      </main>
    </div>
  );
}

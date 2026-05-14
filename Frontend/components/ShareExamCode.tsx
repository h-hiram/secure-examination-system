"use client";

import React from "react";
import { useAlert } from "@/context/AlertContext";

interface ShareExamCodeProps {
  examCode: string;
}

export const ShareExamCode = ({ examCode }: ShareExamCodeProps) => {
  const { showAlert } = useAlert();

  return (
    <div className="card" style={{ padding: '1.5rem', marginBottom: '1.5rem', background: 'var(--accent)', border: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <p style={{ margin: 0, fontWeight: 700, color: 'var(--foreground)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          Share this code with students: 
          <code style={{ padding: '0.4rem 0.75rem', background: 'var(--primary)', color: 'white', borderRadius: '6px', fontSize: '1.25rem', fontWeight: 900, letterSpacing: '0.05em' }}>
            {examCode}
          </code>
        </p>
        
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(examCode);
              showAlert("Code copied to clipboard!", "success");
            }}
            className="btn btn-secondary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.5rem 1rem' }}
            title="Copy to clipboard"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            Copy
          </button>
          
          <a 
            href={`mailto:?subject=Exam Access Code&body=Please use the following code to access your exam: ${examCode}`}
            className="btn btn-ghost"
            style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            title="Share via Email"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
          </a>

          <a 
            href={`https://wa.me/?text=Exam%20Access%20Code:%20${examCode}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost"
            style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            title="Share via WhatsApp"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 1 1-7.6-11.7 8.38 8.38 0 0 1 3.8.9L21 3.5l-1 4.5z"/></svg>
          </a>
        </div>
      </div>
    </div>
  );
};

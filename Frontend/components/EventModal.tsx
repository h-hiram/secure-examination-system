"use client";

import { useState, useEffect } from "react";
import { api, ExamAttempt, MonitoringEvent } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { monitoringMessage } from "@/lib/monitoringText";
import toast from "react-hot-toast";

interface EventModalProps {
  attemptId: number;
  onClose: () => void;
}

export default function EventModal({ attemptId, onClose }: EventModalProps) {
  const [events, setEvents] = useState<MonitoringEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const list = await api<MonitoringEvent[]>("/monitoring/attempt/" + attemptId + "/events");
        setEvents(list);
      } catch {
        toast.error("Failed to load events.");
        setEvents([]);
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, [attemptId]);

  if (loading) return <div className="modal-overlay"><div className="modal-content">Loading monitoring events...</div></div>;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '600px', width: '100%', maxHeight: '80vh', overflowY: 'auto' }}>
        <header style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Monitoring Events</h2>
          <button onClick={onClose} className="btn btn-ghost" style={{ padding: '0.5rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </header>

        {events.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--muted-foreground)' }}>
            <p>No integrity events recorded for this attempt.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {events.map((e, i) => (
              <div key={i} className="card" style={{ padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: '4px solid var(--warning)' }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.9375rem' }}>{monitoringMessage(e.event_type)}</div>
                  {e.details && <div style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)' }}>{e.details}</div>}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', whiteSpace: 'nowrap', textAlign: 'right' }}>
                  {e.server_timestamp ? formatInKenya(e.server_timestamp) : "-"}
                </div>
              </div>
            ))}
          </div>
        )}

        <footer style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={onClose} className="btn btn-primary">Close</button>
        </footer>
      </div>
    </div>
  );
}

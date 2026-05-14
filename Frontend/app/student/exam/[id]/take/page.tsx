"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, ExamAttempt, Exam, Question, Answer } from "@/lib/api";
import { parseUTC } from "@/lib/dateUtils";
import { monitoringMessage } from "@/lib/monitoringText";
import { isPersonalWindowExpired } from "@/lib/resumeService";
import { Skeleton } from "@/components/Skeleton";
import { ExamMonitor } from "@/components/ExamMonitor";
import toast from "react-hot-toast";

type MonitoringLogResponse = { warning_count: number; warning_threshold: number; is_locked: boolean; was_hard_violation?: boolean; is_soft_warning?: boolean };

const VIOLATION_EVENT_TYPES = new Set([
  "nearby_devices_detected",
  "multiple_faces_detected",
  "no_face_detected",
  "tab_switch",
  "copy_attempt",
  "paste_attempt",
  "context_menu",
  "window_blur",
  "away_from_camera"
]);

export default function TakeExamPage() {
  const params = useParams();
  const examId = Number(params.id);
  const { user, loading: authLoading } = useAuth();
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const attemptRef = useRef<ExamAttempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [answers, setAnswers] = useState<Record<number, { value_text?: string; value_option_ids?: number[] }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [offline, setOffline] = useState(false);
  const [warningPopup, setWarningPopup] = useState<{ message: string; remaining?: number; threshold?: number; isSoft?: boolean } | null>(null);
  const [multipleFacesPopup, setMultipleFacesPopup] = useState(false);
  const [locked, setLocked] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [leftScreenPopup, setLeftScreenPopup] = useState(false);
  const [timeLeft, setTimeLeft] = useState("");
  const router = useRouter();

  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  const threshold = attempt?.warning_threshold ?? 5;
  const warnings = attempt?.warning_count ?? 0;

  const logMonitoringEvent = useCallback(
    async (eventType: string, details?: string, confidence?: number, customMessage?: string) => {
      const curAttempt = attemptRef.current;
      if (!curAttempt || curAttempt.submitted_at || curAttempt.is_locked) return;

      // Rate limit high-frequency events (e.g. no_face, multiple_faces) to once every 3 seconds to avoid server flood
      const lastLog = (window as any)[`last_log_${eventType}`] || 0;
      const now = Date.now();
      if (["no_face_detected", "multiple_faces_detected", "window_blur"].includes(eventType) && now - lastLog < 3000) {
        return;
      }
      (window as any)[`last_log_${eventType}`] = now;

      const clientTs = new Date().toISOString();
      const eventId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).substring(2) + Date.now().toString(36);
      const payload = { 
        attempt_id: curAttempt.id, 
        event_type: eventType, 
        details, 
        confidence, 
        client_timestamp: clientTs,
        event_id: eventId 
      };
      const msg = customMessage ?? monitoringMessage(eventType);

      const isViolationEvent = VIOLATION_EVENT_TYPES.has(eventType);
      if (isViolationEvent) {
        console.warn("[Exam violation recorded]", eventType, details ?? "", { attempt_id: curAttempt.id });
      }

      if (offline) {
        try {
          const queue = JSON.parse(localStorage.getItem("violation_queue") || "[]");
          queue.push({ ...payload, client_timestamp: clientTs });
          localStorage.setItem("violation_queue", JSON.stringify(queue));
        } catch (e) {
          console.error("[Exam] Failed to queue violation offline", e);
        }
        if (isViolationEvent) {
          setAttempt((a) => (a ? { ...a, warning_count: (a.warning_count ?? 0) + 1 } : null));
          setWarningPopup({ message: "Violation recorded (offline). " + msg, remaining: Math.max(0, threshold - (warnings + 1)), threshold });
        }
        return;
      }
      try {
        const data = await api<MonitoringLogResponse>("/monitoring/log", { method: "POST", body: payload });
        if (data.was_hard_violation) {
          setAttempt((a) => (a ? { ...a, warning_count: data.warning_count, is_locked: data.is_locked ?? a.is_locked } : null));
          setWarningPopup({
            message: "Violation recorded. " + msg,
            remaining: (data.warning_threshold ?? threshold) - data.warning_count,
            threshold: data.warning_threshold ?? threshold,
          });
        } else if (data.is_soft_warning) {
          setWarningPopup({
            message: msg + " (Repeated offenses will result in a recorded violation)",
            isSoft: true
          });
        }
        if (data.is_locked) setLocked(true);
      } catch (err) {
        console.error("[Exam] Failed to send violation to server, queueing for retry", err);
        try {
          const queue = JSON.parse(localStorage.getItem("violation_queue") || "[]");
          queue.push({ ...payload, client_timestamp: clientTs });
          localStorage.setItem("violation_queue", JSON.stringify(queue));
        } catch (e) {
          console.error("[Exam] Failed to queue violation", e);
        }
        if (isViolationEvent) {
          setAttempt((a) => (a ? { ...a, warning_count: (a.warning_count ?? 0) + 1 } : null));
          setWarningPopup({ message: "Violation recorded (will sync when online). " + msg, remaining: Math.max(0, threshold - (warnings + 1)), threshold });
        }
      }
    },
    [offline, threshold, warnings]
  );

  useEffect(() => {
    if (!examId || !user || user.role !== "student") return;
    Promise.all([
      api<ExamAttempt & { questions_order?: number[]; warning_threshold?: number }>("/attempts/start/" + examId, { method: "POST" }),
      api<Exam>("/exams/" + examId).catch(() => null),
    ])
      .then(([data, examData]) => {
        setAttempt(data);
        setExam(examData || null);
        const ans: Record<number, { value_text?: string; value_option_ids?: number[] }> = {};
        (data.answers || []).forEach((a: Answer) => {
          try {
            if (a.value_text) ans[a.question_id] = { value_text: a.value_text };
            if (a.value_option_ids) ans[a.question_id] = { ...ans[a.question_id], value_option_ids: JSON.parse(a.value_option_ids as unknown as string) };
          } catch {
            ans[a.question_id] = ans[a.question_id] || {};
          }
        });
        setAnswers(ans);
      })
      .catch((err: Error) => {
        toast.error(err.message || "Could not start exam");
        router.push("/student");
      })
      .finally(() => setLoading(false));
  }, [examId, user, router]);

  useEffect(() => {
    const onVisibility = () => {
      const cur = attemptRef.current;
      if (document.visibilityState === "hidden" && cur && !cur.submitted_at && !cur.is_locked) {
        logMonitoringEvent("tab_switch", "User switched away from the exam tab/window.", undefined, "Security Alert: You are not allowed to switch tabs or windows during the exam. Please stay on this page to avoid being locked out.");
      }
    };
    const onBlur = () => {
      const cur = attemptRef.current;
      if (cur && !cur.submitted_at && !cur.is_locked) {
        logMonitoringEvent("window_blur", "Exam window lost focus.", undefined, "Security Alert: The exam window lost focus. Please ensure you do not click outside the browser or switch to other applications.");
      }
    };
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      const cur = attemptRef.current;
      if (cur && !cur.submitted_at && !cur.is_locked) logMonitoringEvent("copy_attempt", "User tried to copy content.", undefined, "Security Alert: Copying text is strictly prohibited during the examination to ensure academic integrity.");
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      const cur = attemptRef.current;
      if (cur && !cur.submitted_at && !cur.is_locked) logMonitoringEvent("paste_attempt", "User tried to paste content.", undefined, "Security Alert: Pasting text is strictly prohibited. All answers must be typed directly into the exam portal.");
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      const cur = attemptRef.current;
      if (cur && !cur.submitted_at && !cur.is_locked) logMonitoringEvent("context_menu", "User tried to open context menu (right-click).", undefined, "Security Alert: Right-clicking and the context menu are disabled during the exam to prevent unauthorized actions.");
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    document.addEventListener("copy", onCopy);
    document.addEventListener("paste", onPaste);
    document.addEventListener("contextmenu", onContextMenu);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("contextmenu", onContextMenu);
    };
  }, [logMonitoringEvent]);

  useEffect(() => {
    // DevTools / VM detection — runs every 10s
    // Note: console.log removed (P2.6) — size-heuristic only
    const securityCheck = setInterval(() => {
      const a = attemptRef.current;
      if (!a || a.submitted_at || a.is_locked) return;

      const threshold = 160;
      const widthDiff = window.outerWidth - window.innerWidth;
      const heightDiff = window.outerHeight - window.innerHeight;
      if (widthDiff > threshold || heightDiff > threshold) {
        logMonitoringEvent("devtools_suspected", "Browser developer tools were likely opened (size heuristic).", 0.7, "Security Alert: Opening developer tools is strictly prohibited. This activity has been logged for review.");
      }

      let vmDetected = false;
      let vmDetails = "";
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (gl) {
          const debugInfo = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
          if (debugInfo) {
            const renderer = (gl as WebGLRenderingContext).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
            if (renderer && /VMware|VirtualBox|Mesa|SwiftShader|Google SwiftShader|Virtual/i.test(renderer)) {
              vmDetected = true;
              vmDetails = `Suspicious WebGL Renderer: ${renderer}`;
            }
          }
        }
      } catch { /* WebGL unavailable */ }
      if (navigator.webdriver) {
        vmDetected = true;
        vmDetails += (vmDetails ? " | " : "") + "Automation tool/WebDriver detected";
      }
      if (vmDetected) {
        logMonitoringEvent("vm_suspected", vmDetails || "Virtual Machine or automated environment suspected.", 0.6, "Security Alert: Running the exam in a virtual machine or automated environment is prohibited.");
      }
    }, 10000);
    return () => clearInterval(securityCheck);
  }, [logMonitoringEvent]);

  // ── webcam & face detection handled by <ExamMonitor> component ──

  const deviceScanLoggedRef = useRef(false);
  const nearbyDevicesCooldownRef = useRef(false);
  useEffect(() => {
    const cur = attemptRef.current;
    if (!cur || cur.submitted_at || cur.is_locked || locked) return;
    let cancelled = false;
    let intervalId: ReturnType<typeof setInterval>;
    let timeoutId: ReturnType<typeof setTimeout>;
    const runScan = async () => {
      const a = attemptRef.current;
      if (cancelled || !a || a.submitted_at || a.is_locked || locked) return;
      const nav = navigator as unknown as {
        bluetooth?: {
          getAvailability(): Promise<boolean>;
          requestLEScan?(opts: { acceptAllAdvertisements: boolean }): Promise<{ stop(): void }>;
          addEventListener?(type: string, fn: (e: { device?: { id?: string; name?: string } }) => void): void;
          removeEventListener?(type: string, fn: (e: unknown) => void): void;
        };
      };
      if (!nav.bluetooth?.getAvailability) {
        if (!deviceScanLoggedRef.current) {
          deviceScanLoggedRef.current = true;
          await logMonitoringEvent("device_scan_unavailable", "Bluetooth API not supported", undefined, "Device scan unavailable. Monitoring continues.");
        }
        return;
      }
      try {
        const available = await nav.bluetooth.getAvailability();
        if (!available) {
          if (!deviceScanLoggedRef.current) {
            deviceScanLoggedRef.current = true;
            await logMonitoringEvent("device_scan_unavailable", "Bluetooth not available", undefined, "Device scan unavailable.");
          }
          return;
        }
        if (!nav.bluetooth.requestLEScan) return;
        const scanner = await nav.bluetooth.requestLEScan!({ acceptAllAdvertisements: true });
        const devices = new Set<string>();
        const onAdv = (e: { device?: { id?: string; name?: string } }) => {
          const id = e.device?.id ?? e.device?.name ?? "unknown";
          devices.add(String(id));
        };
        nav.bluetooth.addEventListener?.("advertisementreceived", onAdv as (e: unknown) => void);
        await new Promise((r) => setTimeout(r, 8000));
        scanner.stop?.();
        nav.bluetooth.removeEventListener?.("advertisementreceived", onAdv as (e: unknown) => void);
        if (!cancelled && devices.size > 0 && !nearbyDevicesCooldownRef.current) {
          nearbyDevicesCooldownRef.current = true;
          const detail = `Nearby device(s) detected: ${devices.size} (e.g. phone/laptop within range)`;
          console.warn("[Exam] Nearby device(s) detected - violation logged", { count: devices.size, attempt_id: a.id });
          try {
            await logMonitoringEvent(
              "nearby_devices_detected",
              detail,
              0.8,
              "Security Alert: Unauthorized electronic devices detected nearby. Please remove all secondary devices from your testing area immediately."
            );
          } catch (e) {
            console.error("[Exam] Error logging nearby_devices_detected", e);
          }
          setTimeout(() => {
            nearbyDevicesCooldownRef.current = false;
          }, 60000);
        }
      } catch (e) {
        if (!deviceScanLoggedRef.current) {
          deviceScanLoggedRef.current = true;
          console.warn("[Exam] Bluetooth/nearby device scan failed", e);
          try {
            await logMonitoringEvent(
              "device_scan_unavailable",
              e instanceof Error ? e.message : "Bluetooth scan denied or failed",
              undefined,
              "Device scan unavailable. Monitoring continues."
            );
          } catch (logErr) {
            console.error("[Exam] Error logging device_scan_unavailable", logErr);
          }
        }
      }
    };
    timeoutId = setTimeout(() => { runScan(); }, 1000);
    intervalId = setInterval(runScan, 25000);
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      if (intervalId) clearInterval(intervalId);
    };
  }, [logMonitoringEvent, locked]);

  useEffect(() => {
    const onOffline = () => setOffline(true);
    const onOnline = () => {
      setOffline(false);
      const cur = attemptRef.current;
      let queue: any[] = [];
      try {
        queue = JSON.parse(localStorage.getItem("violation_queue") || "[]");
      } catch (e) {
        console.error("[Exam] Failed to read violation queue", e);
      }
      
      if (queue.length > 0 && cur) {
        api<{ warning_count: number; warning_threshold?: number; is_locked: boolean }>("/monitoring/batch", {
          method: "POST",
          body: { attempt_id: cur.id, events: queue },
        })
          .then((data) => {
            setAttempt((a) => (a ? { ...a, warning_count: data.warning_count ?? a.warning_count, warning_threshold: data.warning_threshold ?? a.warning_threshold, is_locked: data.is_locked ?? a.is_locked } : null));
            if (data.is_locked) setLocked(true);
            try {
              localStorage.setItem("violation_queue", "[]");
            } catch (e) {
              console.error("[Exam] Failed to clear violation queue", e);
            }
          })
          .catch((err) => {
            console.error("[Exam] Failed to sync violation batch, will retry next time online", err);
          });
      }
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
    };
  }, []);

  const saveAnswers = useCallback(() => {
    const cur = attemptRef.current;
    if (!cur || cur.submitted_at || cur.is_locked || locked) return;
    const list = Object.entries(answers).map(([qid, v]) => ({
      question_id: Number(qid),
      value_text: v.value_text,
      value_option_ids: v.value_option_ids,
    }));
    setSaving(true);
    api("/attempts/" + cur.id + "/answers", { method: "POST", body: list })
      .then(() => {})
      .catch(() => {
        const key = "answer_queue_" + cur.id;
        const existing = JSON.parse(localStorage.getItem(key) || "[]");
        localStorage.setItem(key, JSON.stringify([...existing, { answers: list, ts: new Date().toISOString() }]));
      })
      .finally(() => setSaving(false));
  }, [answers, locked]);

  useEffect(() => {
    const cur = attemptRef.current;
    if (!cur || cur.submitted_at || cur.is_locked || locked) return;
    // P2.4: 5s debounce (was 2s) — reduces API calls during continuous typing
    saveTimeoutRef.current = setTimeout(saveAnswers, 5000);
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, [answers, locked, saveAnswers]);

  const startedAtUtc = attempt?.started_at ? parseUTC(attempt.started_at) : null;
  const examEffectiveEndAt = exam?.effective_end_at ? parseUTC(exam.effective_end_at) : null;
  const durationMs = (exam?.duration_minutes ?? 60) * 60 * 1000;

  // If the student has a personal deadline (unlocked after exam ended), use that as the countdown target
  const personalDeadlineAt = attempt?.personal_deadline ? parseUTC(attempt.personal_deadline) : null;
  const isOnPersonalWindow = !!personalDeadlineAt && !attempt?.submitted_at;

  const studentEndAt = startedAtUtc && durationMs > 0 ? new Date(startedAtUtc.getTime() + durationMs) : null;
  const normalEndAt = (studentEndAt && examEffectiveEndAt)
    ? (studentEndAt < examEffectiveEndAt ? studentEndAt : examEffectiveEndAt)
    : (studentEndAt || examEffectiveEndAt);

  // Personal window overrides normal end when set and in the future
  const endAt = (isOnPersonalWindow && personalDeadlineAt) ? personalDeadlineAt : normalEndAt;

  useEffect(() => {
    if (!endAt || attempt?.submitted_at || locked) return;
    const update = () => {
      const ms = endAt.getTime() - Date.now();
      if (Number.isNaN(ms) || ms <= 0) {
        setTimeLeft("0m 0s");
        if (!attempt?.submitted_at && !locked) {
          actualSubmitRef.current();
        }
        return;
      }
      const minutes = Math.floor(ms / 60000);
      const seconds = Math.floor((ms % 60000) / 1000);
      setTimeLeft(minutes + "m " + seconds + "s");
    };
    update();
    const t = setInterval(update, 1000);
    return () => clearInterval(t);
  }, [endAt?.getTime(), attempt?.submitted_at, locked]);

  const questionsOrder = attempt?.questions_order ?? [];
  const questionsList = (exam as Exam & { questions?: Question[] })?.questions ?? [];
  // Use backend-provided stable order; fall back to sorted list (never re-shuffle client-side)
  const orderedQuestions = questionsOrder.length
    ? (questionsOrder.map((qid) => questionsList.find((q) => q.id === qid)).filter(Boolean) as Question[])
    : [...questionsList].sort((a, b) => a.sort_order - b.sort_order);

  const saveAnswersPromise = useCallback(() => {
    const cur = attemptRef.current;
    if (!cur || cur.submitted_at || cur.is_locked || locked) return Promise.resolve();
    const list = Object.entries(answers).map(([qid, v]) => ({
      question_id: Number(qid),
      value_text: v.value_text,
      value_option_ids: v.value_option_ids,
    }));
    return api("/attempts/" + cur.id + "/answers", { method: "POST", body: list }).catch(() => {
      const key = "answer_queue_" + cur.id;
      const existing = JSON.parse(localStorage.getItem(key) || "[]");
      localStorage.setItem(key, JSON.stringify([...existing, { answers: list, ts: new Date().toISOString() }]));
    });
  }, [answers, locked]);

  const actualSubmit = useCallback(async () => {
    const cur = attemptRef.current;
    if (!cur) return;
    setSubmitting(true);
    try {
      await saveAnswersPromise();
      await api("/attempts/" + cur.id + "/submit", { method: "POST" });
      toast.success("Exam submitted.");
      router.push("/student/results");
    } catch (e) {
      toast.error("Submit failed. Try again.");
      setSubmitting(false);
    }
  }, [saveAnswersPromise, router]);

  const actualSubmitRef = useRef(actualSubmit);
  useEffect(() => {
    actualSubmitRef.current = actualSubmit;
  }, [actualSubmit]);

  const handleSubmitClick = () => {
    if (!attempt) return;
    const unanswered = orderedQuestions.filter((q) => {
      if (!q) return false;
      const val = answers[q.id] || {};
      if (q.question_type === "short_answer" || q.question_type === "essay") return !(val.value_text || "").trim();
      if (q.question_type === "single_mcq" || q.question_type === "multiple_mcq") return !(val.value_option_ids?.length);
      return false;
    });
    if (unanswered.length > 0) {
      setShowReviewModal(true);
      setPendingSubmit(true);
    } else {
      actualSubmit();
    }
  };

  const jumpToQuestion = (idx: number) => {
    setCurrentQuestionIndex(idx);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const updateAnswer = (questionId: number, value: { value_text?: string; value_option_ids?: number[] }) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), ...value },
    }));
  };

  const currentQuestion = orderedQuestions[currentQuestionIndex] || null;
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] || {} : {};

  const handleNext = () => {
    if (currentQuestionIndex < orderedQuestions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(currentQuestionIndex - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (authLoading || loading || !attempt) return (
    <div className="app-shell">
      <nav className="nav">
        <Skeleton variant="text" width={200} height={24} />
      </nav>
      <main className="main-content">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '2rem' }}>
          <div className="card">
            <Skeleton variant="text" width="40%" height={32} />
            <Skeleton variant="rect" height={200} style={{ marginTop: '1rem' }} />
          </div>
          <div className="card">
            <Skeleton variant="rect" height={400} />
          </div>
        </div>
      </main>
    </div>
  );

  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;

  if (attempt.submitted_at || attempt.is_locked || locked) {
    return (
      <div className="app-shell">
        <main className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ maxWidth: '500px', textAlign: 'center', padding: '3rem' }}>
            <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: (attempt.is_locked || locked) ? '#fef2f2' : '#ecfdf5', color: (attempt.is_locked || locked) ? '#ef4444' : '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
              {(attempt.is_locked || locked) ? (
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              ) : (
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12"/></svg>
              )}
            </div>
            <h1 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Exam {attempt.is_locked ? "Locked" : "Submitted"}</h1>
            <p style={{ color: 'var(--muted-foreground)', marginBottom: '2rem' }}>
              {attempt.is_locked 
                ? (attempt.lock_reason || "Your access has been restricted due to multiple rule violations.") 
                : "Your examination has been successfully submitted and recorded."}
            </p>
            <Link href="/student/results" className="btn btn-primary" style={{ width: '100%' }}>View Results & History</Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell" style={{ background: 'var(--secondary)', minHeight: '100vh' }}>
      {offline && (
        <div style={{ background: 'var(--destructive)', color: 'white', padding: '0.5rem', textAlign: 'center', fontSize: '0.875rem', fontWeight: 600 }}>
          Connection lost. Your answers are being saved locally and will sync automatically.
        </div>
      )}
      {/* Personal window banner — shown only for unlocked students continuing after exam ended */}
      {isOnPersonalWindow && (
        <div style={{ background: 'linear-gradient(90deg, #059669, #10b981)', color: 'white', padding: '0.625rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.875rem', fontWeight: 600 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
            Your exam has been reopened by your lecturer. Complete and submit within your allocated time.
          </div>
          <span style={{ background: 'rgba(255,255,255,0.2)', padding: '0.2rem 0.75rem', borderRadius: '999px' }}>
            Personal window active
          </span>
        </div>
      )}
      <nav className="nav" style={{ justifyContent: 'space-between', padding: '0 1.5rem', position: 'sticky', top: 0, zIndex: 100, background: 'white', borderBottom: '1px solid var(--border)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div className="badge badge-info" style={{ fontWeight: 700 }}>LIVE EXAM</div>
          <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>{exam?.title || "Examination"}</span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', textTransform: 'uppercase', fontWeight: 600 }}>Time Remaining</div>
            <div style={{ fontSize: '1.25rem', fontWeight: 700, color: timeLeft.startsWith('0m') ? 'var(--destructive)' : 'var(--foreground)' }}>
              {timeLeft || "-"}
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={handleSubmitClick} disabled={submitting} style={{ padding: '0.6rem 1.25rem', fontWeight: 700 }}>
            {submitting ? "Submitting..." : "Finish Exam"}
          </button>
        </div>
      </nav>

      <main className="main-content" style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: '1.5rem', padding: '1.5rem', maxWidth: '1400px', margin: '0 auto' }}>
        <div style={{ display: 'grid', gap: '1.5rem', alignContent: 'start' }}>
          
          {warningPopup && (
            <div style={{ position: 'fixed', top: '5rem', left: '50%', transform: 'translateX(-50%)', zIndex: 200, width: '100%', maxWidth: '500px', padding: '0 1rem' }}>
              <div className="card" style={{ background: '#fef3c7', border: '2px solid #f59e0b', color: '#92400e', padding: '1.5rem', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', animation: 'slideDown 0.3s ease' }}>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  <div style={{ flex: 1 }}>
                    <strong style={{ display: 'block', marginBottom: '0.5rem', fontSize: '1.1rem' }}>
                      {warningPopup.isSoft ? 'System Warning' : 'Security Violation'}
                    </strong>
                    <div style={{ fontSize: '0.95rem', lineHeight: 1.5 }}>{warningPopup.message}</div>
                    <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      {warningPopup.isSoft ? (
                        <span style={{ fontWeight: 600, color: '#b45309' }}>Please follow the rules</span>
                      ) : (
                        <span style={{ fontWeight: 700 }}>Remaining warnings: {warningPopup.remaining}</span>
                      )}
                      <button onClick={() => setWarningPopup(null)} className="btn btn-sm" style={{ background: '#92400e', color: 'white', border: 'none' }}>Acknowledge</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {(multipleFacesPopup || leftScreenPopup) && (
             <div style={{ position: 'fixed', top: '5rem', left: '50%', transform: 'translateX(-50%)', zIndex: 200, width: '100%', maxWidth: '500px', padding: '0 1rem' }}>
               <div className="card" style={{ background: '#fee2e2', border: '2px solid #ef4444', color: '#991b1b', padding: '1.5rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)', animation: 'slideDown 0.3s ease' }}>
                 <div style={{ display: 'flex', gap: '1rem' }}>
                    <div style={{ background: '#ef4444', color: 'white', width: '40px', height: '40px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    </div>
                    <div style={{ flex: 1 }}>
                      <strong style={{ display: 'block', marginBottom: '0.5rem', fontSize: '1.1rem' }}>{multipleFacesPopup ? "Multiple Faces Detected" : "Face Not Detected"}</strong>
                      <p style={{ margin: 0, fontSize: '0.95rem', lineHeight: 1.5, fontWeight: 500 }}>
                        {multipleFacesPopup 
                          ? "Please ensure you are alone. Multiple people in view is a critical violation of exam rules." 
                          : "Your face is not visible. Please adjust your position and ensure your face is clearly visible to the camera."}
                      </p>
                      <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
                        <button 
                          onClick={() => { setMultipleFacesPopup(false); setLeftScreenPopup(false); }} 
                          className="btn" 
                          style={{ background: '#991b1b', color: 'white', border: 'none', padding: '0.5rem 1.25rem', fontWeight: 700, borderRadius: '8px' }}
                        >
                          I Understand
                        </button>
                      </div>
                    </div>
                 </div>
               </div>
             </div>
          )}

          <div className="card" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em', marginBottom: '0.5rem' }}>
                    Question {currentQuestionIndex + 1} of {orderedQuestions.length}
                  </div>
                  <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 700, lineHeight: 1.4, color: 'var(--foreground)' }}>
                    {currentQuestion?.text || 'No question available.'}
                  </h2>
                </div>
                <div style={{ textAlign: 'right', minWidth: '100px' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 700 }}>MARKS</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--primary)' }}>{currentQuestion?.marks || 0}</div>
                </div>
              </div>

              {currentQuestion ? (
                <div style={{ display: 'grid', gap: '0.75rem', marginTop: '0.5rem' }}>
                  {currentQuestion.question_type === 'single_mcq' && currentQuestion.options?.map((option, idx) => (
                    <label 
                      key={option.id} 
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '1rem', 
                        padding: '1rem 1.25rem', 
                        border: '1px solid',
                        borderColor: currentAnswer.value_option_ids?.[0] === option.id ? 'var(--primary)' : 'var(--border)',
                        borderRadius: '12px', 
                        cursor: 'pointer',
                        background: currentAnswer.value_option_ids?.[0] === option.id ? 'rgba(37, 99, 235, 0.04)' : 'white',
                        transition: 'all 0.2s'
                      }}
                    >
                      <div style={{ 
                        width: '24px', 
                        height: '24px', 
                        borderRadius: '50%', 
                        border: '2px solid',
                        borderColor: currentAnswer.value_option_ids?.[0] === option.id ? 'var(--primary)' : 'var(--muted-foreground)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {currentAnswer.value_option_ids?.[0] === option.id && <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--primary)' }} />}
                      </div>
                      <input
                        type="radio"
                        name={`question-${currentQuestion.id}`}
                        checked={currentAnswer.value_option_ids?.[0] === option.id}
                        onChange={() => updateAnswer(currentQuestion.id, { value_option_ids: [option.id] })}
                        style={{ display: 'none' }}
                      />
                      <span style={{ fontSize: '1rem', fontWeight: 500 }}>{option.option_text}</span>
                    </label>
                  ))}

                  {currentQuestion.question_type === 'multiple_mcq' && currentQuestion.options?.map((option) => {
                    const selected = currentAnswer.value_option_ids?.includes(option.id) ?? false;
                    return (
                      <label 
                        key={option.id} 
                        style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '1rem', 
                          padding: '1rem 1.25rem', 
                          border: '1px solid',
                          borderColor: selected ? 'var(--primary)' : 'var(--border)',
                          borderRadius: '12px', 
                          cursor: 'pointer',
                          background: selected ? 'rgba(37, 99, 235, 0.04)' : 'white',
                          transition: 'all 0.2s'
                        }}
                      >
                        <div style={{ 
                          width: '24px', 
                          height: '24px', 
                          borderRadius: '6px', 
                          border: '2px solid',
                          borderColor: selected ? 'var(--primary)' : 'var(--muted-foreground)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: selected ? 'var(--primary)' : 'transparent'
                        }}>
                          {selected && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="4"><polyline points="20 6 9 17 4 12"/></svg>}
                        </div>
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => {
                            const next = new Set(currentAnswer.value_option_ids || []);
                            if (selected) { next.delete(option.id); } else { next.add(option.id); }
                            updateAnswer(currentQuestion.id, { value_option_ids: Array.from(next) });
                          }}
                          style={{ display: 'none' }}
                        />
                        <span style={{ fontSize: '1rem', fontWeight: 500 }}>{option.option_text}</span>
                      </label>
                    );
                  })}

                  {(currentQuestion.question_type === 'short_answer' || currentQuestion.question_type === 'essay') && (
                    <textarea
                      value={currentAnswer.value_text || ''}
                      onChange={(e) => updateAnswer(currentQuestion.id, { value_text: e.target.value })}
                      rows={currentQuestion.question_type === 'essay' ? 12 : 5}
                      style={{ width: '100%', padding: '1.25rem', borderRadius: '12px', border: '1px solid var(--border)', fontSize: '1.05rem', lineHeight: 1.6, background: 'var(--secondary)' }}
                      placeholder="Type your answer here..."
                    />
                  )}
                </div>
              ) : (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--muted-foreground)' }}>Loading questions...</div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginTop: '1.5rem', borderTop: '1px solid var(--border)', paddingTop: '1.5rem' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={currentQuestionIndex === 0}
                  onClick={handlePrev}
                  style={{ padding: '0.75rem 1.5rem', fontWeight: 600 }}
                >
                  Previous Question
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={currentQuestionIndex === orderedQuestions.length - 1}
                  onClick={handleNext}
                  style={{ padding: '0.75rem 1.5rem', fontWeight: 600 }}
                >
                  Next Question
                </button>
              </div>
            </div>
          </div>
        </div>

        <aside style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card" style={{ padding: '1rem' }}>
            <ExamMonitor
              isActive={!locked && !attempt?.submitted_at && !attempt?.is_locked}
              onEvent={(eventType, details, confidence) =>
                logMonitoringEvent(eventType, details, confidence)
              }
            />
          </div>

          <div className="card" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h3 style={{ margin: 0, fontSize: '0.9rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Navigator</h3>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>{Object.keys(answers).length}/{orderedQuestions.length} answered</div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.5rem' }}>
              {orderedQuestions.map((q, idx) => {
                const isAnswered = answers[q.id]?.value_text?.trim() || answers[q.id]?.value_option_ids?.length;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => jumpToQuestion(idx)}
                    style={{
                      aspectRatio: '1',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '8px',
                      border: '1px solid',
                      borderColor: currentQuestionIndex === idx ? 'var(--primary)' : 'var(--border)',
                      background: currentQuestionIndex === idx 
                        ? 'var(--primary)' 
                        : isAnswered ? 'rgba(16, 185, 129, 0.1)' : 'white',
                      color: currentQuestionIndex === idx ? 'white' : isAnswered ? 'var(--success)' : 'inherit',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      transition: 'all 0.1s'
                    }}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            
            <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'var(--secondary)', borderRadius: '10px' }}>
               <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted-foreground)', marginBottom: '0.5rem' }}>
                  <span>INTEGRITY STATUS</span>
                  <span>{warnings}/{threshold}</span>
               </div>
               <div style={{ height: '6px', width: '100%', background: 'var(--border)', borderRadius: '3px', overflow: 'hidden', marginBottom: '1.5rem' }}>
                  <div style={{ height: '100%', width: `${(warnings/threshold) * 100}%`, background: warnings >= threshold - 1 ? 'var(--destructive)' : 'var(--warning)', transition: 'width 0.3s' }} />
               </div>
               
               <ExamMonitor 
                 isActive={!attempt?.submitted_at && !attempt?.is_locked && !locked} 
                 onEvent={logMonitoringEvent} 
               />
            </div>
          </div>
        </aside>

        {showReviewModal && (
          <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', zIndex: 300, backdropFilter: 'blur(4px)' }}>
            <div className="card" style={{ width: '100%', maxWidth: '480px', padding: '2rem', textAlign: 'center' }}>
              <div style={{ width: '56px', height: '56px', borderRadius: '50%', background: '#fff7ed', color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
              </div>
              <h3 style={{ marginTop: 0, fontSize: '1.25rem' }}>Unfinished Questions</h3>
              <p style={{ color: 'var(--muted-foreground)', lineHeight: 1.6 }}>
                You have not answered all questions. Are you sure you want to submit your examination now?
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '2rem' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setShowReviewModal(false); setPendingSubmit(false); }} style={{ padding: '0.8rem' }}>
                  Go Back
                </button>
                <button type="button" className="btn btn-primary" onClick={() => { setShowReviewModal(false); setPendingSubmit(false); actualSubmit(); }} style={{ padding: '0.8rem' }}>
                  Submit Anyway
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      <style jsx>{`
        @keyframes slideDown {
          from { transform: translate(-50%, -100%); opacity: 0; }
          to { transform: translate(-50%, 0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

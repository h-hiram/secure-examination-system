"use client";

/**
 * Frontend/components/ExamMonitor.tsx
 *
 * Self-contained exam proctoring component.
 * Manages: webcam stream, ML model loading, detection loop, cooldowns, event firing.
 * Renders: webcam preview tile + status indicators.
 *
 * Replaces all inline webcam/face-detection useEffect hooks from take/page.tsx.
 */

import React, {
  useEffect,
  useRef,
  useCallback,
  useState,
} from "react";
import { detectionEngine } from "@/lib/monitoring/detection";

/* ─── Constants ─────────────────────────────────────────────────── */

const DETECTION_INTERVAL_MS = 2000;

/** Per-event cooldowns (ms). Prevents flooding the server on rapid re-triggers. */
const EVENT_COOLDOWNS: Record<string, number> = {
  no_face_detected: 8_000,
  multiple_faces_detected: 10_000,
  background_person_detected: 20_000,
  away_from_camera: 8_000,
  camera_access_failed: 60_000,
  mic_access_failed: 60_000,
  face_detection_unsupported: 300_000,
};

/* ─── Props ─────────────────────────────────────────────────────── */

export interface ExamMonitorProps {
  /** Pause all monitoring when false (exam submitted or locked). */
  isActive: boolean;
  /** Parent handles the actual API call to log the event. */
  onEvent: (
    eventType: string,
    details?: string,
    confidence?: number
  ) => void;
}

/* ─── Component ─────────────────────────────────────────────────── */

export const ExamMonitor: React.FC<ExamMonitorProps> = ({
  isActive,
  onEvent,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [webcamStatus, setWebcamStatus] = useState<
    "idle" | "requesting" | "active" | "denied"
  >("idle");
  const [modelReady, setModelReady] = useState(false);
  const [cocoReady, setCocoReady] = useState(false);
  const [cocoFailed, setCocoFailed] = useState(false); // show notice when COCO-SSD unavailable

  const lastEventTime = useRef<Map<string, number>>(new Map());
  const loopActive = useRef(false);
  const loopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ── Cooldown gate ─────────────────────────────────────────── */
  const canFire = useCallback((type: string): boolean => {
    const now = Date.now();
    const last = lastEventTime.current.get(type) ?? 0;
    return now - last >= (EVENT_COOLDOWNS[type] ?? 5_000);
  }, []);

  const fire = useCallback(
    (type: string, details?: string, confidence?: number) => {
      if (!canFire(type)) return;
      lastEventTime.current.set(type, Date.now());
      onEvent(type, details, confidence);
    },
    [canFire, onEvent]
  );

  /* ── Webcam setup ──────────────────────────────────────────── */
  useEffect(() => {
    if (!isActive || webcamStatus !== "idle") return;

    let cancelled = false;
    setWebcamStatus("requesting");

    (async () => {
      if (
        typeof window !== "undefined" &&
        !window.isSecureContext &&
        window.location.hostname !== "localhost"
      ) {
        setWebcamStatus("denied");
        fire("camera_access_failed", "Requires a secure (HTTPS) connection.", 1);
        return;
      }

      let videoStream: MediaStream | null = null;
      try {
        videoStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: 320, height: 240 },
        });
      } catch (err) {
        if (!cancelled) {
          setWebcamStatus("denied");
          fire(
            "camera_access_failed",
            err instanceof Error ? err.message : "Webcam access denied.",
            1
          );
        }
        return;
      }

      // Microphone (non-fatal)
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        audioStream.getTracks().forEach((t) => videoStream!.addTrack(t));
      } catch {
        fire("mic_access_failed", "Microphone access denied or unavailable.", 1);
      }

      if (cancelled) {
        videoStream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = videoStream;
      if (videoRef.current) {
        videoRef.current.srcObject = videoStream;
        videoRef.current.play().catch(() => {});
      }
      setWebcamStatus("active");
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  /* ── Cleanup stream on unmount ─────────────────────────────── */
  useEffect(() => {
    return () => {
      loopActive.current = false;
      if (loopTimer.current) clearTimeout(loopTimer.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  /* ── Model loading ─────────────────────────────────────────── */
  useEffect(() => {
    if (!isActive) return;
    let cancelled = false;

    detectionEngine.init().then(() => {
      if (cancelled) return;
      const ready = detectionEngine.isReady;
      const hasPerson = detectionEngine.hasPersonDetection;

      setModelReady(ready);
      setCocoReady(hasPerson);
      setCocoFailed(!hasPerson); // show notice if COCO-SSD failed

      if (!ready) {
        fire(
          "face_detection_unsupported",
          "ML detection models failed to load. Basic browser monitoring continues.",
          0
        );
      }
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  /* ── Detection loop ────────────────────────────────────────── */
  useEffect(() => {
    if (!isActive || !modelReady || webcamStatus !== "active") return;

    loopActive.current = true;

    const runDetection = async () => {
      if (!loopActive.current) return;

      const video = videoRef.current;
      if (!video || !video.srcObject) {
        // Re-attach stream if video lost its srcObject
        if (streamRef.current && video) {
          video.srcObject = streamRef.current;
          video.play().catch(() => {});
        }
        if (loopActive.current)
          loopTimer.current = setTimeout(runDetection, DETECTION_INTERVAL_MS);
        return;
      }

      const result = await detectionEngine.detect(video);

      if (!loopActive.current) return; // component unmounted mid-detection

      if (result) {
        const { faceCount, personCount, multipleFaces, backgroundPersonDetected,
                awayFromCamera, nobodyDetected, confidence } = result;

        // ── Event decisions ────────────────────────────────────
        if (nobodyDetected) {
          // Highest priority: nobody in frame at all
          fire(
            "no_face_detected",
            "Candidate's face and body are not visible in the webcam view.",
            confidence.faces
          );
        } else if (multipleFaces) {
          fire(
            "multiple_faces_detected",
            `${faceCount} faces detected simultaneously in webcam view.`,
            confidence.faces
          );
        } else if (awayFromCamera) {
          // Body visible but no face → student turned away
          const headTurnNote =
            confidence.headTurn > 0.35 ? " Head appears significantly turned." : "";
          fire(
            "away_from_camera",
            `Candidate's face not detected but body is visible.${headTurnNote}`,
            Math.round(confidence.persons * 100) / 100
          );
        } else if (backgroundPersonDetected && cocoReady) {
          // SOFT WARNING: persons > faces, someone behind the student
          fire(
            "background_person_detected",
            `${personCount} person(s) detected but only ${faceCount} face(s) visible. Possible additional person in background.`,
            Math.round(confidence.persons * 100) / 100
          );
        }
      }

      if (loopActive.current)
        loopTimer.current = setTimeout(runDetection, DETECTION_INTERVAL_MS);
    };

    runDetection();

    return () => {
      loopActive.current = false;
      if (loopTimer.current) clearTimeout(loopTimer.current);
    };
  }, [isActive, modelReady, webcamStatus, cocoReady, fire]);

  /* ── Render ────────────────────────────────────────────────── */
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      {/* Webcam preview */}
      <div
        style={{
          position: "relative",
          borderRadius: "10px",
          overflow: "hidden",
          background: "#000",
          aspectRatio: "4/3",
        }}
      >
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: "scaleX(-1)",
            display: "block",
          }}
        />
        {/* Status badge overlay */}
        <div
          style={{
            position: "absolute",
            bottom: "6px",
            left: "6px",
            display: "flex",
            alignItems: "center",
            gap: "5px",
            background: "rgba(0,0,0,0.55)",
            borderRadius: "6px",
            padding: "3px 8px",
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background:
                webcamStatus === "active" ? "#22c55e" : "#ef4444",
              display: "inline-block",
              flexShrink: 0,
            }}
          />
          <span
            style={{ fontSize: "0.65rem", fontWeight: 700, color: "#fff", letterSpacing: "0.04em" }}
          >
            {webcamStatus === "active" ? "LIVE" : webcamStatus.toUpperCase()}
          </span>
        </div>

        {/* Model loading overlay */}
        {webcamStatus === "active" && !modelReady && (
          <div
            style={{
              position: "absolute",
              top: "6px",
              right: "6px",
              background: "rgba(245,158,11,0.85)",
              borderRadius: "6px",
              padding: "3px 7px",
              fontSize: "0.62rem",
              fontWeight: 700,
              color: "#fff",
              letterSpacing: "0.03em",
            }}
          >
            LOADING AI…
          </div>
        )}
      </div>

      {/* Status row */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "0 2px",
        }}
      >
        <span
          style={{
            fontSize: "0.7rem",
            fontWeight: 700,
            textTransform: "uppercase",
            color: "var(--muted-foreground)",
            letterSpacing: "0.04em",
          }}
        >
          Proctoring Feed
        </span>
        <span
          style={{
            fontSize: "0.68rem",
            fontWeight: 600,
            color: modelReady ? "var(--success)" : "var(--warning)",
          }}
        >
          {modelReady ? (cocoReady ? "AI Full" : "AI Faces") : "AI Init…"}
        </span>
      </div>

      {/* COCO-SSD unavailable notice */}
      {cocoFailed && modelReady && (
        <div
          style={{
            background: "rgba(245,158,11,0.08)",
            border: "1px solid rgba(245,158,11,0.3)",
            borderRadius: "8px",
            padding: "0.5rem 0.75rem",
            fontSize: "0.72rem",
            color: "var(--warning)",
            fontWeight: 600,
            lineHeight: 1.4,
          }}
        >
          ⚠ Background detection unavailable on this device. Face monitoring is
          active.
        </div>
      )}

      {/* Webcam denied notice */}
      {webcamStatus === "denied" && (
        <div
          style={{
            background: "rgba(239,68,68,0.08)",
            border: "1px solid rgba(239,68,68,0.25)",
            borderRadius: "8px",
            padding: "0.5rem 0.75rem",
            fontSize: "0.72rem",
            color: "var(--destructive)",
            fontWeight: 600,
            lineHeight: 1.4,
          }}
        >
          Camera access denied. Please allow camera access and refresh.
        </div>
      )}
    </div>
  );
};

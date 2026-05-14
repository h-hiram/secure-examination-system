/**
 * resumeService.ts
 *
 * Centralised logic for detecting whether the current student has an
 * unlocked / resumable attempt that needs special handling.
 *
 * An attempt is "personally unlocked" when:
 *   - is_locked === false
 *   - submitted_at === null
 *   - personal_deadline is set AND is in the future
 *
 * This situation arises when a lecturer uses the "Unlock Student" feature
 * after the exam window has already ended.  Only the unlocked student may
 * continue; the exam is NOT re-opened for everyone else.
 */

import { parseUTC } from "@/lib/dateUtils";

export interface ResumableAttempt {
  attempt_id: number;
  exam_id: number;
  exam_title: string;
  exam_unit: string;
  personal_deadline: string; // ISO string
  /** Minutes remaining in the personal window */
  minutes_remaining: number;
  warning_count: number;
}

/**
 * Given the raw attempt object from the API, return a ResumableAttempt
 * descriptor if the student should be shown a "Resume" prompt, or null.
 */
export function getResumableAttempt(
  attempt: Record<string, any>,
  examTitle: string,
  examUnit: string,
): ResumableAttempt | null {
  if (!attempt) return null;
  if (attempt.is_locked) return null;
  if (attempt.submitted_at) return null;
  if (!attempt.personal_deadline) return null;

  const deadline = parseUTC(attempt.personal_deadline);
  if (!deadline) return null;

  const msLeft = deadline.getTime() - Date.now();
  if (msLeft <= 0) return null; // window already expired

  return {
    attempt_id: attempt.id,
    exam_id: attempt.exam_id,
    exam_title: examTitle,
    exam_unit: examUnit,
    personal_deadline: attempt.personal_deadline,
    minutes_remaining: Math.ceil(msLeft / 60000),
    warning_count: attempt.warning_count ?? 0,
  };
}

/**
 * Format a countdown string from an ISO deadline string.
 * Returns e.g. "42m 07s" or "0m 00s".
 */
export function formatDeadlineCountdown(isoDeadline: string): string {
  const deadline = parseUTC(isoDeadline);
  if (!deadline) return "0m 00s";
  const ms = Math.max(0, deadline.getTime() - Date.now());
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}m ${String(sec).padStart(2, "0")}s`;
}

/**
 * Returns true if the attempt has a personal_deadline that has already passed,
 * meaning the student's grace window is over.
 */
export function isPersonalWindowExpired(attempt: Record<string, any>): boolean {
  if (!attempt?.personal_deadline) return false;
  const deadline = parseUTC(attempt.personal_deadline);
  if (!deadline) return false;
  return Date.now() > deadline.getTime();
}

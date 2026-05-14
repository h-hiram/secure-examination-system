const BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");
const API_URL = BASE_URL + (BASE_URL.endsWith("/api") ? "" : "/api");

type ApiOptions = Omit<RequestInit, "body"> & { body?: any };

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

export async function api<T>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const { body, ...rest } = options;
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...((rest.headers as Record<string, string>) || {}),
  };
  const token = getToken();
  if (token) (headers as Record<string, string>)["Authorization"] = `Bearer ${token}`;
  const url = path.startsWith("http") ? path : `${API_URL}${path.startsWith("/") ? path : "/" + path}`;
  const res = await fetch(url, {
    ...rest,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = data as { error?: string; msg?: string };
    const message = err.error || err.msg || res.statusText;
    throw new Error(message);
  }
  return data as T;
}

export type User = {
  id: number;
  email: string;
  full_name: string;
  role: string;
  registration_number?: string;
  is_active?: boolean;
};

export type Exam = {
  id: number;
  exam_code: string;
  title: string;
  unit_code: string;
  created_by_name?: string;
  start_at: string;
  duration_minutes: number;
  end_at?: string;
  effective_end_at: string;
  results_published: boolean;
  status: string;
  questions?: Question[];
  // Stats fields (present when include_stats=true)
  pending_grading_count?: number;
  total_attempts_count?: number;
};

export type Question = {
  id: number;
  exam_id: number;
  question_type: string;
  text: string;
  marks: number;
  sort_order: number;
  options?: { id: number; option_text: string; is_correct: boolean }[];
};

export type ExamAttempt = {
  id: number;
  exam_id: number;
  user_id: number;
  user_full_name?: string;
  user_registration_number?: string;
  started_at: string;
  submitted_at?: string;
  is_locked: boolean;
  lock_reason?: string;
  warning_count: number;
  total_marks_auto?: number;
  total_marks_manual?: number;
  max_marks?: number;
  results_visible?: boolean;
  results_visible_at?: string;
  questions_order?: number[];
  warning_threshold?: number;
  answers?: Answer[];
  /** Set when a lecturer unlocks the attempt (ISO datetime) */
  unlocked_at?: string;
  /** Personal grace window deadline for this student only (ISO datetime) */
  personal_deadline?: string;
};

export type Answer = {
  id?: number;
  question_id: number;
  value_text?: string;
  value_option_ids?: string;
  marks_awarded?: number;
  is_correct?: boolean;
  feedback?: string;
};

export type MonitoringEvent = {
  id: number;
  event_type: string;
  details?: string;
  confidence?: number;
  server_timestamp?: string;
  client_timestamp?: string;
};

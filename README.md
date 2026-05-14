# Secure Online Examination System with Rule-Based Integrity Monitoring

Full-stack application: **Next.js** frontend and **Flask** backend. Supports System Administrator, Examination Administrator, and Student roles with exam creation, taking exams, integrity monitoring (tab switch, copy/paste, context menu, visibility, optional webcam/VM detection), offline-first answer sync, and result release rules.

---

## Prerequisites

- **Node.js** 18+ and **npm**
- **Python** 3.10+
- **pip** and **venv** (recommended)
- **MySQL** 8.0+ (or 5.7+) installed and running

---

## Backend (Flask API)

### 0. Database setup (you do **not** create the schema)

The app **creates all tables automatically** when it starts. You only create the **empty MySQL database** (one step below). No need to run any `.sql` schema file.

#### Using XAMPP (MySQL)

1. **Start MySQL in XAMPP**
   - Open **XAMPP Control Panel**.
   - Click **Start** next to **MySQL**. Wait until it shows “Running” (port 3306).

2. **Open phpMyAdmin or MySQL command line**
   - **Option A – phpMyAdmin (easiest)**  
     - In XAMPP, click **Admin** next to MySQL (or open `http://localhost/phpmyadmin`).
     - Click **Databases**.
     - Under “Create database”:
       - **Database name:** `exam_system`
       - **Collation:** `utf8mb4_unicode_ci`
       - Click **Create**.
   - **Option B – Command line**  
     - Open **Command Prompt** or **PowerShell**.
     - Go to the XAMPP MySQL folder (e.g. `C:\xampp\mysql\bin`).
     - Run:
       ```bash
       mysql -u root -p
       ```
     - (If you never set a password for `root`, press **Enter** when it asks for password.)
     - Then run:
       ```sql
       CREATE DATABASE exam_system CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
       EXIT;
       ```

3. **Set `DATABASE_URL` in the backend**
   - In the project folder, open or create `backend\.env`.
   - Set the MySQL URL. XAMPP’s default user is `root`; often there is **no password**:
     ```env
     DATABASE_URL=mysql+pymysql://root:@localhost:3306/exam_system
     ```
     (Nothing after `root:` = no password.)
   - If you **did** set a password for `root` (e.g. `mypass`):
     ```env
     DATABASE_URL=mysql+pymysql://root:mypass@localhost:3306/exam_system
     ```

4. **Run the backend**
   - From the project folder:
     ```bash
     cd backend
     venv\Scripts\activate
     python app.py
     ```
   - On first run, the app will **create all tables** in `exam_system`. No schema file to run.
   - Then run the seed (in another terminal):
     ```bash
     cd backend
     venv\Scripts\activate
     python seed.py
     ```

### 1. Create virtual environment and install dependencies

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r requirements.txt
```

### 2. Configure environment

Copy the example env and set your MySQL URL and secrets:

```bash
copy .env.example .env
# Edit .env: set DATABASE_URL (MySQL), SECRET_KEY, JWT_SECRET_KEY. Optional: WARNING_THRESHOLD (default 5), RESULTS_RELEASE_DELAY_MINUTES (default 10).
```

### 3. Run the backend

```bash
# From backend directory with venv activated
python app.py
```

API runs at **http://localhost:5000**. CORS is set for `http://localhost:3000` by default.

### 4. Seed data (required for first run)

In a **second terminal**, from project root:

```bash
cd backend
venv\Scripts\activate   # or source venv/bin/activate
python seed.py
```

This creates:

| Role   | Email               | Password     | Notes                    |
|--------|---------------------|--------------|---------------------------|
| System Admin | admin@exam.local    | Admin@123    | **Only** via seed; not on signup |
| Exam Admin   | lecturer@exam.local | Lecturer@123 | Can create exams          |
| Student      | student@exam.local  | Student@123  | Reg. no: REG/2024/001     |

Plus one **sample exam** (mixed question types). The script prints the **exam code** (e.g. `EXAM-XXXXXX`); use it to join as a student.

---

## Frontend (Next.js)

### 1. Install dependencies

```bash
cd frontend
npm install
```

### 2. Configure API URL

Create `frontend/.env.local`:

```
NEXT_PUBLIC_API_URL=http://localhost:5000
```

(Or copy from `.env.local.example`.)

### 3. Run the frontend

```bash
npm run dev
```

App runs at **http://localhost:3000**.

---

## How to run and connect

1. **Start backend**: `cd backend && venv\Scripts\activate && python app.py`
2. **Seed once**: `cd backend && python seed.py` (note the exam code)
3. **Start frontend**: `cd frontend && npm run dev`
4. Open **http://localhost:3000**. Backend must be at **http://localhost:5000** (or set `NEXT_PUBLIC_API_URL` accordingly).

---

## Demo walkthrough

### System Administrator

- **Login**: admin@exam.local / Admin@123  
- **User management**: View users, disable/enable (no exam creation).  
- System Admin is **not** available on the signup page.

### Examination Administrator

- **Login**: lecturer@exam.local / Lecturer@123  
- **Create exam**: Exam Admin → Create exam → set title, unit code, start time, duration.  
- **Exam code**: Shown after creation (e.g. `EXAM-A1B2C3`). Share with students.  
- **Questions**: Manage exam → Add questions → Single/Multiple MCQ, Short answer, Essay. For MCQs set options and correct answer(s). Multiple MCQ is all-or-nothing.  
- **Attempts**: View attempts & results → see list (Name + Reg. No, submission time, score, warnings).  
- **Violation log**: Per attempt, “View / Mark” → violation log.  
- **Subjective marking**: In the same panel, set marks/feedback per question and “Save marking”.  
- **Publish results**: Exam management → “Publish results”.  
- **Export**: “Export Excel” / “Export PDF” (Name, Reg. No, score %, submission time, status, warnings).

### Student

- **Login**: student@exam.local / Student@123  
- **Join by code**: Enter exam code (e.g. from seed) → Continue.  
- **Preview**: See exam title, unit, admin, start, duration, status, standard instructions and consent. Accept and click “Start exam” when status is **Active**.  
- **Taking exam**: Countdown timer, questions in random order, autosave, “Warnings used: X of Y”, offline banner if disconnected.  
- **Submit**: MCQs auto-graded; subjective “Pending marking”.  
- **Results**: “My results” — visible after ~10 minutes or when Exam Admin publishes. Shown as Name + Reg. No in admin exports.

---

## Simulating offline mode

1. Start an exam as a student.  
2. Open DevTools → **Network** tab → set throttling to **Offline** (or disconnect Wi‑Fi).  
3. **Offline banner** appears; continue answering. Answers are queued locally.  
4. Restore connection (or set Network back to Online).  
5. Queued answers and violations sync when back online. If sync pushes warnings to the threshold, lockout still applies.

---

## Browser restrictions and violations

- **Copy and paste are restricted** during the exam: any copy or paste attempt is blocked and counts as **one violation**.
- **Tab change** (switching tabs or minimizing the window) is **one violation** per occurrence.
- **Right-click** is disabled and counts as one violation.
- **Webcam — one student only:**
  - **Exactly one face** in view: allowed.
  - **More than one person** in view: strong warning (*"Only one student may be in view. You will be locked out if this violation is made again."*), logged as `multiple_faces_detected`, one violation.
  - **No face / student left the screen**: strong warning (*"You have left the camera view. Return to view immediately..."*), logged as `no_face_detected`, one violation.
  - Webcam uses the browser’s Face Detector API (e.g. Chrome); if unavailable, that check is skipped.
- **Nearby devices**: Bluetooth LE scan runs periodically. If devices (e.g. phone, laptop) are detected within range, it is logged as `nearby_devices_detected` and counts as one violation. If Bluetooth is unavailable or denied, `device_scan_unavailable` is logged once (no violation).
- **Threshold**: After **WARNING_THRESHOLD** (default 5) violations, the session **locks**, current state is auto‑submitted, and all events remain in the **exam log** for admin review.

## Exam admin: viewing a student’s exam log

- Open the exam → **View attempts and results** → for a student click **View exam log**.
- The log shows **that student’s violations for that exam only** (e.g. switched tabs, multiple individuals, copy/paste attempts) with timestamp and human‑readable labels.

## How to trigger violations (for testing)

- **Tab switch**: Switch to another tab or minimize window → one violation.
- **Window blur**: Click outside the browser window → one violation.
- **Copy**: Select text and Ctrl+C → blocked, one violation.
- **Paste**: Ctrl+V → blocked, one violation.
- **Right‑click**: Right‑click on the page → one violation.
- **Multiple people**: Use a browser that supports the Face Detector API (e.g. Chrome) and have a second person in view of the webcam → warning and one violation.
- **DevTools**: Opening DevTools may log “devtools_suspected” (best-effort).
- **Threshold**: After **WARNING_THRESHOLD** (default 5) violations, the session **locks**.

---

## Schema overview (backend)

The database is **MySQL**. You only create the empty database; the app creates all tables on first run. For full details (constraints, indexes, relationships, event types), see **backend/DATABASE_SCHEMA.md**.

- **users**: id, email, password_hash, full_name, role (system_admin | exam_admin | student), registration_number, is_active  
- **exams**: id, exam_code, title, unit_code, created_by_id, start_at, duration_minutes, end_at, results_published  
- **questions**: id, exam_id, question_type, text, marks, sort_order (FK to exams, CASCADE delete)  
- **question_options**: id, question_id, option_text, is_correct, sort_order (FK to questions, CASCADE delete)  
- **exam_attempts**: id, exam_id, user_id, started_at, submitted_at, is_locked, lock_reason, warning_count, total_marks_auto/manual, max_marks — **UNIQUE(exam_id, user_id)**, indexes on exam_id, user_id, started_at  
- **answers**: id, attempt_id, question_id, value_text, value_option_ids, marks_awarded, feedback — **UNIQUE(attempt_id, question_id)**  
- **monitoring_events**: id, attempt_id, event_type, details, confidence, server_timestamp, client_timestamp — index (attempt_id, created_at) for admin log review  

Database: **MySQL**. Create the `exam_system` database (see MySQL setup above). Set `DATABASE_URL` in `.env`.

---

## File structure

```
Secure examination System/
├── backend/
│   ├── app.py              # Flask app, CORS, blueprints
│   ├── config.py           # Config from env
│   ├── extensions.py       # db, jwt
│   ├── utils.py            # generate_exam_code
│   ├── seed.py             # Seed system admin, exam admin, student, sample exam
│   ├── requirements.txt
│   ├── .env.example
│   ├── models/
│   │   ├── user.py, exam.py, attempt.py
│   └── routes/
│       ├── auth.py, users.py, exams.py, attempts.py, monitoring.py, export.py, system.py
├── frontend/
│   ├── app/                # Next.js App Router
│   │   ├── layout.tsx, page.tsx, globals.css
│   │   ├── login/, signup/, profile/
│   │   ├── admin/users/
│   │   ├── exam-admin/, exam-admin/create/, exam-admin/[id]/, exam-admin/[id]/attempts/, exam-admin/[id]/questions/
│   │   └── student/, student/results/, student/exam/[id]/preview/, student/exam/[id]/take/
│   ├── context/AuthContext.tsx
│   ├── lib/api.ts
│   ├── package.json, next.config.js, tsconfig.json
│   └── .env.local.example
└── README.md
```

---

## Optional: Webcam and environment checks

The backend accepts monitoring events for “multiple faces”, “device scan unavailable”, and “VM suspected”. The frontend can be extended to:

- Use the **Webcam API** and a simple face-count (e.g. via a library or external service) and send `event_type: "multiple_faces"` or `suspicious_presence` with optional `confidence`.
- Use **Bluetooth** or similar (best-effort) and send `event_type: "nearby_devices"` or `device_scan_unavailable`.
- Use heuristics (e.g. screen size, WebGL renderer) and send `event_type: "vm_suspected"`.

These are best-effort and can be added in the same way as existing violations (log to `/api/monitoring/log` with `attempt_id`, `event_type`, optional `details` and `confidence`).

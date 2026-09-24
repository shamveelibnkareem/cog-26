# Cognizium '26 — Platform Attractions & Feature Showcase

Welcome to the official feature documentation for **Cognizium '26**, the digital festival management ecosystem designed for inter-campus competitions, live scoring, real-time leaderboard tracking, and stage ceremonies.

---

## 🌟 Key Attractions & Public Features

### 1. 🌌 Interactive Particle Galaxy Hero & Dynamic Visuals
* **Generative Canvas Graphics**: Immersive, high-performance particle canvas header on the landing page representing festival energy and interconnected campuses.
* **Live Championship Ticker**: Floating stats displaying real-time total events, active participants, completed scorecards, and live team standings.
* **Glassmorphism UI Design**: Sleek dark-mode theme built with high-contrast typography, neon accents, and responsive layout scaling across all devices.

---

### 2. 🏆 Live Championship Leaderboards (`/standings`)
* **Multi-Zone Standings Breakdown**:
  * **Overall Championship Leaderboard**: Combined team scores across all categories.
  * **Hi Zone Campus Leaderboard**: On-campus category competition tracking.
  * **Hi Zone Inter-Campus Leaderboard**: Cross-campus competition standings.
  * **D Zone & P Zone Leaderboards**: Dedicated zone-wise ranking tables.
* **Dense Rank Calculations**: Automated tie-breaking logic ensuring precise placement rankings (`1st Place`, `2nd Place`, `3rd Place`).
* **Dynamic Team Badges & Colors**: Color-coded visual badges and score indicators for participating teams (e.g., Matrix, ScalarX, NablaX).

---

### 3. 🎫 Student Portal & Digital QR Pass (`/student` & `/student/p/[id]`)
* **Digital Candidate ID Card**: Personalized mobile digital pass featuring student profile details, registered events, chest number, and unique QR code.
* **Instant QR Scanning & Check-in**: Students can display their QR pass at event venues for immediate check-in.
* **Personalized Results & Achievements**: Candidates view their individual event awards, grades (A, B, C), points earned, and overall fest statistics.
* **Public Profile Page**: Shareable candidate profile URL showcasing verified achievements and event participation history.

---

### 4. 📊 Public Competition Results & Scorecards (`/results`)
* **Event-Wise Result Breakdown**: Full transparency into official competition outcomes for both individual and group categories.
* **Group Composite View**: Group events (e.g., Quiz, Moulid Vista) render sub-teams clearly grouped by team name and secret code (e.g., `MATRIX (Code C)`).
* **Grade & Placement Tags**: Instant visual tags for placements (`1st Place`, `2nd Place`, `3rd Place`) and letter grades (`Grade A`, `Grade B`, `Grade C`).
* **Check Results Modal**: Quick pop-up modal to search and view complete scorecards without navigating away from the home screen.

---

### 5. 📅 Interactive Event Schedule (`/schedule`)
* **Filterable Timetable**: Search and filter events by category (Stage, Off-Stage, Fine Arts), zone, venue, and time slot.
* **Live Event Status Indicators**: Real-time badges displaying whether an event is *Scheduled*, *Live / In Progress*, *Under Evaluation*, or *Completed*.

---

### 6. 📸 Media Gallery & Photo Showcase (`/gallery`)
* **Festival Photo Stream**: Live updating photo wall capturing stage performances, award handovers, and campus highlights.
* **Category Filters**: Browse photos filtered by event category, team, or festival day.

---

### 7. 📖 Digital Rulebook & Festival Brochure (`/brochure` & `/concept`)
* **Official Contest Guidelines**: Digital access to competition rules, scoring criteria, time limits, and eligibility criteria.
* **Festival Concept & Vision**: Storytelling page detailing the philosophy, theme, and organizational vision behind Cognizium '26.

---

## 🔐 Role-Based Specialized Desks & Portals

### 🛠️ 1. Admin Command Center (`/admin`)
* **Event Lifecycle Management**: Control event status across all 6 stages of competition (Pending → Live Judging → Evaluated → Staged → Published).
* **Score Staging & Basket System**: Admins review and stage approved judge scores into a preview "basket" before releasing them to the public leaderboard.
* **One-Click Batch Publishing**: Publish staged results globally to update live team points instantly.
* **Excel & PDF Exports**: Download official result sheets, candidate rosters, and championship tally reports.
* **System Audit & Activity Logs**: Track every administrative action, score approval, and status change with full timestamps.

---

### 📋 2. Invigilator Check-in Desk (`/invigilator`)
* **Instant QR Code Scanner**: Built-in camera scanner with race-condition protection (auto-pause upon detection to eliminate duplicate scans).
* **Manual Chest Number Entry**: Fast manual search input for instant candidate verification (`e.g. COG4011`).
* **Competitor Code Draw Modal**: Interactive modal opening upon candidate identification to draw or select secret code letters (`Code A`, `Code B`, etc.).
* **Check-In Status Sync**: Real-time database status updates marking candidates as `checked_in`.

---

### ⚖️ 3. Judge Scoring Portal (`/judge`)
* **PIN-Protected Access**: Secure passcode login for assigned event judges.
* **Criteria-Based Score Entry**: Intuitive scoring interface allowing judges to input marks for individual criteria (e.g., Presentation, Content, Originality).
* **Automatic Grade & Point Calculation**: Real-time conversion of total scores into corresponding grades (Grade A / B / C) and rank placements.
* **Final Submission Lock**: Scorecards are sealed upon final submission to prevent unauthorized modification.

---

### 🎙️ 4. Stage Announcer Console (`/announce`)
* **Live Readout Queue**: Real-time stage queue displaying recently finalized and published results ready for stage announcement.
* **Stage Suspense Mode**: Toggle announcement order between *Standard* (`1st → 2nd → 3rd`) and *Stage Suspense* (`3rd → 2nd → 1st`) for maximum audience engagement.
* **Audio Cues & Visual Readout Cards**: Monospaced, high-contrast readout cards optimized for stage teleprompters and microphone announcers.

---

### 🎁 5. Prize & Ceremonies Desk (`/prize-team`)
* **Automated Prize Claim Generation**: Physical award records and cash prize claims auto-generated upon score publishing.
* **Placement Award Tracking**: Itemized candidate awards for 1st Place, 2nd Place, and 3rd Place achievers.
* **Special Award Calculation**:
  * **Pen of the Fest**: Highest total points in stage/literary categories.
  * **Off-Stage Champion**: Top points candidate in off-stage events.
* **Claim Verification Status**: Track prize claim handovers (`Pending` → `Achieved` → `Claimed`).

---

### 📷 6. Media Crew Console (`/media-console`)
* **Cloud Photo Uploads**: Fast image upload pipeline for festival photographers.
* **Asset Tagging & Captioning**: Tag uploads with specific event IDs, candidate names, or team categories.

---

### 👥 7. Team Leader Portal (`/login/team-leader`)
* **Team Registration Overview**: Summary view for campus team leaders to track member registrations, schedules, and check-in statuses.

---

## ⚡ Technical Architecture Highlights

| Feature | Technology / Implementation |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router, Server Actions, Client Components) |
| **Language** | TypeScript (Strict type-checking) |
| **Styling** | Tailwind CSS, Lucide React Icons, Custom Animations |
| **Database & Realtime** | Supabase (PostgreSQL, Realtime Subscriptions, Row Level Security) |
| **QR Engine** | HTML5 QR Code API, SVG QR Generation |
| **State Machine** | Strict 6-Stage Competition Routemap (`Pending` → `Live` → `Evaluated` → `Approved` → `Staged` → `Published`) |
| **Rank Logic** | Placement Terminology (`1st Place`, `2nd Place`, `3rd Place`) with Dense Ranking algorithm |

---

*Cognizium '26 Ecosystem — Powering Next-Generation Inter-Campus Competitions.*

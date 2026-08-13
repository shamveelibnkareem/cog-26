# Product Requirements Document (PRD): Art Festival Platform

## 1. Project Overview
A comprehensive, responsive web platform for managing and conducting an Art Festival. The system will handle student registrations, digital judging, live score tracking, and automated certificate generation.

## 2. Technology Stack Constraints
*   **Frontend Framework:** Next.js (App Router preferred).
*   **UI Library:** React.
*   **Styling:** Tailwind CSS (Optimized for Mobile, Tablet & Computer).
*   **Icons:** Lucide React.
*   **Database & Authentication:** Supabase.
*   **Local Environment:** Node.js (Localhost).
*   **Hosting & Deployment:** Vercel.
*   **Cache Control / CDN:** Cloudflare.

## 3. Core Features & Functional Requirements
*   **Responsive UI:** Seamless experience across Mobile, Tablet, and Desktop.
*   **Dedicated Student Portal:** Secure login for candidates to view schedules, events, and results.
*   **QR Code Check-in:** Camera integration for scanning participant QR codes at venues.
*   **Fast & Secure Digital Judging:** Portal for judges to input scores directly via tablets/phones securely.
*   **Automatic Score & Rank Generation:** System automatically calculates 1st, 2nd, and 3rd places based on judge inputs and assigns points.
*   **Live Team Points & Championship Standings:** Real-time dashboard showing points for each team/house.
*   **Public Result Pages:** Publicly accessible links to view live results.
*   **Auto Certificates & Result Posters:** Automated generation of downloadable PDF certificates and result posters with dynamic names and positions.
*   **Custom Branding:** Platform must support dynamic injection of custom Logos and Brand Colors.

## 4. API & Integration Requirements
*   Supabase Client setup for real-time live standings and point updates.
*   Secure server-side validation for judge score submissions.
*   QR data handling and validation for check-ins.
*   Automated PDF generation module for certificates.

## 5. Data Models (Supabase Schema)
*   **Candidate:** ID, Name, Team, Enrolled Events, QR_Hash, Total_Points.
*   **Event:** ID, Name, Category, Status (Pending, Live, Completed).
*   **Score:** ID, Event_ID, Candidate_ID, Judge_ID, Points_Awarded.

## 6. Execution & UI Layout Behavior
*   The application must prioritize a mobile-first layout using Tailwind.
*   Judges' score-entry forms must feature large, easily tappable buttons (Lucide icons) for tablet usage.
*   Live leaderboards must auto-refresh via Supabase real-time subscriptions.
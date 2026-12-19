# PRD — Trupti Dental Clinic Website (renamed from Jyothi Dental Clinic on 2026-11-21)

## Original problem statement
Build a modern, professional, mobile-responsive website for **Jyothi Dental Clinic**, located in Kalaburagi, Karnataka, India. Dentist: **Dr. Shivraj B G**, **20 years of professional dental experience**. Clean, premium dental-themed design with white, light blue and teal colours; trustworthy, welcoming, fast-loading and SEO-friendly.
1. PUBLIC WEBSITE: Home (headline "Your Smile, Our Priority", dentist highlight, Book Appointment + WhatsApp buttons, treatments, Why Choose Us, location/contact), About Us, Dental Services (General Dentistry & Checkups, RCT, Implants, Cleaning & Scaling, Whitening, Crowns & Bridges, Extraction, Dentures, Braces & Orthodontics, Cosmetic, Children's Care, Gum Disease), Gallery (admin-uploaded), Testimonials (admin-managed), FAQ, Contact with Google Maps, timings, Privacy Policy, Appointment Booking (name, mobile, email optional, date, time, treatment) with confirmation.
2. ADMIN DASHBOARD: secure separate login; overview (total enquiries, new leads, appointments, pending); lead management (website + chatbot); appointments view/confirm/reschedule/cancel; lead status New/Contacted/Converted/Closed; edit clinic details, dentist profile, services, timings, contact; gallery upload/delete; testimonials CRUD; WhatsApp click-to-contact; export to CSV.
3. AI CHATBOT on every public page with greeting "Welcome to Jyothi Dental Clinic! How can we help you with your dental care today?"; answers from approved info; collects treatment, name, mobile, date/time, callback vs appointment; saves to DB; thank-you; WhatsApp option; never diagnoses or recommends medicines.
4. TECH: complete working site, secure backend + DB, basic SEO, Google Maps, WhatsApp, editable placeholders, no invented qualifications/awards/reviews/facilities, dental logo & visuals, simple & low maintenance.

User choices: AI chatbot (Claude), English + Kannada, WhatsApp +919398274301, login = email/password (default), admin email gurunanji1@gmail.com.

## Architecture
- FastAPI (`backend/server.py`, `seed_data.py`, `clerk_auth.py`) + MongoDB (settings, services, leads, appointments, testimonials, gallery, images, users, chat_messages).
- Auth: Emergent-managed Clerk (email+password); roles admin/member in `users`; ADMIN_EMAIL grants admin on first verified sign-in.
- Chatbot: Claude `claude-haiku-5-5` via Emergent LLM key, SSE streaming; [SHOW_FORM] token opens in-chat lead form.
- Images stored in Mongo (resized JPEG), served at /api/images/{id}. Google Maps free iframe embed. Simple per-IP throttle on public POSTs.
- React: public site (teal) + /admin dashboard (blue/slate), EN/KN toggle (`lib/i18n.js`).

## User personas
- Patients/visitors in Kalaburagi (EN/Kannada, mostly mobile).
- Clinic owner/staff managing enquiries and content.

## Implemented (2026-11-21)
- 2026-12-19 (c): Photo auto-resize in the browser before upload (`lib/shrinkImage.js`): max 1600px, WebP 0.84 (JPEG fallback), EXIF orientation kept; used for gallery + dentist photo in both Emergent and MilesWeb builds. Verified: 8.9 MB JPEG → 342 KB 1600×1200 WebP. milesweb/public rebuilt.
- 2026-12-19 (b): Clerk app renamed "Trupti Dental Clinic" (sign-in box). Built MilesWeb Node.js package in `/app/milesweb`: Express server (server.js, lib/store|auth|totp|validate), file storage data/content.json (+30 rolling backups, uploads in data/uploads), seed/content.json exported from Mongo (`scripts/export_milesweb_seed.py`). Own login: username + bcrypt password (`npm run set-admin`, no hardcoded creds) + authenticator-app code (TOTP, QR at first sign-in, no replay), 5-fail 15-min lockout, 15-min idle/12-h max session, HttpOnly SameSite=Strict cookie + X-TDC header CSRF guard. Frontend build flag REACT_APP_AUTH_MODE=local (LocalAuth.jsx) via `milesweb/build-frontend.sh` → milesweb/public. Emergent preview still runs FastAPI + Clerk unchanged. Verified locally (curl + browser login/dashboard).
- 2026-12-19: Cost reduction. Removed booking forms/pages, AI chatbot (no AI calls), appointments, leads, patient management, CSV exports, chat logs; one-time purge of leads/appointments/patients/chat_messages (flag purge_patient_data_v1). All CTAs -> WhatsApp (fixed message) + floating WhatsApp button. Admin: WhatsApp Enquiries tool (nothing stored, 5 templates), Website Content (doctor qualifications, other doctors, announcement banner, JSON backup download), Gallery, Testimonials, Staff Access. Remaining: FastAPI + MongoDB (content only), Clerk login, Emergent email for 2FA code. MilesWeb Node.js migration NOT done (needs backend rewrite + file storage + own auth).
- 2026-12-17: Hero replaced with enhanced dentist photo (/images/hero-dentist.webp). Gallery: 5 clinic photos enhanced (PIL) to WebP 1600px in /frontend/public/gallery, seeded once into gallery (flag settings.gallery_v1, replaces earlier items), "prime" featured first, grid + lightbox with prev/next.
- 2026-12-08: "Advanced Technology & Patient Safety" home section (after services) + /technology page + nav link; images cropped via CSS from user's uploaded artwork (public asset URL) and existing treatment-room photo.
- 2026-12-06: Admin email-code 2FA (Resend), 5-fail lockout (15 min), 15-min idle logout (client + server), lead statuses New/Contacted/Confirmed/Cancelled, new overview stats, lead detail sheet (summary, conversation, copyable WhatsApp follow-up), Patient Management (post-consultation entry, wa.me send, 6 editable templates). WhatsApp Business Cloud API not configured.
- Clinic renamed to Trupti Dental Clinic (ತೃಪ್ತಿ) across site, chatbot, SEO, admin; saved settings auto-migrated on startup.
- Dentist renamed to Dr. Nagaraj B Gurunanji (seed, SEO meta, saved settings auto-migrated on startup).
- All public pages, booking form with confirmation, chatbot lead capture, SEO meta + JSON-LD, favicon/logo.
- Admin: overview, leads (status, search, filter, delete, WhatsApp, CSV), appointments (confirm/reschedule/cancel/complete/delete, CSV, syncs lead status), website content + services editor + dentist photo upload, gallery, testimonials, staff access.
- Tested: iteration_1 backend 26/26, frontend flows pass; chatbot overflow bug fixed after.

## Placeholders to replace (editable in dashboard)
Clinic email, street address/PIN, timings, map location text, dentist photo, gallery photos, testimonials (none seeded).

## Backlog
- P1: Test the MilesWeb package on the real MilesWeb account after upload.
- P1: Email/WhatsApp notification to owner on new booking.
- P2: Shadcn calendar date picker; split server.py into routers; Kannada review by a native speaker.

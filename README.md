# THE CONCEPT — English Language & Literature Academy

Full-stack multipage web application for **THE CONCEPT — English Language & Literature Academy** (Medinipur, West Bengal).

> **Maintaining Legacy. Delivering Success.**

## Features Overview

### Public Pages (10 Multipage Routes)
1. **Home** (`/`) — Academy introduction, official motto, admission highlights, published PDF preview strip, programmes overview, and live announcements.
2. **About Us** (`/about`) — Institutional identity, educational philosophy, and 4-step teaching methodology.
3. **Academic Programmes** (`/programmes`) — All 10 structured courses organised by board and level (ICSE, ISC, CBSE, West Bengal Board, Specialised Grammar, Competitive Edge) plus live published PDF editions.
4. **Competitive Edge** (`/competitive-edge`) — THE CONCEPT – COMPETITIVE EDGE exam preparation and subject coverage.
5. **Weekly Mock Tests** (`/mock-tests`) — Test schedule, assessment structure, and live published student marks lists.
6. **Learning Resources** (`/resources`) — Published PDF courses with free opening-page previews and interactive grammar/vocabulary MCQs.
7. **Results & Achievements** (`/results`) — Key institutional distinctions and live mock test toppers.
8. **Announcements** (`/announcements`) — Live notice board synced with MongoDB, filterable by category.
9. **Admissions** (`/admissions`) — Offline admission procedure, eligibility, and WhatsApp enquiry form.
10. **Contact Us** (`/contact`) — Phone (`+91 97339 51297`), email, Medinipur location, hours, and WhatsApp contact form.

### Student Portal (`/login` & `/student`)
- **2-Step Email + Password + Nodemailer OTP Login** (and new student signup with OTP verification).
- **My Unlocked Courses** — Full in-browser PDF reader & download for courses manually granted by the teacher.
- **Free PDF Previews** — Server-side trimmed preview (defaults to first **3 pages**, configurable per course by Admin). Remaining paid pages never leave the server for unauthorized users.
- **Zero Online Payments** — Every **Buy Now on WhatsApp** button opens WhatsApp directly to `+91 97339 51297` pre-filled with the course name, fee label, student name, and student email.
- **Mock Tests & Marks** — View/download Question Paper PDF, Answer Sheet PDF, full student marks sheet, and highlighted personal score.
- **Announcements & Profile** tabs.

### Admin Panel (`/admin/login` & `/admin`) — Strictly 3 Features
1. **Announcements** — Create, edit, pin/unpin, and delete notices.
2. **Course Distribution** — Upload/publish course PDFs (configurable `previewPages`, default `3`), edit/delete courses, and **manually grant or revoke student access** by Email ID + Course selection (works even if the student signs up later!).
3. **Test Distribution** — Publish mock tests with **Question Paper PDF**, **Answer Sheet PDF**, and **Student Names & Marks** (interactive row builder + quick bulk CSV/line paste!).

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS v4, React Router v7, `pdfjs-dist` (bundled worker), `lucide-react`, `react-helmet-async`
- **Backend:** Node.js (ESM), Express, MongoDB (`mongoose`), Nodemailer, `pdf-lib`, `multer`, `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`

## Quick Start

1. Make sure **MongoDB** is running locally (or set `MONGO_URI` in `server/.env`).
2. Install dependencies:
   ```bash
   npm run install:all
   ```
3. Configure environment variables in `server/.env`:
   - For **real email OTPs via Gmail**, generate a Google **App Password** and set:
     ```env
     SMTP_HOST=smtp.gmail.com
     SMTP_PORT=465
     SMTP_SECURE=true
     SMTP_USER=your-gmail@gmail.com
     SMTP_PASS=your-16-char-app-password
     EMAIL_FROM="THE CONCEPT Academy <your-gmail@gmail.com>"
     ```
   - During local development when `SMTP_USER` / `SMTP_PASS` are blank, OTPs are logged cleanly to the **server console**.
4. Seed default Admin account, sample announcements, 3 sample multi-page PDF courses, and 1 sample mock test:
   ```bash
   npm run seed
   ```
5. Run Backend & Frontend (in two terminals):
   ```bash
   npm run dev:server   # http://localhost:5000
   npm run dev:client   # http://localhost:5173
   ```
6. Production build:
   ```bash
   npm run build
   npm start            # serves both API and built React app on PORT
   ```

## Default Admin Credentials (from `server/.env`)
- **Email:** `admin@theconcept.in`
- **Password:** `ConceptAdmin@2026`
- *(Change these in `server/.env` before running `seed` or deploying to production!)*

## Academy Contact / WhatsApp Configuration
Update `client/src/config/site.js` to adjust the phone number, WhatsApp number, street address, or email address shown across the site.

## Optional: Private Google Drive PDF Storage (15 GB Free, No Card)
By default, uploaded PDFs are stored privately on the server disk (`server/storage/`). To automatically store uploaded PDFs inside a **dedicated Gmail's Google Drive** (still keeping zero public links and watermarked view-only rendering):
1. Sign in to [Google Cloud Console](https://console.cloud.google.com/) with your dedicated academy Gmail account and create a project.
2. Enable **Google Drive API** under *APIs & Services → Library*.
3. Open **OAuth consent screen / Google Auth Platform**, choose **External**, fill app name & email, and click **Publish App** (*In Production* — important so your refresh token does not expire after 7 days!).
4. Go to **Credentials → Create Credentials → OAuth client ID** → **Web application** and add redirect URI:
   ```
   http://localhost:53682/callback
   ```
5. Paste `GDRIVE_CLIENT_ID` and `GDRIVE_CLIENT_SECRET` into `server/.env`.
6. Run:
   ```bash
   npm run gdrive:auth
   ```
   Open the printed link, approve with the academy Gmail, and copy the printed `GDRIVE_REFRESH_TOKEN` and `GDRIVE_FOLDER_ID` into `server/.env`.
7. Restart your server. It will log: `[STORAGE] Google Drive PRIVATE storage ACTIVE`.
   *(Existing local sample PDFs continue working seamlessly alongside newly uploaded Drive PDFs.)*

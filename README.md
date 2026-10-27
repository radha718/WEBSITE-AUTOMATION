# FlowPilot AI — Simple, User-Friendly WhatsApp Automation

FlowPilot AI is a minimal, modern SaaS platform that helps business owners automate WhatsApp customer enquiries, qualify leads, and follow up effortlessly without technical complexity.

**Core Principle: One screen, one purpose, one clear action.**

---

## 1. Design & Architecture Overview

- **Minimal, Modern SaaS Design**: Clean white background with subtle navy-blue (`#0F172A`) and light-blue (`#0284C7`) accents.
- **Readable Typography**: High contrast Inter font, optical line-heights, and spacious layout.
- **Responsive**: Fully responsive across mobile, tablet, and desktop viewports.
- **No Technical Jargon**: Simple English labels and clear indicators instead of complex dashboards or decorative telemetry.

---

## 2. Key Sections

### Landing Page
1. **Clean Navigation Bar**:
   - FlowPilot AI logo
   - How It Works
   - Features
   - Sign In
   - **Connect WhatsApp** (primary action)
2. **Hero Section**:
   - Headline: *Automate Your WhatsApp. Grow Your Business.*
   - Subheadline: *Reply to customer enquiries automatically, manage leads, and follow up without doing everything manually.*
   - Buttons: **Connect WhatsApp** (Primary) and **See How It Works** (Secondary).
   - One spacious, clean WhatsApp conversation preview demonstrating an automated reply and lead capture.
3. **How It Works (3 Simple Steps)**:
   - **1. Connect WhatsApp** — Connect your business account securely.
   - **2. Set Up Your AI** — Add your FAQs, services, pricing, and business information.
   - **3. Automate Enquiries** — Let AI answer common questions and help manage leads.
4. **Essential Features (Only 4 Features)**:
   - **AI-Powered WhatsApp Replies** — Instant, grounded answers to customer enquiries.
   - **Automatic Lead Capture** — Identify prospects and record contact details automatically.
   - **Follow-Up Reminders** — Keep track of pending enquiries so no customer is missed.
   - **Human Handover When Needed** — Step in and take over any conversation with a single click.
5. **Final Call to Action**:
   - *Ready to simplify your customer communication?*
   - Button: **Get Started**
6. **Minimal Footer**: Privacy Policy, Terms of Service, Contact, and Copyright.

---

### Simple User Dashboard
Accessible immediately via **Sign In** or navigating to `#dashboard`:
1. **Overview**:
   - Official WhatsApp connection status banner (Active / Not Connected with quick connect button)
   - Clean metrics: New enquiries today, Leads requiring attention, and Automation status
   - Recent customer conversations list with direct links to the Inbox
2. **Inbox**:
   - Searchable conversation list with filters (All, Attention Needed, Human Assigned)
   - Real-time conversation thread with customer bubbles, AI reply bubbles, and human staff bubbles
   - **Assign to Human** button: Smoothly pauses AI automation for the chat so human staff can reply directly
   - Direct reply composer to message customers on WhatsApp
   - *Simulate Customer Enquiry* button to prototype and test customer interactions live
3. **Knowledge Base**:
   - Category filtering: FAQs, Products & Services, Pricing & Operating Hours
   - Search bar across all business information
   - Add, Edit, and Delete knowledge items (with confirmation dialog before deletion)
   - Automatically synchronizes with the database and grounds all AI answers
4. **Automation**:
   - Master toggle: **Enable Automatic AI Replies** (with instant pause/resume)
   - First-time customer Welcome Message editor
   - Follow-up reminder delay rules and message template
   - **Live AI Response Preview**: Type any customer question to see the grounded AI reply and the exact Knowledge Base article referenced
5. **Settings**:
   - **WhatsApp Connection**: Official Meta Cloud API (Graph v21.0) status, phone number ID, WABA ID, and disconnect action
   - **Business Profile**: Business name, industry, support email, support phone, operating hours, and timezone
   - **Team Access**: Member directory and simple invite form for staff agents
   - **Account Settings**: User email and Sign Out action

---

## 3. Official WhatsApp Connection Flow

FlowPilot AI follows official Meta requirements:
- Integrates with the **Meta WhatsApp Business Cloud API** (Graph API v21.0).
- Never requests, collects, or stores personal WhatsApp passwords.
- Never uses unofficial browser scrapers or unauthorized session extraction.
- Provides an official **Meta Authorization** flow and a clearly distinguished **Virtual Test Sandbox (+1 555-019-2830)** for prototyping.

---

## 4. Technical Stack & File Structure

```text
├── database/
│   ├── schema.sql              # Enterprise PostgreSQL 15+ multi-tenant schema
│   └── data.json               # Persistent JSON database matching relational schema
├── src/
│   ├── app.js                  # Modular vanilla ES module engine for zero-build execution
│   ├── app.ts                  # Strictly typed TypeScript application logic
│   ├── main.ts                 # TypeScript bootstrap entry point
│   ├── types/index.ts          # TypeScript interfaces (KnowledgeItem, Conversation, Message, etc.)
│   └── style.css               # Clean minimal Tailwind styles, badges, and focus rings
├── index.html                  # Semantic, minimal single-page application structure
├── server.js                   # Node.js HTTP server + REST API endpoints
├── tailwind.config.js          # Navy-blue and light-blue design tokens
├── tsconfig.json               # TypeScript compiler options
├── vite.config.ts              # Vite bundling configuration
└── README.md                   # Documentation
```

### REST API Endpoints in `server.js`:
- `GET /api/status` — Health & version check
- `GET /api/data` — Full business data synchronization
- `POST /api/auth/signin` & `POST /api/auth/signup` — User session management
- `POST /api/verify/send-code` — Generate & dispatch 6-digit OTP code via Resend
- `POST /api/verify/check-code` — Validate verification code with brute-force defense
- `GET /api/verify/status` — Inspect account & business email verification status
- `GET /api/verify/history` — Audit trail of verification requests & Resend message IDs
- `POST /api/verify/test` — Test end-to-end delivery using Resend API / sandbox
- `GET /api/kb`, `POST /api/kb`, `PUT /api/kb/:id`, `DELETE /api/kb/:id` — Knowledge Base CRUD
- `GET /api/conversations`, `POST /api/conversations/:id/reply` — Inbox & messaging
- `PATCH /api/conversations/:id/handover` — Human handover toggle
- `GET /api/automation`, `PUT /api/automation` — Automation settings
- `POST /api/automation/preview` — Grounded AI answer generator
- `GET /api/settings`, `PUT /api/settings` — Business profile settings
- `POST /api/team` — Team member invitations
- `POST /api/whatsapp/connect`, `POST /api/whatsapp/disconnect` — Meta WhatsApp integration

---

## 5. Resend Email Verification System

FlowPilot AI integrates **Resend** as its core transactional authentication & verification engine:
- **Cryptographic 6-Digit Codes**: Generated with `crypto.randomInt(100000, 999999)` for high entropy.
- **Enterprise Rate-Limiting**: 60-second cooldown between code dispatches per recipient to eliminate spam and quota abuse.
- **Brute-Force Protection**: Strict 5-attempt limit per verification code; automatically invalidates code when exceeded.
- **Strict Expiration**: 10-minute validity window per code; single-use lifecycle prevents replay attacks.
- **Resend Idempotency & Delivery Tracking**: Each dispatch includes unique `idempotencyKey` and records Resend Email Message IDs (`01a17ddc-...`) in immutable audit logs.
- **Interactive UI & Tester**: Includes real-time 6-digit OTP auto-focus inputs in Auth Modal, verification status badges in Dashboard Header & Settings, plus a live Resend Tester in Dashboard Settings.
- **Verification CLI**: Run automated tests anytime via `node scripts/verify-cli.js test`.

---

## 6. Bilingual Support & Hindi Language Toggle

FlowPilot AI includes native **English & Hindi (हिन्दी)** bilingual localization:
- **Instant Language Toggle**: Segmented toggle pill (`EN | हिंदी`) situated in Desktop Navigation, Mobile Drawer, and Dashboard Top Bar.
- **Full UI Localization**: Seamlessly translates all components without page refresh:
  - Landing navigation, Hero headline, value proposition, and interactive WhatsApp chat preview
  - How It Works 3-step walkthrough and Essential Features
  - Dashboard Navigation, Overview KPI metrics, Inbox conversations, Knowledge Base categories, and Automation rules
  - 2-Step Auth Modal with Resend 6-Digit OTP verification prompts
- **Persistent Preferences**: Saves selected language in `localStorage` (`flowpilot_lang`), keeping user preference intact across sessions.

---

## 7. Running the Application

### Development Server:
```bash
npm run dev
# or:
node server.js
```

Open `http://localhost:3000/` in your browser.

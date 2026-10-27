# FlowPilot AI — AI-Powered WhatsApp Business Automation Platform

FlowPilot AI is a modern, responsive, and professional SaaS landing page and architectural blueprint for an AI-powered WhatsApp business automation platform. It is engineered specifically for **coaching institutes, educational businesses, salons, local shops, and service providers**.

The core premise:
> **Connect your business messaging channel → Configure your AI assistant → Automate customer enquiries → Track leads from one dashboard.**

---

## 1. Technology Stack

- **HTML5**: Semantic markup, accessible landmarks, and ARIA attributes.
- **Tailwind CSS**: Modern styling, custom design tokens, soft gradients, and responsive layouts.
- **TypeScript**: Strictly typed interaction logic, reactive state management, and simulation models.
- **PostgreSQL 15+ (SQL)**: Complete enterprise relational database schema with tenant isolation, audit logging, and Meta messaging compliance.
- **Vite**: Lightweight, fast developer tooling for compiling TypeScript and bundling production assets. Zero unnecessary runtime frameworks.

---

## 2. Project Structure

```text
├── database/
│   └── schema.sql              # Enterprise PostgreSQL 15+ multi-tenant database schema
├── src/
│   ├── data/
│   │   └── demoData.ts         # Predefined scenarios, initial leads, pricing plans, and FAQs
│   ├── modules/
│   │   ├── connectionModal.ts  # WhatsApp Meta Embedded Signup modal & virtual sandbox logic
│   │   ├── demoManager.ts      # Reactive state engine for interactive chat copilot & CRM pipeline
│   │   ├── faqAccordion.ts     # Accessible keyboard-navigable accordion component
│   │   ├── modals.ts           # Get Started, Sign In, and Contact Sales modals with validation
│   │   ├── navigation.ts       # Sticky navigation bar and mobile drawer controller
│   │   └── pricingToggle.ts    # Monthly / Annual pricing calculation and toggle switch
│   ├── types/
│   │   └── index.ts            # TypeScript interfaces (Leads, Messages, Scenarios, Analytics, Plans)
│   ├── main.ts                 # Main TypeScript application bootstrap
│   └── style.css               # Tailwind CSS directives, chat bubbles, and accessibility focus styles
├── index.html                  # Landing page structure with full SaaS sections
├── package.json                # Project dependencies and build scripts
├── postcss.config.js           # PostCSS Tailwind plugins
├── tailwind.config.js          # Tailwind theme configuration (brand greens, charcoal shades, shadows)
├── tsconfig.json               # Strict TypeScript configuration
├── vite.config.ts              # Vite server and build configuration
└── README.md                   # Documentation and architecture guide
```

---

## 3. Local Setup Instructions

### Prerequisites
- Node.js `v18.0.0` or higher (tested on Node `v24.x`)
- npm `v9.0.0` or higher

### Installation & Development
1. Clone or extract the repository files:
   ```bash
   cd /path/to/flowpilot-ai
   ```

2. Install development dependencies:
   ```bash
   npm install
   ```

3. Start the local development server:
   ```bash
   npm run dev
   ```
   Open your browser at `http://localhost:3000` to interact with the live application.

4. Build production static bundle:
   ```bash
   npm run build
   ```
   The compiled static assets will be output to the `dist/` directory.

5. Preview the production build locally:
   ```bash
   npm run preview
   ```

*(Note: `index.html` also includes a standalone Tailwind CDN fallback so it can be previewed directly via any static HTTP server without mandatory Node compilation.)*

---

## 4. Features: Frontend-Only vs. Production-Ready

To maintain absolute transparency, here is the explicit breakdown of prototype simulation versus backend production capabilities:

| Feature / Dimension | Status in Prototype | Production Architecture (Path to Deployment) |
|---|---|---|
| **Landing Page & UI/UX** | **Production-Ready** | Responsive across mobile, tablet, and desktop with WCAG 2.1 AA accessible contrast. |
| **Interactive Demo Simulation** | **Frontend-Only** | Predefined scenarios (Coaching, Salon, Boutique) running client-side TypeScript simulation with state reactivity. |
| **Lead Status Transitions** | **Frontend-Only** | Dynamically recalculates pipeline distribution and analytics metrics in browser memory. |
| **WhatsApp Message Delivery** | **Frontend Simulation** | Messages do NOT transmit to real WhatsApp phone numbers; they run inside the interactive simulator. |
| **Meta WhatsApp Connection** | **Prototype Explainer** | Explains official Meta Embedded Signup architecture; provides a safe "Sandbox Mode" toggle without soliciting private credentials. |
| **Database Schema (`schema.sql`)** | **Production-Ready** | Full PostgreSQL 15+ relational schema with 12 tables, indexes, triggers, and Row-Level Security policies. |
| **Authentication & RBAC** | **Client Prototype** | Modals validate email and phone formats. Production will link to OAuth 2.0 / Argon2id password verification. |
| **WhatsApp 24h Window Tracking** | **Simulated Logic** | Schema defines `session_expires_at` to enforce Meta's free-form 24-hour customer service window rule. |

---

## 5. SQL Relational Database Architecture (`database/schema.sql`)

The backend persistence layer is designed for PostgreSQL 15+ with strict tenant isolation:

### Core Tables
1. `businesses`: The tenant root representing coaching institutes, salons, or retail shops.
2. `users`: Global user identity supporting SSO, passwordless magic links, and Argon2id hashed credentials.
3. `business_members`: Multi-tenant Role-Based Access Control (RBAC: `owner`, `admin`, `manager`, `agent`, `viewer`).
4. `messaging_integrations`: Official Meta WhatsApp Business Account (WABA) credentials, encrypted access tokens, and webhook secrets.
5. `contacts`: Customer records, WhatsApp IDs, and explicit opt-in/opt-out consent tracking.
6. `conversations`: Conversation sessions tracking status, assignment, and the **Meta 24-hour service window expiry (`session_expires_at`)**.
7. `messages`: Inbound and outbound message records with official Meta message IDs (`wamid`), delivery statuses (`queued`, `sent`, `delivered`, `read`, `failed`), and AI grounding flags.
8. `leads`: CRM sales pipeline tracking lead statuses (`new`, `interested`, `follow_up`, `converted`, `lost`), intent scores, and potential values.
9. `knowledge_base_items`: Verified business courses, fees, timings, and services used by the AI assistant for zero-hallucination grounding.
10. `automation_rules`: Trigger-condition-action definitions for greetings, follow-ups, and human escalation.
11. `automation_executions`: Execution audit records and telemetry.
12. `audit_logs`: Immutable security log of administrative actions.

### Running the Database Migration
To apply the schema to a PostgreSQL instance:
```bash
psql -U your_postgres_user -d flowpilot_db -f database/schema.sql
```

---

## 6. Official WhatsApp Business Platform Integration Points

In `src/modules/connectionModal.ts`, the application outlines the exact production integration path:

1. **Embedded Signup**: Meta's JavaScript SDK launches an authorized popup where business owners authenticate their Meta Business Manager.
2. **Access Token Generation**: The server exchanges the authorization code for a system user access token and encrypts it with AES-256 before storing it in `messaging_integrations`.
3. **Webhook Verification**: Inbound messages from `https://graph.facebook.com/v21.0/{phone_number_id}/messages` are validated against `X-Hub-Signature-256` before invoking the AI agent.
4. **Human Copilot vs. Autonomous Sending**: Responses can either be automatically dispatched or presented to staff for one-click approval.

---

## 7. Security, Trust & Compliance

- **No Plaintext Secrets**: Frontend code never receives API tokens, database passwords, or personal credentials.
- **Compliance with Meta Policies**: Avoids unofficial scraping tools or reverse-engineered web sessions that trigger phone number bans.
- **Consent Enforcement**: Tracks explicit opt-in source and enforces immediate opt-out compliance.
- **Human Escalation**: Low-confidence queries (< 75% confidence) automatically route to human agents.

---

## 8. License & Attribution

Designed and architected for FlowPilot AI. Built with semantic HTML5, Tailwind CSS, TypeScript, and PostgreSQL.

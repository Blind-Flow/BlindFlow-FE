<p align="center">
  <img src="public/company-logo.png" width="160" alt="BlindFlow Logo" />
</p>

<h1 align="center">BlindFlow Frontend</h1>

<p align="center">
  <strong>Office, kiosk, and client portals for blind manufacturing and fulfillment workflows</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js_16-000000?style=flat&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React_19-61DAFB?style=flat&logo=react&logoColor=000000" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript_5-3178C6?style=flat&logo=typescript&logoColor=white" alt="TypeScript 5" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-06B6D4?style=flat&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/STOMP_WebSocket-000000?style=flat&logo=socketdotio&logoColor=white" alt="STOMP WebSocket" />
  <img src="https://img.shields.io/badge/PostCSS-DD3A0A?style=flat&logo=postcss&logoColor=white" alt="PostCSS" />
</p>

---

## Overview

**BlindFlow** is the frontend for digitizing blind manufacturing shop-floor workflows.  
Three entry points—**Office**, **Kiosk**, and **Client**—run from a single codebase and stay in sync with the backend via REST APIs and STOMP WebSocket for real-time notifications and job status.

| Portal | Audience | Primary use |
|--------|----------|-------------|
| **Office** | Office staff & admins | Job creation and management, templates & fabrics, pickups, issues, notices |
| **Kiosk** | Shop-floor workers | Production step execution, issue reporting, bay assignments |
| **Client** | Customers (trade accounts) | Job progress tracking, pickup requests, notices & notifications |

---

## Features

### Office

- **Jobs** — Active and archived job lists, new job creation, job detail and editing
- **Cutting Plan** — Fabric cutting maps, yield summaries, pull-plan visualization
- **Templates** — Product and line-item templates, linked categories and fabrics
- **Pickups** — Pickup request review, pickup queue, signatures, batch handoff
- **Issues** — Job- and step-level issue tracking with priority and status
- **Notices** — Internal and client-facing notice authoring and publishing
- **People** — User and client account management
- **Equipment** — Workstation and kiosk device management
- **Job History** — Job history and timeline views
- **Notifications** — Real-time STOMP notifications and toasts

### Kiosk

- **Tasks** — Workstation production-step queue, worker selection and progress
- **Cutting** — Cutting maps, item work lists, pull-based work mode
- **Issues** — Shop-floor issue creation and lookup
- **Bay assignments** — Job bay assignment management
- **Notices** — Pinned and general notice banners
- **Setup** — Kiosk device and workstation pairing

### Client

- **Jobs** — Active and completed job lists with production-step progress
- **Pickup requests** — Pickup schedule requests
- **Notices** — Client-facing notice browsing
- **Notifications** — Job and pickup-related alerts
- **Account** — Profile and password management

---

## Tech Stack

| Category | Technology |
|----------|------------|
| Framework | [Next.js 16](https://nextjs.org/) (App Router) |
| UI | [React 19](https://react.dev/), [Tailwind CSS 4](https://tailwindcss.com/) |
| Language | [TypeScript 5](https://www.typescriptlang.org/) |
| Icons | [Lucide React](https://lucide.dev/) |
| Realtime | [@stomp/stompjs](https://stomp-js.github.io/) — Office & Kiosk WebSocket notifications |
| Editor | [react-simple-wysiwyg](https://github.com/megahertz/react-simple-wysiwyg) — Notice body editing |
| Sanitize | [DOMPurify](https://github.com/cure53/DOMPurify) |
| Compiler | React Compiler (`babel-plugin-react-compiler`) |

---

## Project Structure

```
blindflow-fe/
├── public/
│   └── company-logo.png          # Brand logo
├── src/
│   ├── app/
│   │   ├── login/                # Office login
│   │   ├── office/               # Office portal
│   │   ├── kiosk/                # Shop-floor kiosk
│   │   └── client/               # Client portal
│   ├── components/               # Shared UI (cutting maps, issues, notifications, etc.)
│   ├── constants/                # Domain constants and labels
│   ├── hooks/                    # Shared React hooks
│   ├── lib/
│   │   ├── api/                  # REST API clients
│   │   ├── auth/                 # JWT, tokens, session refresh
│   │   ├── cuttingPlan/          # Cutting plan computation and display
│   │   ├── kiosk/                # Kiosk queue and worker context
│   │   ├── notifications/        # STOMP, toasts, deep links
│   │   └── office/               # Office domain utilities
│   └── types/                    # API and domain type definitions
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

Path alias: `@/*` → `src/*`

---

## Getting Started

### Prerequisites

- Node.js 20+
- BlindFlow backend API (local or staging)

### Environment Variables

Create a `.env.local` file at the project root:

```env
NEXT_PUBLIC_API_URL=http://localhost:8080
NEXT_PUBLIC_CLIENT_PORTAL_URL=http://localhost:3000/client
```

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_API_URL` | Backend REST API base URL (WebSocket URL is derived from this value) |
| `NEXT_PUBLIC_CLIENT_PORTAL_URL` | Client portal base URL for invoice email deep links and CTA (match backend `app.portals.client`) |

### Install & Run

```bash
# Install dependencies
npm install

# Dev server (http://localhost:3000)
npm run dev

# Production build
npm run build
npm start

# Lint
npm run lint
```

### Entry Routes

| URL | Description |
|-----|-------------|
| `/login` | Office staff login → `/office/jobs` |
| `/office/*` | Office portal |
| `/kiosk` | Shop-floor kiosk (requires device and workstation setup) |
| `/client` | Client portal (redirects to jobs or login based on token) |

---

## Authentication

| Portal | Method | Storage |
|--------|--------|---------|
| Office | Email & password login, JWT access/refresh | `localStorage` |
| Kiosk | Device code & token, workstation ID | `localStorage` + `sessionStorage` |
| Client | Client-specific login, JWT | `localStorage` |

On session expiry, each portal runs its own refresh logic to renew tokens via the API.

---

## Real-time Notifications

Office and Kiosk portals connect to a STOMP WebSocket derived from `NEXT_PUBLIC_API_URL`.

- Receive events for jobs, pickups, issues, notices, and more
- Unread notification badges and toast UI
- Kiosk: auto-reload and blocking banners on selected events

---

## Related Repositories

| Repository | Description |
|------------|-------------|
| `blindflow-fe` | This frontend (Next.js) |
| BlindFlow Backend | REST API and WebSocket server |

---

## License

Private — internal WorldBlinds / BlindFlows project

# Vercel Deployment (Multi-Service Project)

This repository is configured in the root [vercel.json](../vercel.json) as a unified **Vercel Services** project with three independent services under one domain:

- `frontend` (`root: "frontend"`, `framework: "vite"`): Public SPA served at `/(.*)`. Uses same-origin `/api` calls by default ([frontend/src/utils/api.js](src/utils/api.js)).
- `backend` (`root: "backend"`, `framework: "express"`, `entrypoint: "server.js"`): Public API gateway mounted at `/api/(.*)`. Uses a Vercel service binding to inject `ADAPTIVE_ENGINE_URL` at runtime.
- `notepediax_engine` (`root: "notepediax_engine"`, `framework: "fastapi"`, `entrypoint: "app.main:app"`): Internal-only adaptive learning engine reachable only from `backend` via `ADAPTIVE_ENGINE_URL`.

## Required Vercel Environment Variables

Set these in the shared Vercel project environment variables (do **not** set `ADAPTIVE_ENGINE_URL` manually on Vercel — the service binding injects it into `backend`):

### Backend & Adaptive Engine Secrets
- `MONGO_URI` (used by `backend`)
- `MONGODB_URI` (used by `notepediax_engine`, plus optional `MONGODB_DATABASE`, defaults to `notepediax`)
- `JWT_SECRET`, `JWT_REFRESH_SECRET`
- `ADAPTIVE_ENGINE_API_KEY` (must match `ENGINE_API_KEY`)
- `ENGINE_API_KEY` (shared internal key checked by `notepediax_engine`)
- `GROQ_API_KEY`, `CHATBOT_GROQ_API_KEY`, `VOICE_EXPLAINER_GROQ_API_KEY`, `DEEP_RESEARCH_GROQ_API_KEY`, `DEEP_RESEARCH_MODEL`, `TAVILY_API_KEY`
- `PAYMENT_UPI_VPA`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`

### Optional Frontend Build Variables (`VITE_`)
- `VITE_API_URL`: Optional override (defaults to same-origin `/api`).
- `VITE_SOCKET_URL`: Optional external WebSocket origin if Socket.IO is hosted outside Vercel Functions (payment status also polls `/api/payment/status/:sessionToken` every 5s).
- `VITE_GROQ_API_KEY`, `VITE_GROQ_API_KEY_QUIZ`, `VITE_GROQ_API_KEY_FLASHCARD`, `VITE_GROQ_API_KEY_PLANNER`, `VITE_GROQ_API_KEY_MENTOR`: Client-side Groq keys for AI Tutor and AI Studio tools.

## Local Development
- Unified multi-service emulation (injects service bindings): run `vercel dev` from the repository root.
- Standalone servers: run `backend`, `notepediax_engine`, and `frontend` individually; Vite's dev proxy forwards `/api` and `/socket.io` to `http://localhost:5000`.

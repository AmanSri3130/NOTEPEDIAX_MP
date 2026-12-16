# Vercel deployment

You can deploy the frontend to Vercel either from the **repository root** (using the root `vercel.json`, which runs `cd frontend && npm install`, `cd frontend && npm run build`, and serves `frontend/dist`) or by setting the Vercel project **Root Directory** to `frontend` (which uses `frontend/vercel.json`). Both configurations include the SPA rewrite fallback for React Router URLs.

Set these Vercel project environment variables:

- `VITE_API_URL`: public main backend URL, including `/api`, such as
  `https://api.example.com/api`.
- `VITE_SOCKET_URL`: public main backend origin without a path, such as
  `https://api.example.com`.
- `VITE_GROQ_API_KEY`, `VITE_GROQ_API_KEY_QUIZ`, `VITE_GROQ_API_KEY_FLASHCARD`,
  `VITE_GROQ_API_KEY_PLANNER`: optional client-side Groq keys for AI Tutor and AI Studio tools.

On the main backend host, set `FRONTEND_URL` to the Vercel frontend origin. A
comma-separated list can be used to allow additional exact origins, such as
preview deployments. The main Express backend uses Socket.IO and should remain
on a persistent backend host rather than being deployed as a Vercel function.

Keep server secrets (`MONGO_URI`, `JWT_SECRET`, `ADAPTIVE_ENGINE_API_KEY`, etc.)
on the backend; do not put server secrets in `VITE_` variables.

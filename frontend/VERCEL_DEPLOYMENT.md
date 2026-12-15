# Vercel deployment

Create a Vercel project from this repository and set its **Root Directory** to
`frontend`. Vercel detects Vite; the build command is `npm run build` and the
output directory is `dist`. The local `vercel.json` configures SPA fallback for
client-side React Router URLs.

Set these Vercel project environment variables:

- `VITE_API_URL`: public main backend URL, including `/api`, such as
  `https://api.example.com/api`.
- `VITE_SOCKET_URL`: public main backend origin without a path, such as
  `https://api.example.com`.
- `VITE_ENGINE_API_URL`: public adaptive-engine URL if that service is deployed
  and used by the frontend.

On the main backend host, set `FRONTEND_URL` to the Vercel frontend origin. A
comma-separated list can be used to allow additional exact origins, such as
preview deployments. The main Express backend uses Socket.IO and should remain
on a persistent backend host rather than being deployed as a Vercel function.

Keep server secrets on the backend; do not put secrets in `VITE_` variables.

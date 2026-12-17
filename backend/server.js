import express from 'express'; // triggered restart
import dotenv from 'dotenv';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import morgan from 'morgan';
import dns from 'node:dns';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';

import connectDB, { loadBackendEnv } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import courseRoutes from './routes/courseRoutes.js';
import enrollmentRoutes from './routes/enrollmentRoutes.js';
import zoomRoutes from './routes/zoomRoutes.js';
import noteRoutes from './routes/noteRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';

import cartRoutes from './routes/cartRoutes.js';
import checkoutRoutes from './routes/checkoutRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import adminPaymentRoutes from './routes/adminPaymentRoutes.js';
import chatbotRoutes from './routes/chatbotRoutes.js';
import adaptiveEngineRoutes from './routes/adaptiveEngineRoutes.js';
import leaderboardRoutes from './routes/leaderboardRoutes.js';
import emailAgentRoutes from './routes/emailAgentRoutes.js';
import deepResearchRoutes from './routes/deepResearchRoutes.js';
import translatorRoutes from './routes/translatorRoutes.js';
import voiceExplainerRoutes from './routes/voiceExplainerRoutes.js';


// Configure DNS fallback for local SRV record resolution without overriding Vercel's internal DNS
if (!process.env.VERCEL) {
  try {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  } catch (err) {
    console.warn('DNS setServers failed:', err.message);
  }
}

// Load env variables from backend/.env even when started from the repository root
loadBackendEnv();

// Connect eagerly in standalone server mode; on Vercel functions, per-request middleware awaits connectDB().
if (!process.env.VERCEL) {
  connectDB().catch(() => {
    // Error is already logged by connectDB; per-request /api middleware will retry and return 503 if unavailable.
  });
}

const app = express();
const server = http.createServer(app);

const normalizeOrigin = (value) => {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

// Initialize Socket.io
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...[
    ...(process.env.FRONTEND_URL || '').split(','),
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .map(normalizeOrigin)
    .filter(Boolean),
];

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  }
});

// Save socket instance globally
app.set('io', io);

// Socket.io handler
io.on('connection', (socket) => {
  console.log(`Socket node connected: ${socket.id}`);
  
  socket.on('disconnect', () => {
    console.log(`Socket node disconnected: ${socket.id}`);
  });
});

// Security Middlewares
app.use(helmet({
  contentSecurityPolicy: false // disable CSP locally to allow raw pdf downloads and previews easily
}));

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Development Logger
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

import correlationMiddleware from './middlewares/correlationMiddleware.js';

// Security & Correlation Middlewares
app.use(correlationMiddleware);

// Health & Readiness Probes
app.get(['/healthz', '/api/healthz'], (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString(), correlationId: req.correlationId });
});

app.get(['/readyz', '/api/readyz'], (req, res) => {
  res.status(200).json({ ready: true, service: 'notepediax-api', environment: process.env.NODE_ENV || 'development' });
});

// Root Route
app.get('/', (req, res) => {
  res.json({ message: 'Welcome to Notepediax Production API Gateway', correlationId: req.correlationId });
});

// Ensure MongoDB connection is ready on serverless cold starts before API handlers run
app.use('/api', async (_req, _res, next) => {
  try {
    await connectDB();
    return next();
  } catch (error) {
    return next(error);
  }
});

// Register Routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/zoom', zoomRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Register Custom UPI Payment gateway and Cart routes
app.use('/api/cart', cartRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/admin/payments', adminPaymentRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/adaptive-engine', adaptiveEngineRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/email-agent', emailAgentRoutes);
app.use('/api/deep-research', deepResearchRoutes);
app.use('/api/translator', translatorRoutes);
app.use('/api/voice-explainer', voiceExplainerRoutes);


// 404 Route handler
app.use((req, res, next) => {
  res.status(404).json({ success: false, message: 'Resource not found' });
});

// Global Error Handler Middleware
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || (res.statusCode === 200 ? 500 : res.statusCode);
  res.status(statusCode).json({
    success: false,
    message: err.message,
    stack: process.env.NODE_ENV === 'production' ? null : err.stack,
  });
});

const PORT = process.env.PORT || 5000;

if (!process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

export default app;

import mongoose from 'mongoose';
import ActivityLog from '../models/ActivityLog.js';

/**
 * Persist a student study activity record when MongoDB is connected.
 * Non-blocking and safe for unit tests without a database connection.
 */
export const recordStudentActivity = async ({ userId, type, metadata = {} }) => {
  if (!userId || !type || mongoose.connection.readyState !== 1) return null;

  try {
    return await ActivityLog.model.create({
      userId: String(userId),
      type,
      metadata,
    });
  } catch (error) {
    console.warn(`Failed to record activity (${type}):`, error.message);
    return null;
  }
};

/**
 * Compute 12-week heatmap counts and consecutive-day study streak from activity timestamps.
 */
export const buildActivitySummary = (timestamps = [], now = new Date()) => {
  const heatmap = {};
  for (const ts of timestamps) {
    if (!ts) continue;
    const date = new Date(ts);
    if (Number.isNaN(date.getTime())) continue;
    const key = date.toISOString().split('T')[0];
    heatmap[key] = (heatmap[key] || 0) + 1;
  }

  let streak = 0;
  const cursor = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const todayKey = cursor.toISOString().split('T')[0];

  // If no activity logged today yet, allow streak anchored to yesterday
  if (!heatmap[todayKey]) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  while (true) {
    const key = cursor.toISOString().split('T')[0];
    if (!heatmap[key]) break;
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return { heatmap, streak };
};

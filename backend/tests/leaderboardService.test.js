import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateActivityScore,
  rankLeaderboardRows,
  rankStudentsByActivity,
} from '../services/leaderboardService.js';
import { buildActivitySummary } from '../services/activityService.js';

test('ranks only provided enrolled students by XP then watch time', () => {
  const students = [
    { _id: 'a', name: 'Asha', xp: 100 },
    { _id: 'b', name: 'Bharat', xp: 100 },
    { _id: 'c', name: 'Chitra', xp: 250 },
  ];
  const enrolled = new Map([['a', 1], ['b', 2], ['c', 1]]);
  const watchTimes = new Map([['a', 120], ['b', 600], ['c', 60]]);

  const result = rankLeaderboardRows(students, enrolled, watchTimes);

  assert.deepEqual(result.map(({ id, rank }) => [id, rank]), [['c', 1], ['b', 2], ['a', 3]]);
  assert.equal(result[1].watchTimeSeconds, 600);
  assert.equal(result[1].enrolledCourseCount, 2);
});

test('returns no invented students when MongoDB has no eligible enrollment records', () => {
  assert.deepEqual(rankLeaderboardRows([], new Map(), new Map()), []);
});

test('missing database XP and watch-time values are shown as real zero values', () => {
  const [student] = rankLeaderboardRows(
    [{ _id: 'student-id', name: 'Diya' }],
    new Map([['student-id', 1]]),
    new Map()
  );
  assert.equal(student.xp, 0);
  assert.equal(student.watchTimeSeconds, 0);
  assert.equal(student.enrolledCourseCount, 1);
});

test('ranks students automatically by real study activities and leaves inactive students unranked', () => {
  const ranked = rankStudentsByActivity([
    { id: 's1', name: 'Asha', xp: 20, completedLessons: 2, watchTimeSeconds: 600, enrolledCount: 1, activityCount: 3 },
    { id: 's2', name: 'Bharat', xp: 50, completedLessons: 4, watchTimeSeconds: 1200, enrolledCount: 2, activityCount: 5 },
    { id: 's3', name: 'Chitra', xp: 0, completedLessons: 0, watchTimeSeconds: 0, enrolledCount: 0, activityCount: 0 },
  ]);

  const byId = new Map(ranked.map((r) => [r.id, r]));
  assert.equal(byId.get('s2').rank, 1);
  assert.equal(byId.get('s1').rank, 2);
  assert.equal(byId.get('s3').rank, null);
  assert.equal(
    byId.get('s2').activityScore,
    calculateActivityScore({ xp: 50, completedLessons: 4, watchTimeSeconds: 1200, enrolledCount: 2, activityCount: 5 })
  );
});

test('builds activity heatmap and consecutive-day streak from timestamps', () => {
  const now = new Date('2026-12-16T10:00:00Z');
  const summary = buildActivitySummary([
    '2026-12-16T08:00:00Z',
    '2026-12-16T09:00:00Z',
    '2026-12-15T18:00:00Z',
    '2026-12-14T11:00:00Z',
    '2026-12-12T11:00:00Z',
  ], now);

  assert.equal(summary.heatmap['2026-12-16'], 2);
  assert.equal(summary.streak, 3);
});

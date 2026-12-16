import mongoose from 'mongoose';
import ActivityLog from '../models/ActivityLog.js';
import EliteStudent from '../models/EliteStudent.js';
import Enrollment from '../models/Enrollment.js';
import FreeStudent from '../models/FreeStudent.js';
import LessonProgress from '../models/LessonProgress.js';

const ACTIVE_ENROLLMENT_STATUSES = ['active', 'completed', 'paid', 'enrolled'];

const getEnrolledStudentIds = async () => {
  const enrollments = await Enrollment.model.aggregate([
    {
      $project: {
        statusValue: { $ifNull: ['$status', '$data.status'] },
        userValue: {
          $ifNull: [
            '$userId',
            { $ifNull: ['$user_id', { $ifNull: ['$user', { $ifNull: ['$data.user_id', '$data.userId'] }] }] },
          ],
        },
        courseValue: {
          $ifNull: [
            '$courseId',
            { $ifNull: ['$course_id', { $ifNull: ['$course', { $ifNull: ['$data.course_id', '$data.courseId'] }] }] },
          ],
        },
      },
    },
    {
      $match: {
        courseValue: { $ne: null },
        $or: [
          { statusValue: { $exists: false } },
          { statusValue: null },
          { statusValue: { $in: ACTIVE_ENROLLMENT_STATUSES } },
        ],
      },
    },
    {
      $project: {
        userValue: { $ifNull: ['$userValue._id', '$userValue'] },
      },
    },
    {
      $project: {
        userId: {
          $convert: {
            input: '$userValue',
            to: 'string',
            onError: '',
            onNull: '',
          },
        },
      },
    },
    { $match: { userId: { $ne: '' } } },
    { $group: { _id: '$userId', enrolledCourseCount: { $sum: 1 } } },
  ]);

  return enrollments.filter((entry) => mongoose.isValidObjectId(entry._id));
};

const getWatchTimes = async (studentIds) => {
  if (!studentIds.length) return new Map();

  const totals = await LessonProgress.model.aggregate([
    {
      $project: {
        userValue: {
          $ifNull: [
            '$userId',
            { $ifNull: ['$user_id', { $ifNull: ['$user', { $ifNull: ['$data.user_id', '$data.userId'] }] }] },
          ],
        },
        secondsValue: {
          $ifNull: [
            '$totalWatchSeconds',
            { $ifNull: ['$total_watch_seconds', '$data.totalWatchSeconds'] },
          ],
        },
      },
    },
    { $project: { userValue: { $ifNull: ['$userValue._id', '$userValue'] }, secondsValue: 1 } },
    {
      $project: {
        userId: { $convert: { input: '$userValue', to: 'string', onError: '', onNull: '' } },
        seconds: {
          $convert: { input: '$secondsValue', to: 'double', onError: 0, onNull: 0 },
        },
      },
    },
    { $match: { userId: { $in: studentIds } } },
    { $group: { _id: '$userId', watchTimeSeconds: { $sum: '$seconds' } } },
  ]);

  return new Map(totals.map((entry) => [entry._id, Math.max(0, Math.floor(entry.watchTimeSeconds))]));
};

export const rankLeaderboardRows = (students, enrolledStudents, watchTimes) =>
  students
    .map((student) => {
      const id = String(student._id);
      return {
        id,
        name: student.name,
        xp: Number.isFinite(Number(student.xp)) ? Math.max(0, Number(student.xp)) : 0,
        watchTimeSeconds: watchTimes.get(id) || 0,
        enrolledCourseCount: enrolledStudents.get(id) || 0,
      };
    })
    .sort((a, b) => b.xp - a.xp || b.watchTimeSeconds - a.watchTimeSeconds || a.name.localeCompare(b.name))
    .map((student, index) => ({ ...student, rank: index + 1 }));

export const calculateActivityScore = ({
  xp = 0,
  completedLessons = 0,
  watchTimeSeconds = 0,
  enrolledCount = 0,
  activityCount = 0,
} = {}) => (
  Math.max(0, Number(xp) || 0)
  + Math.max(0, Number(completedLessons) || 0) * 20
  + Math.floor(Math.max(0, Number(watchTimeSeconds) || 0) / 60) * 2
  + Math.max(0, Number(enrolledCount) || 0) * 15
  + Math.max(0, Number(activityCount) || 0) * 5
);

export const rankStudentsByActivity = (students = []) => {
  const scored = students.map((student) => {
    const id = String(student.id || student._id);
    const xp = Number.isFinite(Number(student.xp)) ? Math.max(0, Number(student.xp)) : 0;
    const completedLessons = Math.max(0, Number(student.completedLessons) || 0);
    const watchTimeSeconds = Math.max(0, Number(student.watchTimeSeconds) || 0);
    const enrolledCount = Math.max(0, Number(student.enrolledCount) || 0);
    const activityCount = Math.max(0, Number(student.activityCount) || 0);
    const activityScore = calculateActivityScore({
      xp,
      completedLessons,
      watchTimeSeconds,
      enrolledCount,
      activityCount,
    });
    return {
      id,
      name: String(student.name || 'Student'),
      xp,
      completedLessons,
      watchTimeSeconds,
      enrolledCount,
      activityCount,
      activityScore,
    };
  });

  const active = scored
    .filter((entry) => entry.activityScore > 0)
    .sort((a, b) => (
      b.activityScore - a.activityScore
      || b.xp - a.xp
      || b.completedLessons - a.completedLessons
      || b.watchTimeSeconds - a.watchTimeSeconds
      || a.name.localeCompare(b.name)
    ))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));

  const rankById = new Map(active.map((entry) => [entry.id, entry]));
  return scored.map((entry) => rankById.get(entry.id) || { ...entry, rank: null });
};

export const getAutomatedStudentRank = async (userId, role) => {
  const empty = {
    rank: null,
    activityScore: 0,
    totalRankedStudents: 0,
    totalCohortStudents: 0,
  };
  if (!userId || (role !== 'elite_student' && role !== 'free_student')) {
    return empty;
  }
  if (mongoose.connection.readyState !== 1) {
    return empty;
  }

  const studentModel = role === 'elite_student' ? EliteStudent : FreeStudent;
  const students = await studentModel.find().select('name xp').lean();
  if (!students.length) return empty;

  const studentIds = students.map((s) => String(s._id));
  const studentIdCandidates = [...studentIds, ...students.map((s) => s._id)];
  const [enrollmentRows, progressRows, activityRows] = await Promise.all([
    Enrollment.model.aggregate([
      { $match: { userId: { $in: studentIdCandidates }, status: { $ne: 'cancelled' } } },
      { $group: { _id: { $toString: '$userId' }, count: { $sum: 1 } } },
    ]),
    LessonProgress.model.aggregate([
      { $match: { userId: { $in: studentIdCandidates } } },
      {
        $group: {
          _id: { $toString: '$userId' },
          completedLessons: { $sum: { $cond: ['$isCompleted', 1, 0] } },
          watchTimeSeconds: { $sum: { $ifNull: ['$totalWatchSeconds', 0] } },
        },
      },
    ]),
    ActivityLog.model.aggregate([
      { $match: { $or: [{ userId: { $in: studentIdCandidates } }, { user_id: { $in: studentIdCandidates } }] } },
      { $group: { _id: { $toString: { $ifNull: ['$userId', '$user_id'] } }, count: { $sum: 1 } } },
    ]),
  ]);

  const enrolledMap = new Map(enrollmentRows.map((r) => [String(r._id), r.count]));
  const progressMap = new Map(progressRows.map((r) => [String(r._id), r]));
  const activityMap = new Map(activityRows.map((r) => [String(r._id), r.count]));

  const ranked = rankStudentsByActivity(
    students.map((s) => {
      const id = String(s._id);
      const prog = progressMap.get(id);
      return {
        id,
        name: s.name,
        xp: s.xp || 0,
        completedLessons: prog?.completedLessons || 0,
        watchTimeSeconds: prog?.watchTimeSeconds || 0,
        enrolledCount: enrolledMap.get(id) || 0,
        activityCount: activityMap.get(id) || 0,
      };
    })
  );

  const current = ranked.find((entry) => entry.id === String(userId));
  const totalRankedStudents = ranked.filter((entry) => entry.rank !== null).length;

  return {
    rank: current?.rank ?? null,
    activityScore: current?.activityScore ?? 0,
    totalRankedStudents,
    totalCohortStudents: students.length,
  };
};

export const getLeaderboard = async (req, res) => {
  const role = req.user?.role;
  if (role !== 'elite_student' && role !== 'free_student') {
    return res.status(403).json({ success: false, message: 'Student leaderboard access only.' });
  }

  try {
    const enrollmentRows = await getEnrolledStudentIds();
    const enrolledStudents = new Map(
      enrollmentRows.map(({ _id, enrolledCourseCount }) => [String(_id), enrolledCourseCount])
    );
    const enrolledIds = enrollmentRows.map(({ _id }) => new mongoose.Types.ObjectId(_id));
    const studentModel = role === 'elite_student' ? EliteStudent : FreeStudent;
    const students = enrolledIds.length
      ? await studentModel.find({ _id: { $in: enrolledIds } }).select('name xp').lean()
      : [];
    const studentIds = students.map((student) => String(student._id));
    const watchTimes = await getWatchTimes(studentIds);
    const rankings = rankLeaderboardRows(students, enrolledStudents, watchTimes);

    return res.json({
      success: true,
      data: {
        cohort: role,
        rankings,
        refreshedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Failed to load MongoDB leaderboard:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Could not load the leaderboard from student records.',
    });
  }
};

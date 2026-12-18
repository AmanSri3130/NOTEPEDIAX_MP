import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res) => {
  const { name, email, password, role, phone, targetExam } = req.body;

  try {
    const userExists = await User.findOne({ email, phone });

    if (userExists) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    const targetRole = role === 'elite_student' || role === 'teacher' ? role : 'free_student';
    const user = await User.create({
      name,
      email,
      password,
      role: targetRole,
      phone,
      targetExam,
    });

    if (user) {
      generateToken(res, user._id, user.role);
      res.status(201).json({
        success: true,
        data: {
          _id: user._id,
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
        },
      });
    } else {
      res.status(400).json({ success: false, message: 'Invalid user data' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res) => {
  const { email, phone, password, role } = req.body;
  const allowedRoles = new Set(['free_student', 'elite_student', 'teacher']);
  if (role && !allowedRoles.has(role)) {
    return res.status(400).json({ success: false, message: 'Invalid login tier selected.' });
  }

  try {
    const user = await User.findOne({ email, phone, role });

    if (!user && role) {
      const otherAccount = await User.findOne({ email, phone });
      if (otherAccount && (await User.matchPassword(password, otherAccount.password_hash))) {
        const tierLabel = otherAccount.role === 'elite_student'
          ? 'Elite Tier Student'
          : otherAccount.role === 'free_student'
            ? 'Free Tier Student'
            : 'Teacher';
        return res.status(403).json({
          success: false,
          message: `This account is registered as ${tierLabel}. Please select ${tierLabel} to log in.`,
        });
      }
    }

    if (user && (await User.matchPassword(password, user.password_hash))) {
      const normalizedRole = user.role === 'student' ? 'free_student' : user.role;
      generateToken(res, user._id, normalizedRole);

      res.json({
        success: true,
        data: {
          _id: user._id,
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: normalizedRole,
        },
      });
    } else {
      res.status(401).json({ success: false, message: 'Invalid credentials' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Logout user / clear cookie
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = (req, res) => {
  res.cookie('jwt', '', {
    httpOnly: true,
    expires: new Date(0),
  });
  res.status(200).json({ success: true, message: 'Logged out successfully' });
};

// @desc    Get user profile
// @route   GET /api/auth/profile
// @access  Private
export const getUserProfile = async (req, res) => {
  if (req.user) {
    res.json({
      success: true,
      data: req.user,
    });
  } else {
    res.status(404).json({ success: false, message: 'User not found' });
  }
};

// @desc    Update user profile avatar
// @route   PUT /api/auth/profile/avatar
// @access  Private
export const updateUserAvatar = async (req, res) => {
  try {
    const { avatarUrl = '' } = req.body || {};
    if (avatarUrl) {
      const isValidDataUrl = /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(avatarUrl);
      if (!isValidDataUrl) {
        return res.status(400).json({
          success: false,
          message: 'Unsupported image format. Please upload PNG, JPG, or WebP.',
        });
      }
      if (avatarUrl.length > 2_800_000) {
        return res.status(400).json({
          success: false,
          message: 'Image is too large. Maximum size is 2 MB.',
        });
      }
    }

    req.user.avatarUrl = avatarUrl;
    await req.user.save();

    return res.json({
      success: true,
      data: {
        _id: req.user._id,
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        avatarUrl: req.user.avatarUrl || '',
      },
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

const express = require('express');
const {
  registerUser,
  loginUser,
  doctorLogin,
  adminLogin,
  getCurrentUser,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/authorize');
const { authenticationRateLimiter } = require('../middleware/rateLimiters');

const router = express.Router();

router.post('/register', authenticationRateLimiter, registerUser);
router.post('/login', authenticationRateLimiter, loginUser);
router.post('/doctor-login', authenticationRateLimiter, doctorLogin);
router.post('/doctor/login', authenticationRateLimiter, doctorLogin);
router.post('/admin-login', authenticationRateLimiter, adminLogin);
router.post('/admin/login', authenticationRateLimiter, adminLogin);
router.get('/me', protect, getCurrentUser);
router.post('/forgot-password', authenticationRateLimiter, forgotPassword);
router.post('/reset-password', authenticationRateLimiter, resetPassword);

router.get('/admin/check', protect, authorize('admin'), (req, res) => {
  res.json({ success: true, message: 'Admin route access verified.' });
});

module.exports = router;

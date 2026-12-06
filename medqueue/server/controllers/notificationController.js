const crypto = require('crypto');
const mongoose = require('mongoose');

const Notification = require('../models/Notification');
const User = require('../models/User');
const { emitUnreadCount, notifyUser } = require('../services/notificationService');

const isDatabaseReady = () => mongoose.connection.readyState === 1;
const getIdentity = (req) => {
  const { id, role } = req.user || {};
  return mongoose.isValidObjectId(id) && ['patient', 'doctor', 'admin'].includes(role)
    ? { userId: id, userRole: role }
    : null;
};
const identityFilter = ({ userId, userRole }) => userRole === 'patient'
  ? { userId, $or: [{ userRole: 'patient' }, { userRole: { $exists: false } }] }
  : { userId, userRole };
const databaseUnavailable = (res) => res.status(503).json({
  success: false,
  message: 'Notifications require a configured MongoDB database.',
});
const parsePagination = (query) => {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 20 : Number(query.limit);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 50) return null;
  return { page, limit };
};
const reportError = (operation, error) => {
  console.error(`[notifications] ${operation} failed (${error.name || 'Error'}).`);
};

const listNotifications = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const identity = getIdentity(req);
  if (!identity) return res.status(401).json({ success: false, message: 'A database-backed account is required.' });
  const pagination = parsePagination(req.query);
  if (!pagination) return res.status(400).json({ success: false, message: 'Page must be positive and limit must be between 1 and 50.' });
  if (req.query.unread !== undefined && !['true', 'false'].includes(req.query.unread)) {
    return res.status(400).json({ success: false, message: 'Unread filter must be true or false.' });
  }

  const filter = identityFilter(identity);
  if (req.query.unread === 'true') filter.isRead = false;
  try {
    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).skip((pagination.page - 1) * pagination.limit).limit(pagination.limit).lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...identityFilter(identity), isRead: false }),
    ]);
    return res.status(200).json({
      success: true,
      message: notifications.length ? 'Notifications loaded.' : 'No notifications yet.',
      data: { notifications, unreadCount, pagination: { ...pagination, total, pages: Math.ceil(total / pagination.limit) } },
    });
  } catch (error) {
    reportError('list', error);
    return res.status(500).json({ success: false, message: 'Unable to load notifications.' });
  }
};

const getUnreadCount = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const identity = getIdentity(req);
  if (!identity) return res.status(401).json({ success: false, message: 'A database-backed account is required.' });
  try {
    const unreadCount = await Notification.countDocuments({ ...identityFilter(identity), isRead: false });
    return res.status(200).json({ success: true, data: { unreadCount } });
  } catch (error) {
    reportError('unread count', error);
    return res.status(500).json({ success: false, message: 'Unable to load unread notification count.' });
  }
};

const markNotificationRead = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const identity = getIdentity(req);
  if (!identity) return res.status(401).json({ success: false, message: 'A database-backed account is required.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid notification ID.' });

  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...identityFilter(identity) },
      { $set: { isRead: true } },
      { new: true, runValidators: true }
    ).lean();
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found.' });
    const io = req.app.get('io');
    await emitUnreadCount(io, identity.userId, identity.userRole);
    return res.status(200).json({ success: true, message: 'Notification marked as read.', data: { notification } });
  } catch (error) {
    reportError('mark read', error);
    return res.status(500).json({ success: false, message: 'Unable to update notification.' });
  }
};

const markAllNotificationsRead = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const identity = getIdentity(req);
  if (!identity) return res.status(401).json({ success: false, message: 'A database-backed account is required.' });
  try {
    const result = await Notification.updateMany({ ...identityFilter(identity), isRead: false }, { $set: { isRead: true } });
    await emitUnreadCount(req.app.get('io'), identity.userId, identity.userRole);
    return res.status(200).json({ success: true, message: 'All notifications marked as read.', data: { modifiedCount: result.modifiedCount } });
  } catch (error) {
    reportError('mark all read', error);
    return res.status(500).json({ success: false, message: 'Unable to update notifications.' });
  }
};

const deleteNotification = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const identity = getIdentity(req);
  if (!identity) return res.status(401).json({ success: false, message: 'A database-backed account is required.' });
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
  try {
    const notification = await Notification.findOneAndDelete({ _id: req.params.id, ...identityFilter(identity) }).lean();
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found.' });
    await emitUnreadCount(req.app.get('io'), identity.userId, identity.userRole);
    return res.status(200).json({ success: true, message: 'Notification deleted.' });
  } catch (error) {
    reportError('delete', error);
    return res.status(500).json({ success: false, message: 'Unable to delete notification.' });
  }
};

const createHospitalAnnouncement = async (req, res) => {
  if (!isDatabaseReady()) return databaseUnavailable(res);
  const identity = getIdentity(req);
  if (!identity || identity.userRole !== 'admin') return res.status(403).json({ success: false, message: 'Admin access is required.' });
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const message = typeof req.body.message === 'string' ? req.body.message.trim() : '';
  if (!title || title.length > 120 || !message || message.length > 2000) {
    return res.status(400).json({ success: false, message: 'Title is required (maximum 120 characters) and message is required (maximum 2000 characters).' });
  }
  const requestKey = req.get('Idempotency-Key');
  if (requestKey !== undefined && (requestKey.length < 8 || requestKey.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(requestKey))) {
    return res.status(400).json({ success: false, message: 'Idempotency-Key must be 8-128 letters, digits, hyphens, or underscores.' });
  }
  try {
    const recipients = await User.find({ isActive: true, role: { $in: ['patient', 'doctor', 'admin'] } }).select('_id role').lean();
    const io = req.app.get('io');
    const announcementId = `${identity.userId}:${requestKey || crypto.randomBytes(16).toString('hex')}`;
    for (const recipient of recipients) {
      await notifyUser(io, {
        userId: recipient._id,
        userRole: recipient.role,
        type: 'hospital-announcement',
        title,
        message,
        dedupeKey: `announcement:${announcementId}:${recipient._id}`,
      });
    }
    return res.status(201).json({ success: true, message: 'Hospital announcement published.', data: { recipientCount: recipients.length } });
  } catch (error) {
    reportError('publish announcement', error);
    return res.status(500).json({ success: false, message: 'Unable to publish hospital announcement.' });
  }
};

module.exports = {
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  createHospitalAnnouncement,
};

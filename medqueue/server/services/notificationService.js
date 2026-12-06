const mongoose = require('mongoose');

const Notification = require('../models/Notification');

const userIdentityFilter = (userId, userRole) => userRole === 'patient'
  ? { userId, $or: [{ userRole: 'patient' }, { userRole: { $exists: false } }] }
  : { userId, userRole };

const createNotification = async (payload, { session } = {}) => {
  const { userId, userRole, title, message, type = 'system', relatedAppointmentId, dedupeKey } = payload;
  if (!mongoose.isValidObjectId(userId) || !['patient', 'doctor', 'admin'].includes(userRole)) {
    throw new TypeError('A valid user and role are required to create a notification.');
  }
  if (!title || !message) throw new TypeError('A notification title and message are required.');

  const options = session ? { session } : {};
  if (dedupeKey) {
    let result;
    try {
      result = await Notification.updateOne(
        { dedupeKey },
        {
          $setOnInsert: {
            userId,
            userRole,
            title,
            message,
            type,
            relatedAppointmentId,
            dedupeKey,
            isRead: false,
          },
        },
        { ...options, upsert: true, runValidators: true }
      );
    } catch (error) {
      if (error.code !== 11000 || session) throw error;
      const notification = await Notification.findOne({ dedupeKey }).lean();
      if (!notification) throw error;
      return { notification, created: false };
    }
    const notification = await Notification.findOne({ dedupeKey }).setOptions(options).lean();
    return { notification, created: result.upsertedCount === 1 };
  }

  const [notification] = await Notification.create([{
    userId,
    userRole,
    title,
    message,
    type,
    relatedAppointmentId,
  }], options);
  return { notification: notification.toObject(), created: true };
};

const emitUnreadCount = async (io, userId, userRole) => {
  if (!io || mongoose.connection.readyState !== 1) return;
  const unreadCount = await Notification.countDocuments({ ...userIdentityFilter(userId, userRole), isRead: false });
  io.to(`user:${userId}`).emit('notification:unread-count', { unreadCount });
};

const deliverNotification = async (io, notification) => {
  if (!io || !notification) return;
  const userId = String(notification.userId);
  const unreadCount = await Notification.countDocuments({
    ...userIdentityFilter(notification.userId, notification.userRole),
    isRead: false,
  });
  io.to(`user:${userId}`).emit('notification:new', { notification, unreadCount });
  io.to(`user:${userId}`).emit('notification:unread-count', { unreadCount });
};

const notifyUser = async (io, payload, options) => {
  const result = await createNotification(payload, options);
  if (result.created && !options?.session) await deliverNotification(io, result.notification);
  return result;
};

module.exports = { createNotification, deliverNotification, emitUnreadCount, notifyUser };

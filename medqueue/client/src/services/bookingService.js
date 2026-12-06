import api from './api';

export const getAvailableDates = (scope) => api.get('/bookings/available-dates', { params: scope });
export const getAvailableSlots = (scope) => api.get('/bookings/available-slots', { params: scope });
export const createBooking = (payload, idempotencyKey) =>
  api.post('/bookings', { ...payload, idempotencyKey }, { headers: { 'Idempotency-Key': idempotencyKey } });
export const getBooking = (id) => api.get(`/bookings/${id}`);
export const getMyBookings = (params = {}) => api.get('/bookings/my-bookings', { params });
export const getBookingPdf = (id) => api.get(`/bookings/${id}/pdf`, { responseType: 'blob' });
export const cancelBooking = (id) => api.patch(`/bookings/${id}/cancel`);
export const getPatientQueueStatus = (id) => api.get(`/bookings/${id}/queue-status`);

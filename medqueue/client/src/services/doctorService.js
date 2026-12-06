import api from './api';

export const getDoctorDashboard = () => api.get('/doctors/dashboard');
export const getDoctorAppointments = (params = {}) => api.get('/doctors/appointments', { params });
export const getDoctorQueue = (params = {}) => api.get('/doctors/queue', { params });
export const updateAppointmentStatus = (id, payload) => api.patch(`/doctors/appointments/${id}/status`, payload);

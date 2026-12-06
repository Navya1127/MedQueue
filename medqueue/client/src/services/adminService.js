import api from './api';

export const getAdminOverview = () => api.get('/admin/overview');
export const getAdminHospitals = () => api.get('/admin/hospitals');
export const createAdminHospital = (payload) => api.post('/admin/hospitals', payload);
export const updateAdminHospital = (id, payload) => api.patch(`/admin/hospitals/${id}`, payload);
export const setAdminHospitalStatus = (id, isActive) => api.patch(`/admin/hospitals/${id}/status`, { isActive });
export const getAdminDoctors = () => api.get('/admin/doctors');
export const createAdminDoctor = (payload) => api.post('/admin/doctors', payload);
export const updateAdminDoctor = (id, payload) => api.patch(`/admin/doctors/${id}`, payload);
export const setAdminDoctorStatus = (id, isActive) => api.patch(`/admin/doctors/${id}/status`, { isActive });
export const configureAdminSlot = (payload) => api.post('/bookings/slots', payload);
export const getAdminPatients = (params = {}) => api.get('/admin/patients', { params });
export const setAdminPatientStatus = (id, isActive) => api.patch(`/admin/patients/${id}/status`, { isActive });
export const getAdminAppointments = (params) => api.get('/admin/appointments', { params });
export const cancelAdminAppointment = (id) => api.patch(`/admin/appointments/${id}/cancel`);
export const getAdminReports = (date) => api.get('/admin/reports', { params: { date } });

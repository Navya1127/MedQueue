import api from './api';

export const getPatientDashboard = () => api.get('/patients/dashboard');
export const getPatientProfile = () => api.get('/users/profile');
export const updatePatientProfile = (payload) => api.patch('/users/profile', payload);

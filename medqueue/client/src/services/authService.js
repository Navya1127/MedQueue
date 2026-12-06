import api from './api';

export const register = (data) => api.post('/auth/register', data);
export const login = (data) => api.post('/auth/login', data);
export const doctorLogin = (data) => api.post('/auth/doctor/login', data);
export const adminLogin = (data) => api.post('/auth/admin/login', data);
export const loginDoctor = doctorLogin;
export const loginAdmin = adminLogin;
export const sendOTP = (phone) => api.post('/auth/send-otp', { phone });
export const verifyOTP = (data) => api.post('/auth/verify-otp', data);
export const googleAuth = (data) => api.post('/auth/google', data);
export const forgotPassword = (data) => api.post('/auth/forgot-password', data);
export const resetPassword = (data) => api.post('/auth/reset-password', data);
export const getMe = () => api.get('/auth/me');

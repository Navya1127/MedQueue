import api from './api';

export const getHospitals = async (filters = {}) => api.get('/hospitals', { params: filters });
export const searchHospitals = async (filters = {}) => api.get('/hospitals/search', { params: filters });
export const getHospital = async (id) => api.get(`/hospitals/${id}`);
export const getHospitalDepartments = async (id) => api.get(`/hospitals/${id}/departments`);
export const getHospitalDoctors = async (id, department) =>
  api.get(`/hospitals/${id}/doctors`, { params: department ? { department } : {} });

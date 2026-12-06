import api from './api';

export const getMedicalRecords = (params = {}) => api.get('/medical-records', { params });
export const getMedicalRecord = (id) => api.get(`/medical-records/${id}`);
export const getPrescriptions = (params = {}) => api.get('/prescriptions', { params });
export const getReceipts = (params = {}) => api.get('/receipts', { params });
export const getMedicalRecordDocument = (id) => api.get(`/medical-records/${id}/document`, { responseType: 'blob' });

const express = require('express');
const {
  listHospitals,
  getHospitalById,
  getHospitalDepartments,
  getHospitalDoctors,
} = require('../controllers/hospitalController');

const router = express.Router();

router.get('/', listHospitals);
router.get('/search', listHospitals);
router.get('/:id/departments', getHospitalDepartments);
router.get('/:id/doctors', getHospitalDoctors);
router.get('/:id', getHospitalById);

module.exports = router;

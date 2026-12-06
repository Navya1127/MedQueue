const Hospital = require('../models/Hospital');

const validateHospitalSeed = (hospitals) => {
  if (!Array.isArray(hospitals) || hospitals.length !== 7) {
    throw new Error('Hospital seed data must contain exactly seven hospitals from the MedQueue requirements document.');
  }

  const slugs = new Set();
  hospitals.forEach((hospital, index) => {
    const requiredFields = ['slug', 'name', 'city', 'district'];
    const missingFields = requiredFields.filter((field) => !String(hospital[field] || '').trim());
    if (missingFields.length) {
      throw new Error(`Hospital record ${index + 1} is missing: ${missingFields.join(', ')}.`);
    }
    if (!Array.isArray(hospital.departments) || hospital.departments.length === 0) {
      throw new Error(`Hospital record ${index + 1} must include its departments from the requirements document.`);
    }

    const slug = hospital.slug.trim().toLowerCase();
    if (slugs.has(slug)) throw new Error(`Duplicate hospital slug: ${slug}.`);
    slugs.add(slug);
  });
};

const seedHospitals = async (hospitals) => {
  validateHospitalSeed(hospitals);

  for (const hospital of hospitals) {
    const { slug, name, city, district, state, address, departments, description, imageUrl } = hospital;
    await Hospital.updateOne(
      { slug: slug.trim().toLowerCase() },
      {
        $set: {
          slug: slug.trim().toLowerCase(),
          name: name.trim(),
          city: city.trim(),
          district: district.trim(),
          ...(state ? { state: state.trim() } : {}),
          ...(address ? { address: address.trim() } : {}),
          departments: departments.map((department) => String(department).trim()).filter(Boolean),
          ...(description ? { description: description.trim() } : {}),
          ...(imageUrl ? { imageUrl: imageUrl.trim() } : {}),
          isActive: true,
        },
      },
      { upsert: true, runValidators: true }
    );
  }

  return { count: hospitals.length };
};

module.exports = { seedHospitals, validateHospitalSeed };

import { useCallback, useMemo, useState } from 'react';

import { CareSelectionContext } from './careSelectionContext';

const STORAGE_KEY = 'medqueue_care_selection';
const readSelection = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

export function CareSelectionProvider({ children }) {
  const [selection, setSelection] = useState(readSelection);

  const save = useCallback((nextSelection) => {
    setSelection(nextSelection);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSelection));
  }, []);

  const selectHospital = useCallback((hospital) => save({ hospital, department: '', doctor: null }), [save]);
  const ensureHospital = useCallback((hospital) => {
    setSelection((current) => {
      if (current.hospital?._id === hospital._id) return current;
      const next = { hospital, department: '', doctor: null };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const selectDepartment = useCallback((department) => {
    setSelection((current) => {
      const next = { ...current, department, doctor: null };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const selectDoctor = useCallback((doctor) => {
    setSelection((current) => {
      const next = { ...current, doctor };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const clearSelection = useCallback(() => save({}), [save]);

  const value = useMemo(
    () => ({ selection, selectHospital, ensureHospital, selectDepartment, selectDoctor, clearSelection }),
    [selection, selectHospital, ensureHospital, selectDepartment, selectDoctor, clearSelection]
  );

  return <CareSelectionContext.Provider value={value}>{children}</CareSelectionContext.Provider>;
}

import { useContext } from 'react';

import { CareSelectionContext } from './careSelectionContext';

export const useCareSelection = () => useContext(CareSelectionContext);

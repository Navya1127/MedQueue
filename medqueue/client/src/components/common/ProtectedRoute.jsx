import { Navigate, useLocation } from 'react-router-dom';

import { useAuth } from '../../contexts/useAuth';

export default function ProtectedRoute({ children, allowedRoles = [], redirectPath = '/login', requireAuth = true }) {
  const { user, doctor, loading } = useAuth();
  const currentUser = user || doctor;
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-soft text-slate-500">
        Loading your secure workspace...
      </div>
    );
  }

  if (requireAuth && !currentUser) {
    return <Navigate to={redirectPath} replace state={{ from: location }} />;
  }

  if (allowedRoles.length > 0 && (!currentUser || !allowedRoles.includes(currentUser.role))) {
    return <Navigate to="/" replace state={{ from: location }} />;
  }

  return children;
}

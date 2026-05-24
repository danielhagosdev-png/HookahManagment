import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Wrap any route that requires authentication. Optionally restrict by role.
 *   <ProtectedRoute role="manager">…</ProtectedRoute>
 */
export default function ProtectedRoute({ role, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  // Admin satisfies any 'manager' requirement. Other roles need exact match.
  if (role) {
    const ok = user.role === role || (user.role === 'admin' && role === 'manager');
    if (!ok) return <Navigate to="/staff/tables" replace />;
  }
  return children;
}

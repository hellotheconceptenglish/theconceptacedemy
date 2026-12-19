import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProtectedRoute({ role = 'student', children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="w-full px-5 sm:px-8 lg:px-12 py-16 space-y-4">
        <div className="skeleton h-10 w-64 rounded" />
        <div className="skeleton h-40 w-full rounded-lg" />
        <div className="skeleton h-40 w-full rounded-lg" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} replace />;
  }

  if (role === 'admin' && user.role !== 'admin') {
    return <Navigate to="/student" replace />;
  }

  return children;
}

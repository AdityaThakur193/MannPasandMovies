import PropTypes from 'prop-types';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const { openAuthModal } = useUI();

  if (loading) {
    return <div className="loading-screen">Loading...</div>;
  }

  // Stay on the page, so it opens as soon as the visitor has logged in
  if (!isAuthenticated) {
    return (
      <div className="empty-state">
        <h1>Log in to see this page</h1>
        <p>Your watchlist, recommendations and profile need an account.</p>
        <button className="browse-btn" onClick={() => openAuthModal('login')}>Login</button>
      </div>
    );
  }

  return children;
};

ProtectedRoute.propTypes = {
  children: PropTypes.node.isRequired,
};

export default ProtectedRoute;

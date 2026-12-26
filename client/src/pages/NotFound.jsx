import { Link } from 'react-router-dom';

const NotFound = () => (
  <div className="empty-state">
    <h1>Page not found</h1>
    <p>The page you’re looking for doesn’t exist.</p>
    <Link to="/" className="browse-btn">Back to Home</Link>
  </div>
);

export default NotFound;

import { Star, Edit2, Trash2, Camera, X } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { getUserReviews, deleteReview, updateReview } from '../services/movieService';
import { deleteAccount } from '../services/authService';
import { resizeAvatar } from '../utils/image';
import StarRating from '../components/StarRating';
import { Link, useNavigate } from 'react-router-dom';
import '../styles/Profile.css';

// Helper to derive a single avatar letter from name/email
const getAvatarLetter = (nameOrEmail) => {
  if (!nameOrEmail) return 'A';
  const source = String(nameOrEmail);
  if (source.includes('@')) {
    return source.split('@')[0].slice(0, 1).toUpperCase();
  }
  return source.slice(0, 1).toUpperCase();
};

const Profile = () => {
  const navigate = useNavigate();
  const { user, updateUser, logout } = useAuth();
  const [reviews, setReviews] = useState([]);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [deletePassword, setDeletePassword] = useState('');
  const [editingReview, setEditingReview] = useState(null);
  const [reviewSort, setReviewSort] = useState('newest');
  const fileInputRef = useRef(null);
  const reviewsRef = useRef(null);

  useEffect(() => {
    loadReviews();
  }, [user]);

  useEffect(() => {
    // Apply saved theme from localStorage
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      document.body.classList.remove('dark-mode');
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
      document.body.classList.add('dark-mode');
    }
  }, []);

  const loadReviews = async () => {
    try {
      const data = await getUserReviews();
      setReviews(data);
    } catch (error) {
      console.error('Error loading reviews:', error);
    }
  };

  // Closes the form and drops anything that was not saved
  const stopEditing = (saved = user) => {
    setEditing(false);
    setAvatar(saved?.avatar || '');
    setFormData({
      name: saved?.name || '',
      email: saved?.email || '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
  };

  const handleDeleteAccount = async (e) => {
    e.preventDefault();
    if (!window.confirm('Delete your account, watchlist, likes and reviews? This cannot be undone.')) return;

    try {
      await deleteAccount(deletePassword);
      logout();
      navigate('/');
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to delete account');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    // Validate password change if provided
    if (formData.newPassword) {
      if (formData.newPassword !== formData.confirmPassword) {
        setMessage('New passwords do not match');
        setLoading(false);
        return;
      }
    }

    const updateData = {
      name: formData.name,
      avatar,
    };
    if (formData.email !== user?.email) updateData.email = formData.email;
    if (formData.newPassword) updateData.newPassword = formData.newPassword;
    if (formData.currentPassword) updateData.currentPassword = formData.currentPassword;

    try {
      const result = await updateUser(updateData);
      if (!result.success) {
        setMessage(result.error || 'Failed to update profile');
        setLoading(false);
        return;
      }

      setMessage('Profile updated successfully!');
      stopEditing(result.user);
    } catch (error) {
      setMessage(error.response?.data?.message || 'Failed to update profile');
    }
    
    setLoading(false);
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // lets the same file be picked again
    if (!file) return;
    try {
      setAvatar(await resizeAvatar(file));
    } catch {
      setMessage('That file could not be read as an image. Try a JPG or PNG.');
    }
  };

  const handleDeleteAvatar = () => {
    if (window.confirm('Are you sure you want to delete your profile picture?')) {
      setAvatar('');
    }
  };

  const handleDeleteReview = async (reviewId) => {
    if (!window.confirm('Are you sure you want to delete this review?')) return;
    
    try {
      await deleteReview(reviewId);
      setReviews(reviews.filter(r => r._id !== reviewId));
      setMessage('Review deleted successfully');
    } catch (error) {
      setMessage('Failed to delete review');
    }
  };

  const handleEditReview = (review) => {
    setEditingReview({ ...review });
  };

  const handleSaveReview = async () => {
    try {
      await updateReview(editingReview._id, {
        review: editingReview.review,
        rating: editingReview.rating,
      });
      setReviews(reviews.map(r => r._id === editingReview._id ? editingReview : r));
      setEditingReview(null);
      setMessage('Review updated successfully');
    } catch (error) {
      setMessage('Failed to update review');
    }
  };

  const getSortedReviews = () => {
    const sorted = [...reviews];
    switch(reviewSort) {
      case 'newest':
        return sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      case 'oldest':
        return sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      case 'highest':
        return sorted.sort((a, b) => b.rating - a.rating);
      case 'lowest':
        return sorted.sort((a, b) => a.rating - b.rating);
      default:
        return sorted;
    }
  };

  const scrollToReviews = () => {
    reviewsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="profile-page">
      <div className="profile-container">
        <div className="profile-header">
          <div className="profile-avatar-wrapper">
            <div className="profile-avatar" aria-label="Profile avatar">
              {avatar && (avatar.startsWith('data:') || avatar.startsWith('http')) ? (
                <img src={avatar} alt={user?.name || user?.email || 'User'} />
              ) : (
                <span className="profile-avatar-letter">
                  {avatar || getAvatarLetter(user?.name || user?.email)}
                </span>
              )}
            </div>
            {editing && (
              <>
                <button
                  className="avatar-upload-btn"
                  onClick={() => fileInputRef.current?.click()}
                  type="button"
                  aria-label="Upload avatar"
                >
                  <Camera size={20} strokeWidth={2.4} />
                </button>
                {avatar && (
                  <button
                    className="avatar-delete-btn"
                    onClick={handleDeleteAvatar}
                    type="button"
                    aria-label="Delete avatar"
                    title="Delete profile picture"
                  >
                    <X size={20} strokeWidth={2.4} />
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  style={{ display: 'none' }}
                />
              </>
            )}
          </div>
          <h1>{user?.name}</h1>
          <p>{user?.email}</p>
          <div className="profile-meta">
            <span className="joined">Joined {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : '-'}</span>
          </div>
        </div>

        <div className="profile-section">
          <div className="section-header">
            <h2>Account</h2>
            <button
              className="edit-btn"
              onClick={() => (editing ? stopEditing() : setEditing(true))}
            >
              {editing ? 'Cancel' : 'Edit'}
            </button>
            <button
              className="edit-btn"
              onClick={scrollToReviews}
              type="button"
            >
              Jump to Reviews
            </button>
          </div>

          {message && (
            <div className={`message ${message.includes('success') || message.includes('cleared') ? 'success' : 'error'}`} role="status">
              {message}
            </div>
          )}

          {editing ? (
            <form onSubmit={handleSubmit} className="profile-form form-grid">
              <div className="card">
                <h3 className="card-title">Personal Info</h3>
                <div className="form-group">
                  <label htmlFor="profile-name">Name</label>
                  <input
                    id="profile-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="profile-email">Email</label>
                  <input
                    id="profile-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                  />
                </div>
                <p className="muted">Your avatar appears in the navbar.</p>
              </div>

              <div className="card">
                <h3 className="card-title">Security</h3>
                <div className="password-section">
                  <div className="form-group">
                    <label htmlFor="current-password">Current Password</label>
                    <input
                      id="current-password"
                      autoComplete="current-password"
                      type="password"
                      value={formData.currentPassword}
                      onChange={(e) => setFormData({ ...formData, currentPassword: e.target.value })}
                      placeholder="Enter current password"
                    />
                    <p className="muted">Needed to change your email or password. Leave empty if you only sign in with Google.</p>
                  </div>
                  <div className="form-group">
                    <label htmlFor="new-password">New Password</label>
                    <input
                      id="new-password"
                      autoComplete="new-password"
                      type="password"
                      value={formData.newPassword}
                      onChange={(e) => setFormData({ ...formData, newPassword: e.target.value })}
                      placeholder="Enter new password"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="confirm-password">Confirm New Password</label>
                    <input
                      id="confirm-password"
                      autoComplete="new-password"
                      type="password"
                      value={formData.confirmPassword}
                      onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                      placeholder="Confirm new password"
                    />
                  </div>
                </div>
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => stopEditing()}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="profile-grid">
              <div className="card">
                <h3 className="card-title">Personal Info</h3>
                <div className="profile-info">
                  <div className="info-item">
                    <strong>Name</strong>
                    <span>{user?.name}</span>
                  </div>
                  <div className="info-item">
                    <strong>Email</strong>
                    <span>{user?.email}</span>
                  </div>
                </div>
              </div>
              <div className="card">
                <h3 className="card-title">Security</h3>
                <p className="muted">Use Edit to change your password.</p>
              </div>
            </div>
          )}
        </div>

        <div className="profile-section" ref={reviewsRef} id="reviews-section">
          <div className="section-header">
            <h2>My Reviews ({reviews.length})</h2>
            <select
              className="review-sort-select"
              aria-label="Sort reviews"
              value={reviewSort}
              onChange={(e) => setReviewSort(e.target.value)}
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="highest">Highest Rated</option>
              <option value="lowest">Lowest Rated</option>
            </select>
            <button className="edit-btn" type="button" onClick={scrollToTop}>Back to Top</button>
          </div>
          <div className="reviews-list">
            {getSortedReviews().map((review) => (
              <div key={review._id} className="review-item">
                {editingReview && editingReview._id === review._id ? (
                  <div className="review-edit-form">
                    <div className="review-header">
                      <strong>{review.movieTitle}</strong>
                      <StarRating
                        rating={editingReview.rating}
                        onChange={(rating) => setEditingReview({ ...editingReview, rating })}
                      />
                    </div>
                    <textarea
                      aria-label="Your review"
                      value={editingReview.review}
                      onChange={(e) => setEditingReview({ ...editingReview, review: e.target.value })}
                      className="review-textarea"
                      rows="4"
                    />
                    <div className="review-actions">
                      <button onClick={handleSaveReview} className="save-review-btn">Save</button>
                      <button onClick={() => setEditingReview(null)} className="cancel-review-btn">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Link className="review-content" to={`/movie/${review.movieId}`}>
                      <div className="review-header">
                        <strong>{review.movieTitle}</strong>
                        <div className="review-rating">
                          {Array.from({ length: review.rating }).map((_, idx) => (
                            <Star key={idx} size={16} strokeWidth={2.4} aria-hidden="true" />
                          ))}
                        </div>
                      </div>
                      <p>{review.review}</p>
                      <small>{new Date(review.createdAt).toLocaleDateString()}</small>
                    </Link>
                    <div className="review-item-actions">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleEditReview(review);
                        }}
                        className="icon-btn edit-btn"
                        aria-label="Edit review"
                      >
                        <Edit2 size={16} strokeWidth={2.4} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteReview(review._id);
                        }}
                        className="icon-btn delete-btn"
                        aria-label="Delete review"
                      >
                        <Trash2 size={16} strokeWidth={2.4} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
            {reviews.length === 0 && (
              <p className="no-reviews">You haven't written any reviews yet.</p>
            )}
          </div>
        </div>

        <div className="profile-section">
          <div className="section-header">
            <h2>Delete Account</h2>
          </div>
          <form onSubmit={handleDeleteAccount} className="profile-form">
            <p className="muted">
              This permanently removes your account, watchlist, likes and reviews.
            </p>
            <div className="form-group">
              <label htmlFor="delete-password">Password</label>
              <input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Leave empty if you only sign in with Google"
              />
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-danger">Delete Account</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Profile;

import PropTypes from 'prop-types';
import StarRating from './StarRating';

const ReviewForm = ({ reviewForm, setReviewForm, onSubmit, onCancel, isEditing }) => {
  return (
    <form className="review-form" onSubmit={onSubmit}>
      <div className="form-group">
        <span className="field-label">Rating</span>
        <StarRating
          rating={reviewForm.rating}
          onChange={(rating) => setReviewForm({ ...reviewForm, rating })}
        />
      </div>
      <div className="form-group">
        <label htmlFor="review-text">Your Review</label>
        <textarea
          id="review-text"
          value={reviewForm.review}
          onChange={(e) => setReviewForm({ ...reviewForm, review: e.target.value })}
          required
          rows="4"
          placeholder="Share your thoughts about this movie..."
        />
      </div>
      <div className="form-actions">
        <button type="submit" className="submit-btn">
          {isEditing ? 'Update Review' : 'Submit Review'}
        </button>
        <button type="button" className="cancel-btn" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};

ReviewForm.propTypes = {
  reviewForm: PropTypes.shape({
    rating: PropTypes.number.isRequired,
    review: PropTypes.string.isRequired,
  }).isRequired,
  setReviewForm: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  isEditing: PropTypes.bool.isRequired,
};

export default ReviewForm;

import PropTypes from 'prop-types';
import { Star } from 'lucide-react';

const StarRating = ({ rating, onChange }) => (
  <div className="star-rating" role="group" aria-label="Rating">
    {[1, 2, 3, 4, 5].map((star) => (
      <button
        key={star}
        type="button"
        className="star-btn"
        onClick={() => onChange(star)}
        aria-label={`${star} star${star > 1 ? 's' : ''}`}
        aria-pressed={rating === star}
      >
        <Star size={20} strokeWidth={2.4} aria-hidden="true" className={`star ${rating >= star ? 'active' : ''}`} />
      </button>
    ))}
  </div>
);

StarRating.propTypes = {
  rating: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default StarRating;

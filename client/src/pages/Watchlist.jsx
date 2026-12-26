import { Bookmark, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useMovie } from '../context/MovieContext';
import { useNavigate } from 'react-router-dom';
import { getMovieDetails, TMDB_IMAGE_BASE } from '../services/tmdbService';
import LoadingSpinner from '../components/LoadingSpinner';
import '../styles/Watchlist.css';

const Watchlist = () => {
  const navigate = useNavigate();
  const { watchlist, loading, toggleWatchlist } = useMovie();
  const [details, setDetails] = useState({}); // movie details by ID

  // Older lists can hold the same movie twice
  const saved = Array.from(new Map(watchlist.map((movie) => [movie.movieId, movie])).values());
  const missing = saved.filter((movie) => !details[movie.movieId]);

  useEffect(() => {
    if (missing.length === 0) return;
    // If TMDB cannot be reached, still list the movie with what was saved
    Promise.all(missing.map((movie) => getMovieDetails(movie.movieId)
      .catch(() => ({ id: movie.movieId, title: movie.title, poster_path: movie.poster }))))
      .then((loaded) => setDetails((prev) => ({
        ...prev,
        ...Object.fromEntries(loaded.map((movie) => [movie.id, movie])),
      })));
  }, [watchlist]);

  const handleRemove = async (movie) => {
    const result = await toggleWatchlist({ movieId: movie.id, title: movie.title, poster: movie.poster_path });
    if (result?.error) alert(result.error);
  };

  if (loading || missing.length > 0) {
    return <LoadingSpinner message="Loading watchlist..." fullScreen />;
  }

  return (
    <div className="watchlist-page">
      <div className="page-header">
        <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bookmark size={22} strokeWidth={2.4} aria-hidden="true" /> My Watchlist
        </h1>
        <p>{saved.length} {saved.length === 1 ? 'movie' : 'movies'} in your watchlist</p>
      </div>

      {saved.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Bookmark size={34} strokeWidth={2.4} aria-hidden="true" /></div>
          <h2>Your watchlist is empty</h2>
          <p>Start adding movies you want to watch!</p>
          <button onClick={() => navigate('/')} className="browse-btn">
            Browse Movies
          </button>
        </div>
      ) : (
        <div className="watchlist-grid">
          {saved.map(({ movieId }) => details[movieId]).map((movie) => (
            <div key={movie.id} className="watchlist-card">
              <div 
                className="watchlist-poster"
                onClick={() => navigate(`/movie/${movie.id}`)}
              >
                <img
                  src={movie.poster_path ? `${TMDB_IMAGE_BASE}${movie.poster_path}` : '/placeholder.svg'}
                  alt={movie.title}
                />
                <div className="watchlist-overlay">
                  <button className="view-btn" aria-label={`View details for ${movie.title}`}>View Details</button>
                </div>
              </div>
              <div className="watchlist-info">
                <h3>{movie.title}</h3>
                <div className="watchlist-meta">
                  <span className="rating">
                    <Star size={16} strokeWidth={2.4} aria-hidden="true" /> {movie.vote_average?.toFixed(1) ?? 'N/A'}
                  </span>
                  <span className="year">{movie.release_date?.split('-')[0]}</span>
                </div>
                <p className="overview">{movie.overview?.length > 150 ? `${movie.overview.substring(0, 150)}...` : movie.overview}</p>
                <button 
                  className="remove-btn"
                  onClick={() => handleRemove(movie)}
                >
                  Remove from Watchlist
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Watchlist;

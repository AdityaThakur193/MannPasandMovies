import { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { Lock, Film } from 'lucide-react';
import { getPopularMovies, getTopRatedMovies, searchMovies, getGenres, discoverMovies } from '../services/tmdbService';
import MovieCard from '../components/MovieCard';
import LoadingSpinner from '../components/LoadingSpinner';
import SearchBar from '../components/SearchBar';
import FilterPanel from '../components/FilterPanel';
import Pagination from '../components/Pagination';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { useMovieSearch } from '../hooks/useMovieSearch';
import { useDialog } from '../hooks/useDialog';
import '../styles/Home.css';

const MAX_PAGES = 500; // TMDB limit

const Home = ({ onShowAuthModal }) => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { openAuthModal } = useUI();

  // Movie data states
  const [allMovies, setAllMovies] = useState([]); // Currently displayed movies
  const [editorsChoiceMovies, setEditorsChoiceMovies] = useState([]);
  const [genres, setGenres] = useState([]);

  // Pagination states
  const [totalAvailablePages, setTotalAvailablePages] = useState(1); // Actual total pages from TMDB
  const [totalResults, setTotalResults] = useState(0);

  // The search, filters and page live in the address, so Back, refresh and shared links keep them
  const [params, setParams] = useSearchParams();
  const activeQuery = params.get('q') || '';
  const filterGenre = params.get('genre') || '';
  const filterYear = params.get('year') || '';
  const filterRating = params.get('rating') || '';
  const sortOption = params.get('sort') || 'default';
  const currentPage = Math.min(Math.max(Number.parseInt(params.get('page'), 10) || 1, 1), MAX_PAGES);

  // UI states
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [filterBarOpacity, setFilterBarOpacity] = useState(1);

  const isInitialMount = useRef(true);
  const loginPromptRef = useDialog(() => setShowLoginPrompt(false), showLoginPrompt);

  const triggerAuthModal = onShowAuthModal || openAuthModal;

  const {
    searchQuery,
    setSearchQuery,
    searchHistory,
    showSearchHistory,
    setShowSearchHistory,
    movieSuggestions,
    loadingSuggestions,
    rememberSearch,
  } = useMovieSearch(activeQuery);

  const hasFilters = Boolean(filterGenre || filterYear || filterRating || sortOption !== 'default');

  // Empty values leave the address; typing replaces the entry so Back is not a step per letter
  const updateParams = (changes, options) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    Object.entries(changes).forEach(([key, value]) => {
      if (value) next.set(key, value);
      else next.delete(key);
    });
    return next;
  }, options);

  const setCurrentPage = (page) => {
    const next = typeof page === 'function' ? page(currentPage) : page;
    updateParams({ page: next > 1 ? String(next) : '' });
  };

  // The typing delay can fire after the address has moved on, so compare with the latest search
  const latestQuery = useRef(activeQuery);
  latestQuery.current = activeQuery;

  const search = (query) => {
    const trimmed = query.trim();
    if (trimmed !== latestQuery.current) setParams(trimmed ? { q: trimmed } : {}, { replace: true });
  };

  // TMDB cannot filter a text search, so choosing a filter leaves the search
  const applyFilter = (key) => (value) => {
    setSearchQuery('');
    updateParams({ q: '', page: '', [key]: value === 'default' ? '' : String(value) });
  };

  // Back, Forward and the Home link change the address: keep the search box in step
  useEffect(() => {
    if (searchQuery.trim() !== activeQuery) setSearchQuery(activeQuery);
  }, [activeQuery]);

  // Genres and Editor's Choice load once
  useEffect(() => {
    getGenres().then(setGenres).catch((error) => console.error('Error loading genres:', error));
    getTopRatedMovies()
      .then((data) => setEditorsChoiceMovies(data.results.slice(0, 10)))
      .catch((error) => console.error("Error loading Editor's Choice:", error));
  }, []);

  // Search shortly after typing stops
  useEffect(() => {
    const delaySearch = setTimeout(() => search(searchQuery), 500);
    return () => clearTimeout(delaySearch);
  }, [searchQuery]);

  // Load the movie list for the current search, filters and page
  useEffect(() => {
    let stale = false; // a slower, older request must not replace newer results

    const loadMovies = async () => {
      setLoading(true);
      setLoadFailed(false);
      try {
        let data;
        if (activeQuery) data = await searchMovies(activeQuery, currentPage);
        else if (hasFilters) data = await discoverMovies(getDiscoverFilters(), currentPage);
        else data = await getPopularMovies(currentPage);
        if (stale) return;
        setAllMovies(data.results || []);
        setTotalAvailablePages(Math.min(data.total_pages || 1, MAX_PAGES));
        setTotalResults(data.total_results || 0);
      } catch (error) {
        if (stale) return;
        console.error('Error loading movies:', error);
        setAllMovies([]);
        setTotalAvailablePages(1);
        setLoadFailed(true);
      } finally {
        if (!stale) setLoading(false);
      }
    };

    loadMovies();
    return () => { stale = true; };
  }, [activeQuery, currentPage, filterGenre, filterYear, filterRating, sortOption]);

  // Back to the top when the page changes, but not on the first load
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentPage]);

  // Smooth scroll handler for filter bar opacity
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const fadeStart = 50;
      const fadeEnd = 200;
      
      if (scrollY <= fadeStart) {
        setFilterBarOpacity(1);
      } else if (scrollY >= fadeEnd) {
        setFilterBarOpacity(0);
      } else {
        const opacity = 1 - ((scrollY - fadeStart) / (fadeEnd - fadeStart));
        setFilterBarOpacity(opacity);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const getDiscoverFilters = () => {
    const sortMapping = {
      'title-asc': 'title.asc',
      'title-desc': 'title.desc',
      'year-desc': 'primary_release_date.desc',
      'year-asc': 'primary_release_date.asc',
      'rating-desc': 'vote_average.desc',
      'rating-asc': 'vote_average.asc'
    };
    return { genre: filterGenre, year: filterYear, rating: filterRating, sortBy: sortMapping[sortOption] };
  };

  const handleSearch = (e) => {
    e.preventDefault();
    search(searchQuery);
    rememberSearch(searchQuery);
    setShowSearchHistory(false);
  };

  const handleMovieClick = (movieId) => {
    if (activeQuery) rememberSearch(activeQuery);
    navigate(`/movie/${movieId}`);
  };

  const handleShowLoginPrompt = () => {
    setShowLoginPrompt(true);
  };

  const filteredMovies = isAuthenticated ? allMovies : allMovies.slice(0, 6);
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: currentYear - 1900 + 1 }, (_, i) => currentYear - i).map(String);

  return (
    <div className="home-page">
      {showLoginPrompt && (
        <div 
          className="login-prompt-overlay" 
          onClick={() => setShowLoginPrompt(false)}
        >
          <div 
            className="login-prompt-modal" 
            ref={loginPromptRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="login-prompt-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="close-btn" onClick={() => setShowLoginPrompt(false)} aria-label="Close login prompt">×</button>
            <div className="prompt-content">
              <h2 id="login-prompt-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Lock size={20} strokeWidth={2.4} aria-hidden="true" /> Login Required
              </h2>
              <p>With a free account you can:</p>
              <ul className="feature-list">
                {[ 
                  'See full movie lists',
                  'Like and save movies',
                  'Add movies to your watchlist',
                  'Write reviews',
                  'Get personalized recommendations'
                ].map((item) => (
                  <li key={item}>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <button className="login-prompt-btn" onClick={() => {
                setShowLoginPrompt(false);
                triggerAuthModal('login');
              }}>
                Login
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="hero-section">
        <h1>Discover Your Next Favorite Movie</h1>
        {!isAuthenticated && (
          <p className="preview-notice">
            <Film size={18} strokeWidth={2.4} aria-hidden="true" /> Preview Mode - Login to unlock full features
          </p>
        )}
        <SearchBar
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          showSearchHistory={showSearchHistory}
          setShowSearchHistory={setShowSearchHistory}
          movieSuggestions={movieSuggestions}
          searchHistory={searchHistory}
          loadingSuggestions={loadingSuggestions}
          onSearchSubmit={handleSearch}
          onNavigateToMovie={handleMovieClick}
          onSearchQueryTrigger={search}
          isAuthenticated={isAuthenticated}
        />
      </div>

      <FilterPanel
        filterGenre={filterGenre}
        setFilterGenre={applyFilter('genre')}
        filterYear={filterYear}
        setFilterYear={applyFilter('year')}
        filterRating={filterRating}
        setFilterRating={applyFilter('rating')}
        sortOption={sortOption}
        setSortOption={applyFilter('sort')}
        genres={genres}
        years={years}
        filterBarOpacity={filterBarOpacity}
        onClearFilters={() => setParams({})}
      />

      {!searchQuery && !activeQuery && !hasFilters && editorsChoiceMovies.length > 0 && (
        <section className="editors-choice" aria-label="Editor's Choice Movies">
          <h2>Editor's Choice</h2>
          <div className="editors-choice-list" role="list" aria-label="Editor's Choice movie list">
            {(isAuthenticated ? editorsChoiceMovies : editorsChoiceMovies.slice(0, 3)).map((movie, index) => (
              <MovieCard
                key={`editors-${movie.id}-${index}`}
                movie={movie}
                onMovieClick={handleMovieClick}
                onShowLoginPrompt={handleShowLoginPrompt}
                genres={genres}
                index={index}
                isEditorsChoice={true}
              />
            ))}
          </div>
          {!isAuthenticated && (
            <div className="preview-blur-notice">
              <p><Lock size={16} strokeWidth={2.4} aria-hidden="true" /> Login to see all Editor's Choice movies</p>
            </div>
          )}
        </section>
      )}

      <div className="movies-section">
        <h2>{activeQuery ? `Search Results for "${activeQuery}"` : hasFilters ? 'Filtered Movies' : 'Popular Movies'}</h2>
        
        {loading ? (
          <LoadingSpinner message="Loading movies..." />
        ) : (
          <>
            <div className="movies-grid" role="list" aria-label="Movie results list">
              {filteredMovies.map((movie, index) => (
                <MovieCard
                  key={`popular-${movie.id}-${index}`}
                  movie={movie}
                  onMovieClick={handleMovieClick}
                  onShowLoginPrompt={handleShowLoginPrompt}
                  genres={genres}
                  index={index}
                />
              ))}
            </div>

            {filteredMovies.length === 0 && (
              <div className="no-results" role="status">
                <p>{loadFailed
                  ? 'Could not load movies. Check your connection and try again.'
                  : 'No movies found. Try a different search or filter.'}</p>
              </div>
            )}

            {!isAuthenticated && filteredMovies.length > 0 && (
              <div className="login-required-notice">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Lock size={18} strokeWidth={2.4} aria-hidden="true" /> Want to see more?
                </h3>
                <p>Login to unlock unlimited movies, search, filters, and more features!</p>
                <button className="unlock-btn" onClick={() => triggerAuthModal('login')}>
                  Login to Unlock
                </button>
              </div>
            )}

            <Pagination
              currentPage={currentPage}
              setCurrentPage={setCurrentPage}
              totalPages={totalAvailablePages}
            />
            
            {isAuthenticated && totalResults > 0 && (hasFilters || activeQuery) && (
              <div className="filtered-results-info">
                <p>
                  Showing {filteredMovies.length} of {totalResults} {totalResults === 1 ? 'result' : 'results'}
                  {totalAvailablePages > 1 && ` (Page ${currentPage} of ${totalAvailablePages})`}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

Home.propTypes = {
  onShowAuthModal: PropTypes.func,
};

export default Home;

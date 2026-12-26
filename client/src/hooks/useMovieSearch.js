import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { searchMovies } from '../services/tmdbService';
import { getSearchHistory, saveSearchTerm } from '../services/movieService';

export const useMovieSearch = (initialQuery = '') => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchHistory, setSearchHistory] = useState([]);
  const [showSearchHistory, setShowSearchHistory] = useState(false);
  const [movieSuggestions, setMovieSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  // Recent searches belong to the account, so they follow the user and not the browser
  useEffect(() => {
    let stale = false;
    setSearchHistory([]);
    if (user?.id) {
      getSearchHistory()
        .then((history) => { if (!stale) setSearchHistory(history); })
        .catch((error) => console.error('Error loading search history:', error));
    }
    return () => { stale = true; };
  }, [user?.id]);

  // Fetch movie suggestions as user types
  useEffect(() => {
    let stale = false;
    const fetchSuggestions = async () => {
      if (searchQuery.trim().length < 2) {
        setMovieSuggestions([]);
        return;
      }

      setLoadingSuggestions(true);
      try {
        const data = await searchMovies(searchQuery, 1);
        if (!stale) setMovieSuggestions(data.results.slice(0, 5));
      } catch (error) {
        console.error('Error fetching suggestions:', error);
        if (!stale) setMovieSuggestions([]);
      } finally {
        if (!stale) setLoadingSuggestions(false);
      }
    };

    const debounceTimer = setTimeout(fetchSuggestions, 300);
    return () => {
      stale = true;
      clearTimeout(debounceTimer);
    };
  }, [searchQuery]);

  const rememberSearch = (query) => {
    const trimmed = query.trim();
    if (!user || !trimmed) return;
    saveSearchTerm(trimmed)
      .then(setSearchHistory)
      .catch((error) => console.error('Error saving search:', error));
  };

  return {
    searchQuery,
    setSearchQuery,
    searchHistory,
    showSearchHistory,
    setShowSearchHistory,
    movieSuggestions,
    loadingSuggestions,
    rememberSearch,
  };
};

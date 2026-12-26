import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { searchMovies } from '../services/tmdbService';
import { saveSearchTerm } from '../services/movieService';

export const useMovieSearch = (onSearchTriggered) => {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState([]);
  const [showSearchHistory, setShowSearchHistory] = useState(false);
  const [movieSuggestions, setMovieSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  useEffect(() => {
    // Load search history from localStorage
    const history = JSON.parse(localStorage.getItem('searchHistory') || '[]');
    setSearchHistory(history);
  }, []);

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

  const performSearch = (query) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    // Save to search history (both localStorage and backend if authenticated)
    const newHistory = [trimmed, ...searchHistory.filter(q => q !== trimmed)].slice(0, 5);
    setSearchHistory(newHistory);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));

    // Save to backend if user is authenticated
    if (user) {
      // Not awaited: results should not wait for this
      saveSearchTerm(trimmed).catch((error) => {
        console.error('Error saving search to backend:', error);
      });
    }

    if (onSearchTriggered) {
      onSearchTriggered(trimmed);
    }
  };

  return {
    searchQuery,
    setSearchQuery,
    searchHistory,
    setSearchHistory,
    showSearchHistory,
    setShowSearchHistory,
    movieSuggestions,
    loadingSuggestions,
    performSearch,
  };
};

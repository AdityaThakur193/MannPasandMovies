import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { AuthContext, AuthProvider, useAuth } from '../context/AuthContext';
import { UIProvider, useUI } from '../context/UIContext';
import * as authService from '../services/authService';
import Home from '../pages/Home';
import MovieDetails from '../pages/MovieDetails';
import Profile from '../pages/Profile';
import Recommendations from '../pages/Recommendations';
import Watchlist from '../pages/Watchlist';
import ProtectedRoute from '../components/ProtectedRoute';
import Navbar from '../components/Navbar';
import AuthModal from '../components/AuthModal';

const likedMovies = [{ movieId: 9 }];
let lists = {};
vi.mock('../context/MovieContext', () => ({
  useMovie: () => ({
    likedMovies,
    watchlist: [],
    loading: false,
    ...lists,
    isMovieLiked: () => false,
    isInWatchlist: () => false,
    toggleLike: vi.fn(),
    toggleWatchlist: vi.fn(),
  }),
}));

const api = global.mockApi;
const movie = (id, title) => ({ id, title, overview: 'x', release_date: '2020-01-01', vote_average: 7, genre_ids: [] });
const me = { id: 'u1', name: 'Me', email: 'me@example.com', avatar: 'M' };
const auth = (user, extra) => ({
  user, isAuthenticated: !!user, logout: vi.fn(), login: vi.fn(), register: vi.fn(), googleLogin: vi.fn(), updateUser: vi.fn(), ...extra,
});
const show = (ui, value = auth(null), path = '/') => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthContext.Provider value={value}><UIProvider>{ui}</UIProvider></AuthContext.Provider>
  </MemoryRouter>
);

beforeEach(() => {
  lists = {};
  localStorage.getItem.mockReturnValue(null);
  window.scrollTo = vi.fn();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe('Home', () => {
  const searches = () => api.history.get.filter((r) => r.url === '/tmdb/search/movie');

  beforeEach(() => {
    api.onGet('/tmdb/genre/movie/list').reply(200, { genres: [{ id: 28, name: 'Action' }] });
    api.onGet('/tmdb/movie/popular').reply(200, { results: [movie(1, 'Popular One')], total_pages: 900 });
    api.onGet('/tmdb/movie/top_rated').reply(200, { results: [] });
    api.onGet('/tmdb/discover/movie').reply(200, { results: [movie(3, 'Filtered One')], total_pages: 1 });
    api.onGet('/tmdb/search/movie').reply((config) => [200, {
      results: [movie(config.params.page + 100, `Found page ${config.params.page}`)], total_pages: 3, total_results: 60,
    }]);
    api.onGet('/users/search-history').reply(200, { searchHistory: ['inside out'] });
    api.onPost('/users/search-history').reply(200, { searchHistory: ['inception', 'inside out'] });
  });
  const search = async () => {
    await screen.findByText('Popular One');
    fireEvent.change(screen.getByLabelText('Search for movies'), { target: { value: 'inception' } });
    await screen.findByRole('heading', { name: 'Found page 1' }, { timeout: 3000 });
  };

  it('shows search results, and page 2 loads the next ones', async () => {
    show(<Home />, auth(me));
    await search();
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    await screen.findByRole('heading', { name: 'Found page 2' });
  });

  it('saves a search when it is submitted, not on every pause in typing', async () => {
    show(<Home />, auth(me));
    await search();
    expect(api.history.post).toHaveLength(0);
    fireEvent.click(screen.getByLabelText('Search movies'));
    await waitFor(() => expect(api.history.post).toHaveLength(1));
    expect(JSON.parse(api.history.post[0].data)).toEqual({ searchTerm: 'inception' });
  });

  it('keeps the search and page in the address, for Back, refresh and links', async () => {
    const Where = () => <p data-testid="where">{useLocation().search}</p>;
    show(<><Home /><Where /><Link to="/">Go home</Link></>, auth(me), '/?q=inception&page=2');
    await screen.findByRole('heading', { name: 'Found page 2' });
    expect(screen.getByLabelText('Search for movies')).toHaveValue('inception');
    await new Promise((resolve) => { setTimeout(resolve, 700); }); // past the typing delay
    expect(screen.getByTestId('where')).toHaveTextContent('?q=inception&page=2');
    fireEvent.click(screen.getByText('Go home'));
    await screen.findByText('Popular One');
    expect(screen.getByLabelText('Search for movies')).toHaveValue('');
  });

  it('lets a guest clear filters, and keeps a filter chosen right after a search', async () => {
    show(<Home />);
    await search();
    fireEvent.click(screen.getByLabelText(/^Filter movies by genre/));
    fireEvent.click(screen.getByRole('option', { name: 'Action' }));
    await screen.findByRole('heading', { name: 'Filtered One' });
    await new Promise((resolve) => { setTimeout(resolve, 700); });
    expect(screen.getByRole('heading', { name: 'Filtered One' })).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Clear all filters'));
    await screen.findByText('Popular One');
  });

  it('asks TMDB for known, released films when sorting', async () => {
    show(<Home />, auth(null), '/?sort=rating-desc');
    await screen.findByRole('heading', { name: 'Filtered One' });
    fireEvent.click(screen.getByLabelText(/^Sort movies/));
    fireEvent.click(screen.getByRole('option', { name: 'Year (Newest)' }));
    const calls = () => api.history.get.filter((r) => r.url === '/tmdb/discover/movie').map((r) => r.params);
    await waitFor(() => expect(calls()).toHaveLength(2));
    expect(calls()[0]).toMatchObject({ sort_by: 'vote_average.desc', 'vote_count.gte': 300 });
    expect(calls()[1]['primary_release_date.lte']).toBe(new Date().toISOString().slice(0, 10));
  });

  it('uses one request per results page, not five', async () => {
    show(<Home />);
    await search();
    expect(searches()).toHaveLength(2); // suggestions + results
  });

  it('leaves the search when a filter is chosen', async () => {
    show(<Home />);
    await search();
    fireEvent.click(screen.getByLabelText(/^Filter movies by genre/));
    fireEvent.click(screen.getByRole('option', { name: 'Action' }));
    await screen.findByRole('heading', { name: 'Filtered One' });
    expect(screen.getByLabelText('Search for movies')).toHaveValue('');
  });

  it('says when loading failed instead of "No movies found"', async () => {
    api.onGet('/tmdb/movie/popular').reply(500);
    show(<Home />);
    await screen.findByText(/Could not load movies/);
  });
});

describe('Login', () => {
  const at = async (run) => {
    const original = window.location;
    const fake = { href: 'http://localhost/movie/2', reload: vi.fn() };
    Object.defineProperty(window, 'location', { configurable: true, value: fake });
    try { await run(fake); } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original });
    }
  };

  it('keeps the form on a wrong password, and reloads the same page when a session has expired', async () => {
    api.onPost('/auth/login').reply(401, { message: 'Invalid email or password' });
    api.onGet('/auth/me').reply(401);
    await at(async (location) => {
      await expect(authService.login({ email: 'a@b.co', password: 'x' })).rejects.toThrow();
      expect(location.reload).not.toHaveBeenCalled();
      await expect(authService.getCurrentUser()).rejects.toThrow();
      expect(location.reload).toHaveBeenCalledOnce();
      expect(location.href).toBe('http://localhost/movie/2');
    });
  });

  it('uses the Google token from the URL before any older one', async () => {
    const store = { token: 'expired' };
    localStorage.getItem.mockImplementation((k) => store[k] ?? null);
    localStorage.setItem.mockImplementation((k, v) => { store[k] = v; });
    const used = [];
    api.onGet('/auth/me').reply((config) => { used.push(config.headers.Authorization); return [200, { user: me }]; });
    window.history.replaceState({}, '', '/movie/2?token=fresh');
    const Who = () => <p>{useAuth().user?.name || 'nobody'}</p>;
    render(<AuthProvider><Who /></AuthProvider>);
    await screen.findByText('Me');
    expect(used).toEqual(['Bearer fresh']);
    expect(window.location.search).toBe('');
    window.history.replaceState({}, '', '/');
  });
});

describe('Movie page', () => {
  const page = <Routes><Route path="/movie/:id" element={<MovieDetails />} /></Routes>;

  beforeEach(() => {
    api.onGet('/tmdb/movie/2').reply(200, movie(2, 'Inception'));
    api.onGet('/tmdb/movie/2/videos').reply(200, { results: [] });
    api.onGet('/tmdb/movie/2/credits').reply(200, { cast: [] });
    api.onGet('/tmdb/movie/2/similar').reply(200, { results: [movie(5, 'Tenet')] });
    api.onGet('/tmdb/movie/2/watch/providers').reply(200, { results: {} });
  });

  it('offers Edit and Delete only on your own review', async () => {
    api.onGet('/reviews/movie/2').reply(200, { reviews: [
      { _id: 'r1', rating: 4, review: 'mine', user: { _id: 'u1', name: 'Me' } },
      { _id: 'r2', rating: 2, review: 'theirs', user: { _id: 'u2', name: 'Other' } },
    ] });
    show(page, auth(me), '/movie/2');
    const mine = (await screen.findByText('mine')).closest('.review-card');
    expect(within(mine).getByText('Edit')).toBeInTheDocument();
    expect(screen.getAllByText('Edit')).toHaveLength(1);
  });

  it('still shows the movie when reviews fail, with similar movies as links', async () => {
    api.onGet('/reviews/movie/2').reply(500);
    show(page, auth(null), '/movie/2');
    await screen.findByRole('heading', { name: 'Inception' });
    expect(screen.getByRole('link', { name: 'Tenet' })).toHaveAttribute('href', '/movie/5');
  });

  it('opens your own review for editing instead of a second one', async () => {
    api.onGet('/reviews/movie/2').reply(200, { reviews: [{ _id: 'r1', rating: 4, review: 'mine', user: { _id: 'u1', name: 'Me' } }] });
    show(page, auth(me), '/movie/2');
    fireEvent.click(await screen.findByText('Edit Your Review'));
    expect(screen.getByLabelText('Your Review')).toHaveValue('mine');
  });

  it('offers guests the login pop-up', async () => {
    const Modal = () => (useUI().showAuthModal ? <p>login open</p> : null);
    api.onGet('/reviews/movie/2').reply(200, { reviews: [] });
    show(<>{page}<Modal /></>, auth(null), '/movie/2');
    fireEvent.click(await screen.findByText('Like'));
    expect(screen.getByText('login open')).toBeInTheDocument();
  });

  it('tells a missing movie from a failed connection', async () => {
    api.onGet('/tmdb/movie/3').reply(404);
    api.onGet('/tmdb/movie/4').reply(502);
    const { unmount } = show(page, auth(null), '/movie/3');
    await screen.findByText('Movie not found');
    unmount();
    show(page, auth(null), '/movie/4');
    await screen.findByText(/Could not load this movie/);
  });

  it('lets the keyboard reach the star rating', async () => {
    api.onGet('/reviews/movie/2').reply(200, { reviews: [] });
    show(page, auth(me), '/movie/2');
    fireEvent.click(await screen.findByText('Write a Review'));
    fireEvent.click(screen.getByRole('button', { name: '3 stars' }));
    expect(screen.getByRole('button', { name: '3 stars' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Profile', () => {
  beforeEach(() => api.onGet('/reviews/user').reply(200, { reviews: [] }));

  it('keeps other edits when the photo is removed', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const updateUser = vi.fn().mockResolvedValue({ success: true, user: me });
    show(<Profile />, auth({ ...me, avatar: 'data:image/png;base64,x' }, { updateUser }));
    fireEvent.click(screen.getByText('Edit'));
    fireEvent.click(screen.getByLabelText('Delete avatar'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'New Name' } });
    fireEvent.click(screen.getByText('Save Changes'));
    await waitFor(() => expect(updateUser).toHaveBeenCalledWith({ name: 'New Name', avatar: '' }));
    await screen.findByText('Profile updated successfully!');
  });

  it('deletes the account only after confirming', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    api.onDelete('/users/profile').reply(200, {});
    const value = auth(me);
    show(<Profile />, value);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'pw' } });
    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    expect(api.history.delete).toHaveLength(0);
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
    await waitFor(() => expect(value.logout).toHaveBeenCalled());
    expect(JSON.parse(api.history.delete[0].data)).toEqual({ password: 'pw' });
  });
});

it('Recommendations says when there is nothing to suggest', async () => {
  api.onGet('/tmdb/movie/9/similar').reply(200, { results: [] });
  show(<Recommendations />, auth(me));
  await screen.findByText('No suggestions found');
});

describe('Pop-ups and theme', () => {
  it('login: focus moves in, Tab stays inside, Escape closes', () => {
    const onClose = vi.fn();
    show(<AuthModal mode="login" onClose={onClose} onSwitchMode={vi.fn()} />);
    expect(screen.getByLabelText('Email')).toHaveFocus();
    screen.getByText('Sign up').focus();
    fireEvent.keyDown(document.activeElement, { key: 'Tab' });
    expect(screen.getByLabelText('Close')).toHaveFocus();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('logout: Escape closes it', () => {
    show(<Navbar />, auth(me));
    fireEvent.click(screen.getByLabelText('User profile'));
    fireEvent.click(screen.getByText('Logout'));
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement);
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('switches theme', () => {
    show(<Navbar />);
    fireEvent.click(screen.getByLabelText('Switch to light theme'));
    expect(document.body).toHaveClass('light-mode');
    expect(screen.getByLabelText('Switch to dark theme')).toBeInTheDocument();
  });
});

describe('Watchlist', () => {
  it('lists each movie once, even when its details cannot be loaded', async () => {
    lists = { watchlist: [{ movieId: 1, title: 'Saved title' }, { movieId: 1, title: 'Saved title' }, { movieId: 2 }] };
    api.onGet('/tmdb/movie/1').reply(502);
    api.onGet('/tmdb/movie/2').reply(200, movie(2, 'Inception'));
    show(<Watchlist />, auth(me));
    await screen.findByText('Inception');
    expect(screen.getAllByText('Saved title')).toHaveLength(1);
    expect(screen.getByText('2 movies in your watchlist')).toBeInTheDocument();
  });

  it('never says it is empty while still loading', () => {
    lists = { loading: true };
    show(<Watchlist />, auth(me));
    expect(screen.queryByText(/empty/)).toBeNull();
  });

  it('asks a guest to log in and stays on the page', () => {
    show(<ProtectedRoute><p>secret</p></ProtectedRoute>);
    expect(screen.getByText('Log in to see this page')).toBeInTheDocument();
    expect(screen.queryByText('secret')).toBeNull();
  });
});

it('says when Google login failed, and cleans the address', () => {
  window.history.replaceState({}, '', '/?q=dune&auth=failed');
  const Message = () => <p>{useAuth().authError}</p>;
  render(<AuthProvider><Message /></AuthProvider>);
  expect(screen.getByText(/Google login did not finish/)).toBeInTheDocument();
  expect(window.location.search).toBe('?q=dune');
  window.history.replaceState({}, '', '/');
});

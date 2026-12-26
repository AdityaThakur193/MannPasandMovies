import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES = {
  '/': 'MannPasandMovies - Find, save and review movies',
  '/watchlist': 'My Watchlist',
  '/recommendations': 'Recommended For You',
  '/profile': 'Profile',
  '/about': 'About',
  '/contact': 'Contact',
  '/privacy': 'Privacy Policy',
  '/terms': 'Terms of Service',
  '/faq': 'FAQ',
};

/**
 * On every new page: scrolls to the top and sets the browser tab title.
 * A movie page sets its own title once the movie has loaded.
 * Place this inside <Router> but outside <Routes>.
 */
const ScrollToTop = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    if (pathname === '/') document.title = TITLES['/'];
    else if (!pathname.startsWith('/movie/')) document.title = `${TITLES[pathname] || 'Page not found'} | MannPasandMovies`;
  }, [pathname]);

  return null;
};

export default ScrollToTop;

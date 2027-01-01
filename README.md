<div align="center">
  <img src="./client/public/logo.png" alt="MannPasandMovies logo" width="140" />

  # MannPasandMovies

  Find movies, keep a watchlist, and review what you have watched.

  **[Live site](https://mann-pasand-movies.vercel.app)** · **[Setup guide](./SETUP.md)** · **[Contributing](./CONTRIBUTING.md)** · **[Report a bug](https://github.com/AdityaThakur193/MannPasandMovies/issues)**
</div>

<a href="./docs/media/demo.mp4"><img src="./docs/media/demo.webp" alt="A 15-second film of the app: searching for a movie, saving it, rating it and seeing where to watch it" width="100%" /></a>

<p align="center">
  <a href="./docs/media/reel.mp4"><img src="./docs/media/reel.webp" alt="A short vertical reel of the app" width="280" /></a><br />
  <sub>Click the film for the full-size video, or the reel to hear it with sound.</sub>
</p>

MannPasandMovies (मनपसंद, "favourite") is a full-stack MERN app: a React front end, an Express API and a MongoDB database. Movie data comes from [The Movie Database (TMDB)](https://www.themoviedb.org/).

## What it does

**Without an account**
- Search for movies, with suggestions as you type.
- Filter by genre, year and rating, and sort the results. Guests see the first 6 movies on each page.
- Share or bookmark a search: it stays in the address, and Back returns to it.
- Open any movie for its trailer, cast, similar movies and reviews, and where to stream, rent or buy it in your country.

**With an account** (email and password, or Google)
- See full lists, like movies and keep a watchlist.
- Write, edit and delete your own reviews, one per movie.
- Get recommendations based on movies you have liked.
- See your stats, edit your profile and photo, or delete your account and its data.

The site has dark and light themes, and works on phones.

| Movie page | Where to watch | Watchlist | Your stats |
| :---: | :---: | :---: | :---: |
| ![Movie page with like and watchlist buttons](./docs/media/screen-movie.webp) | ![Where to stream, rent or buy a movie in India](./docs/media/screen-where-to-watch.webp) | ![Watchlist with eight movies](./docs/media/screen-watchlist.webp) | ![Stats: 18 likes, 8 saved, 9 reviews, 4.4 average](./docs/media/screen-stats.webp) |

The person in the film and screenshots, Mira, is made up, and so are the other reviewers. The app and the movie data are real.

## Built with

| Part | Tools |
| :--- | :--- |
| Front end | React 18, Vite 7, React Router 7, Axios, Lucide icons, plain CSS |
| API | Node.js, Express 4, Mongoose 9, Passport (Google login), JSON Web Tokens |
| Database | MongoDB |
| Tests | Jest, Supertest and an in-memory MongoDB for the API; Vitest and React Testing Library for the front end |
| Hosting | Vercel (front end) and Render (API) |

## How it works

```mermaid
flowchart LR
    Browser["React app (Vercel)"] -->|"/api requests"| API["Express API (Render)"]
    API --> DB[("MongoDB")]
    API -->|"adds the API key"| TMDB["TMDB API"]
    Browser -->|"posters and photos"| Images["TMDB images"]
    Browser -.->|"Google login"| API
```

- **The TMDB key stays on the server.** The browser asks `/api/tmdb/...`, and the server adds the key. Only a short list of movie paths is allowed. See [tmdbController.js](./server/controllers/tmdbController.js).
- **Login** uses a token that lasts 30 days, kept in the browser's `localStorage`. Changing your password signs out your other sessions. See [auth.js](./server/middleware/auth.js).
- **Passwords** are hashed with bcrypt. Changing your email or password needs the current password.
- **Google login** joins an existing account with the same email. The old password then stops working, because Google has proved who owns the email. A one-time cookie ties each Google login to the browser that started it. See [googleUser.js](./server/config/googleUser.js) and [auth.js](./server/routes/auth.js).
- **The watchlist has no duplicates.** One database update adds a movie only if it is not there yet. See [movieController.js](./server/controllers/movieController.js).
- **Rate limits** apply to login, registration, profile changes and TMDB requests. See [rateLimit.js](./server/middleware/rateLimit.js).

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22.12 or newer, a MongoDB database (a free [Atlas](https://www.mongodb.com/cloud/atlas) cluster works) and a free [TMDB API key](https://www.themoviedb.org/settings/api).

1. Get the code and install everything:

   ```bash
   git clone https://github.com/AdityaThakur193/MannPasandMovies.git
   cd MannPasandMovies
   npm run install-all
   ```

2. Copy the settings files:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

3. Fill in `server/.env`:

   | Name | Needed | What it is |
   | :--- | :--- | :--- |
   | `MONGODB_URI` | Yes | Your MongoDB connection string |
   | `JWT_SECRET` | Yes | A random secret of at least 32 characters. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
   | `NODE_ENV` | Yes | `development` on your computer, `production` when hosted |
   | `TMDB_API_KEY` | Yes | Your TMDB key; without it no movies load |
   | `PORT` | No | API port. Use `5001`, which the front end expects |
   | `CLIENT_URL` | When hosted | Address of the front end, used after Google login |
   | `SERVER_URL` | When hosted | Address of the API, used for Google login |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | When hosted | Google login. Remove both lines locally if you don't need it |

   `client/.env` works as copied. Never commit a `.env` file.

4. Start both parts:

   ```bash
   npm run dev
   ```

   On Windows you can also double-click `run.bat`. The site opens at http://localhost:3000 and the API at http://localhost:5001/api.

[SETUP.md](./SETUP.md) explains how to get each key and how to host the app.

## Tests

```bash
npm test
```

This runs both sets of tests from the main folder. They use a temporary in-memory database and fake TMDB replies, so they never touch your real data. The first run downloads a MongoDB program for the tests, which can take a few minutes.

They cover registration and login, the Google login steps on our side, profile and account deletion, the watchlist and likes, reviews, the TMDB proxy, rate limits, search, the movie page and keyboard use of pop-ups. Google's own login page and full browser journeys are not covered.

## Folders

```
MannPasandMovies/
├── client/              React front end
│   ├── public/          Images
│   ├── src/
│   │   ├── components/  Navbar, movie cards, pop-ups, forms
│   │   ├── context/     Login, movie lists and theme shared across pages
│   │   ├── hooks/       Search and pop-up behaviour
│   │   ├── pages/       One file per page
│   │   ├── services/    Calls to the API
│   │   ├── styles/      CSS
│   │   ├── tests/
│   │   └── utils/       Country lookup and photo resizing
│   └── vercel.json      Makes direct links work on Vercel
├── docs/media/          Film, reel and screenshots used in this README
├── server/              Express API
│   ├── config/          Settings check, tokens and Google login
│   ├── controllers/     What each request does
│   ├── middleware/      Login check, rate limits and errors
│   ├── models/          User and Review
│   ├── routes/          API addresses
│   ├── tests/
│   └── server.js        Starts the API
├── scripts/             Optional Git hook that blocks committing secrets
└── run.bat              Starts everything on Windows
```

## API

All addresses start with `/api`. 🔒 means you must be logged in.

| Address | What it does |
| :--- | :--- |
| `POST /auth/register`, `POST /auth/login` | Create an account, log in |
| `GET /auth/google` | Log in with Google |
| `GET /auth/me` 🔒 | The logged-in user |
| `GET`, `PUT`, `DELETE /users/profile` 🔒 | Read, change or delete your account |
| `DELETE /users/avatar` 🔒 | Reset your photo |
| `GET /users/stats` 🔒 | Your totals and average rating |
| `GET`, `POST`, `DELETE /users/search-history` 🔒 | Your recent searches |
| `GET /movies/liked`, `POST /movies/like`, `DELETE /movies/like/:movieId` 🔒 | Likes |
| `GET`, `POST /movies/watchlist`, `DELETE /movies/watchlist/:movieId` 🔒 | Watchlist |
| `GET /reviews/movie/:movieId` | Reviews of a movie |
| `GET /reviews/user`, `POST /reviews`, `PUT`, `DELETE /reviews/:id` 🔒 | Your reviews |
| `GET /tmdb/*` | Movie data from TMDB |
| `GET /health` | Checks that the API is up |

## Known limits

- There is no email verification or "forgot password" yet.
- Recommendations use TMDB's similar movies for your 5 newest likes, not a model of your taste.
- Recommendations are ranked by rating alone, so little-known films with only a few votes can come first.
- "Where to Watch" guesses your country from your browser's time zone and language.
- Rating, title and year sorting leave out films with very few votes, because TMDB lists many unknown entries.

## License and credits

[MIT](./LICENSE) © 2026 Aditya Thakur · [GitHub](https://github.com/AdityaThakur193) · [LinkedIn](https://www.linkedin.com/in/aditya-thakur193/) · [Portfolio](https://adityathakur.me/)

This product uses the TMDB API but is not endorsed or certified by TMDB. Where-to-watch data comes from [JustWatch](https://www.justwatch.com/). Movie posters and streaming logos belong to their owners.

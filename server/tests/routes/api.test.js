const http = require('http');
const request = require('supertest');
const express = require('express');

// A stand-in for TMDB, so these tests never leave this machine
let upstreamPaths = [];
const fakeTmdb = http.createServer((req, res) => {
  upstreamPaths.push(req.url.split('?')[0]);
  res.statusCode = req.url.includes('/movie/404') ? 404 : 200;
  res.setHeader('content-type', 'application/json');
  res.end('{}');
});

let app, User, Review, generateToken;

beforeAll(async () => {
  await new Promise((resolve) => fakeTmdb.listen(0, '127.0.0.1', resolve));
  process.env.TMDB_BASE_URL = `http://127.0.0.1:${fakeTmdb.address().port}/3`;
  process.env.TMDB_API_KEY = 'test-key';

  User = require('../../models/User');
  Review = require('../../models/Review');
  generateToken = require('../../config/token');
  await Promise.all([User.init(), Review.init()]);

  app = express();
  app.use(express.json());
  app.use('/api/auth', require('../../routes/auth'));
  app.use('/api/users', require('../../routes/users'));
  app.use('/api/movies', require('../../routes/movies'));
  app.use('/api/reviews', require('../../routes/reviews'));
  app.use('/api/tmdb', require('../../routes/tmdb'));
  app.use(require('../../middleware/errorHandler'));
});

afterAll(() => new Promise((resolve) => fakeTmdb.close(resolve)));

const PASSWORD = 'Password1';
const signIn = async (fields = {}) => {
  const user = await User.create({ name: 'Test', email: 'test@example.com', password: PASSWORD, ...fields });
  return { user, headers: { Authorization: `Bearer ${generateToken(user)}` } };
};
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });

describe('Watchlist and likes', () => {
  it.each([['watchlist', 'watchlist'], ['like', 'likedMovies']])('%s keeps one entry per movie, even at the same moment', async (path, field) => {
    const { user, headers } = await signIn();
    const movie = { movieId: 27205, title: 'Inception', poster: '/p.jpg' };
    await Promise.all([1, 2, 3].map(() => request(app).post(`/api/movies/${path}`).set(headers).send(movie).expect(200)));

    let saved = (await User.findById(user.id))[field];
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject(movie);
    expect(saved[0].addedAt).toBeInstanceOf(Date);

    await request(app).delete(`/api/movies/${path}/27205`).set(headers).expect(200);
    saved = (await User.findById(user.id))[field];
    expect(saved).toHaveLength(0);
  });

  it('rejects a missing movie ID', async () => {
    const { headers } = await signIn();
    await request(app).post('/api/movies/watchlist').set(headers).send({ title: 'x' }).expect(400);
  });
});

describe('Profile', () => {
  const update = (headers, body) => request(app).put('/api/users/profile').set(headers).send(body);

  it('needs the current password to change the email, and login still works after', async () => {
    const { headers } = await signIn();
    await update(headers, { email: 'first.last@gmail.com' }).expect(400);
    await update(headers, { email: 'first.last@gmail.com', currentPassword: 'Wrong1234' }).expect(400);
    await update(headers, { email: 'first.last@gmail.com', currentPassword: PASSWORD }).expect(200);
    await login('first.last@gmail.com', PASSWORD).expect(200);
  });

  it('changes the password, signs out old tokens and returns a working one', async () => {
    const { headers } = await signIn();
    const res = await update(headers, { currentPassword: PASSWORD, newPassword: 'Password2' }).expect(200);
    await request(app).get('/api/auth/me').set(headers).expect(401);
    await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${res.body.token}` }).expect(200);
    await login('test@example.com', 'Password2').expect(200);
  });

  it('explains a weak password instead of failing with 500', async () => {
    const { headers } = await signIn();
    const res = await update(headers, { currentPassword: PASSWORD, newPassword: 'abcdefg' }).expect(400);
    expect(res.body.message).toContain('8 characters');
  });

  it('lets a Google-only user set a first password', async () => {
    const { headers } = await signIn({ email: 'g@example.com', password: undefined, googleId: 'g1' });
    await login('g@example.com', PASSWORD).expect(401);
    await update(headers, { newPassword: PASSWORD }).expect(200);
    await login('g@example.com', PASSWORD).expect(200);
  });

  it('explains an oversized photo, and an empty avatar resets to the initial', async () => {
    const { headers } = await signIn();
    await update(headers, { avatar: 'A'.repeat(150 * 1024) }).expect(413);
    const res = await update(headers, { avatar: '', name: 'Zoya' }).expect(200);
    expect(res.body.user).toMatchObject({ avatar: 'Z', name: 'Zoya' });
  });

  it('accepts tokens issued before token versions existed', async () => {
    const { user } = await signIn();
    const old = require('jsonwebtoken').sign({ id: user._id }, process.env.JWT_SECRET);
    await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${old}` }).expect(200);
  });

  it('deletes the account and its reviews only with the right password', async () => {
    const { user, headers } = await signIn();
    const other = await signIn({ email: 'other@example.com' });
    const review = { movieId: 1, movieTitle: 'x', rating: 5 };
    await Review.create([{ ...review, user: user._id }, { ...review, user: other.user._id }]);

    await request(app).delete('/api/users/profile').set(headers).send({ password: 'nope' }).expect(400);
    expect(await User.countDocuments()).toBe(2);
    await request(app).delete('/api/users/profile').set(headers).send({ password: PASSWORD }).expect(200);
    expect(await User.countDocuments()).toBe(1);
    expect((await Review.find()).map((r) => String(r.user))).toEqual([other.user.id]);
  });
});

it('drops the old password and sessions when Google proves who owns the email', async () => {
  const findOrCreateGoogleUser = require('../../config/googleUser');
  const { user, headers } = await signIn();
  const linked = await findOrCreateGoogleUser({ id: 'g1', displayName: 'Real', emails: [{ value: 'test@example.com' }] });
  expect(linked.id).toBe(user.id);
  await login('test@example.com', PASSWORD).expect(401);
  await request(app).get('/api/auth/me').set(headers).expect(401);
  await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${generateToken(linked)}` }).expect(200);
});

describe('Google login', () => {
  const passport = require('passport');
  let user;

  // Stands in for Google: sends the visitor away, and signs in the test user on return
  beforeEach(async () => {
    process.env.CLIENT_URL = 'http://site.test';
    ({ user } = await signIn());
    passport.use('google', {
      name: 'google',
      authenticate(req, options) {
        if (req.query.code) this.success(user);
        else this.redirect(`http://google.test/?state=${encodeURIComponent(options.state)}`);
      }
    });
  });
  afterEach(() => passport.unuse('google'));

  const start = async (returnTo) => {
    const res = await request(app).get('/api/auth/google').query({ returnTo }).expect(302);
    return {
      state: new URL(res.headers.location).searchParams.get('state'),
      cookie: res.headers['set-cookie'][0].split(';')[0]
    };
  };
  const finish = async (state, cookie) => {
    const req = request(app).get('/api/auth/google/callback').query({ code: 'x', state });
    if (cookie) req.set('Cookie', `other=1; ${cookie}`);
    return new URL((await req.expect(302)).headers.location);
  };

  it('returns to the page it started from, with a working token', async () => {
    const { state, cookie } = await start('/movie/2?x=a%26b');
    const url = await finish(state, cookie);
    expect(url.origin + url.pathname).toBe('http://site.test/movie/2');
    expect(url.searchParams.get('x')).toBe('a&b');
    await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${url.searchParams.get('token')}` }).expect(200);
  });

  it('refuses a login that another browser started', async () => {
    const mine = await start('/');
    const theirs = await start('/');
    for (const cookie of [undefined, mine.cookie]) {
      const url = await finish(theirs.state, cookie);
      expect(url.searchParams.get('auth')).toBe('failed');
      expect(url.searchParams.has('token')).toBe(false);
    }
  });

  it.each(['//evil.test', '/\\evil.test', 'http://evil.test', ''])('never sends the token to another site (%s)', async (returnTo) => {
    const { state, cookie } = await start(returnTo);
    expect((await finish(state, cookie)).origin).toBe('http://site.test');
  });
});

it('keeps an apostrophe in a name', async () => {
  const res = await request(app).post('/api/auth/register')
    .send({ name: "Conan O'Brien", email: 'c@example.com', password: PASSWORD }).expect(201);
  expect(res.body.user.name).toBe("Conan O'Brien");
});

describe('Reviews', () => {
  const review = { movieId: 1, movieTitle: 'x', rating: 5, review: 'y' };

  it('saves only one of several simultaneous reviews', async () => {
    const { headers } = await signIn();
    const all = await Promise.all([1, 2, 3, 4].map(() => request(app).post('/api/reviews').set(headers).send(review)));
    expect(all.map((r) => r.status).sort()).toEqual([201, 400, 400, 400]);
    expect(await Review.countDocuments()).toBe(1);
  });

  it('only lets the owner edit or delete, and rejects a bad ID', async () => {
    const owner = await signIn();
    const other = await signIn({ email: 'other@example.com' });
    const { body } = await request(app).post('/api/reviews').set(owner.headers).send(review).expect(201);
    const url = `/api/reviews/${body.review._id}`;
    await request(app).put(url).set(other.headers).send({ rating: 1 }).expect(403);
    await request(app).delete(url).set(other.headers).expect(403);
    await request(app).put(url).set(owner.headers).send({ rating: 1 }).expect(200);
    await request(app).delete('/api/reviews/not-an-id').set(owner.headers).expect(400);
    await request(app).delete(url).set(owner.headers).expect(200);
  });
});

describe('TMDB proxy', () => {
  // Raw requests: supertest would tidy the path before sending it
  const get = (server, path) => new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.address().port, path }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    }).on('error', reject);
  });

  it('forwards allowed paths and blocks every way out of them', async () => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    upstreamPaths = [];
    expect(await get(server, '/api/tmdb/movie/550/watch/providers')).toBe(200);
    expect(await get(server, '/api/tmdb/search/movie?query=x')).toBe(200);
    for (const path of ['person/1', 'movie/..%2fperson%2f1', 'movie/%252e%252e/person/1', 'movie/..%5cperson']) {
      expect(await get(server, `/api/tmdb/${path}`)).toBe(400);
    }
    expect(upstreamPaths).toEqual(['/3/movie/550/watch/providers', '/3/search/movie']);
    expect(await get(server, '/api/tmdb/movie/404')).toBe(404);
    await new Promise((resolve) => server.close(resolve));
  });
});

describe('Rate limiter', () => {
  const statuses = async (ips) => {
    const createLimiter = require('../../middleware/rateLimit');
    const limited = express();
    limited.set('trust proxy', 1);
    limited.use(createLimiter({ windowMs: 60000, max: 2, message: 'Slow down' }));
    limited.get('/', (req, res) => res.end('ok'));
    const out = [];
    for (const ip of ips) out.push(await request(limited).get('/').set('cf-connecting-ip', ip).set('X-Forwarded-For', '10.0.0.1'));
    return out;
  };
  afterEach(() => { delete process.env.RENDER; });

  it('counts each visitor separately on Render', async () => {
    process.env.RENDER = 'true';
    const res = await statuses(['1.1.1.1', '2.2.2.2', '3.3.3.3', '1.1.1.1', '1.1.1.1']);
    expect(res.map((r) => r.status)).toEqual([200, 200, 200, 200, 429]);
    expect(res[4].body.message).toBe('Slow down');
  });

  it('ignores that header anywhere else, where it could be faked', async () => {
    const res = await statuses(['1.1.1.1', '2.2.2.2', '3.3.3.3']);
    expect(res.map((r) => r.status)).toEqual([200, 200, 429]);
  });
});

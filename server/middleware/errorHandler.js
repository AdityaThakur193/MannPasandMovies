// Turns known errors into a clear client response; everything else is a 500.
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  const fail = (status, message) => res.status(status).json({ success: false, message });

  if (err.type === 'entity.too.large') return fail(413, 'That file is too large. Please choose a smaller one.');
  if (err.type === 'entity.parse.failed') return fail(400, 'Invalid request');
  if (err.name === 'CastError') return fail(400, 'Invalid ID or value');
  if (err.name === 'ValidationError') return fail(400, Object.values(err.errors)[0].message);
  if (err.code === 11000) return fail(400, 'That already exists');

  console.error(err.stack);
  return res.status(500).json({
    success: false,
    message: 'Something went wrong!',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
};

module.exports = errorHandler;

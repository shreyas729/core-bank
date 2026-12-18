// maps the error messages thrown in the models to HTTP responses
const KNOWN_ERRORS = {
  ACCOUNT_NOT_FOUND: { status: 404, message: 'Account not found' },
  INSUFFICIENT_FUNDS: { status: 400, message: 'Insufficient funds' },
};

export function notFound(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

export default function errorHandler(err, req, res, next) {
  // malformed JSON in the request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const known = KNOWN_ERRORS[err.message];
  if (known) {
    return res.status(known.status).json({ error: known.message });
  }

  // anything unexpected: log the details, send a generic message
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
}
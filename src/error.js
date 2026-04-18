export class FibSSOError extends Error {
  constructor(message, statusCode, body) {
    super(message);
    this.name = 'FibSSOError';
    this.statusCode = statusCode;
    this.body = body;
  }
}
/**
 * examples/express-sso.js
 * ------------------------
 * Express server that implements a "Login with FIB" flow:
 *
 *  GET  /login           → initiates SSO, returns QR code + app links
 *  GET  /sso/callback    → polls for user details once QR is scanned
 *
 * Run:
 *   npm install express
 *   FIB_CLIENT_IDENTIFIER=xxx FIB_CLIENT_SECRET=yyy node examples/express-sso.js
 */

import express from 'express';
import { FibSSO, FibSSOError } from '../index.js';

const app = express();
app.use(express.json());

const fib = new FibSSO({
  clientIdentifier: process.env.FIB_CLIENT_IDENTIFIER,
  clientSecret: process.env.FIB_CLIENT_SECRET,
  environment: 'stage',
});

// ── Step 1: Initiate SSO and show QR to user ──────────────────────────────────
app.get('/login', async (req, res) => {
  try {
    const session = await fib.initiateSSO();

    // In a real app, store session.ssoAuthorizationCode against the user's browser session
    res.json({
      ssoAuthorizationCode: session.ssoAuthorizationCode,
      validUntil: session.validUntil,
      personalAppLink: session.personalAppLink,
      businessAppLink: session.businessAppLink,
      corporateAppLink: session.corporateAppLink,
      // Render in frontend: <img src={qrCode} />
      qrCode: session.qrCode,
    });
  } catch (err) {
    const status = err instanceof FibSSOError ? err.statusCode : 500;
    res.status(status).json({ error: err.message });
  }
});

// ── Step 2: Frontend polls this after QR is scanned ───────────────────────────
app.get('/sso/callback', async (req, res) => {
  const { code } = req.query;

  if (!code) {
    return res.status(400).json({ error: 'ssoAuthorizationCode (code) is required.' });
  }

  try {
    const user = await fib.getUserDetails(code);

    // User approved — create your session/JWT here
    res.json({
      authenticated: true,
      user: {
        name: user.name,
        iban: user.iban,
        dateOfBirth: user.dateOfBirth,
        phoneNumber: user.phoneNumber,
        gender: user.Gender,
      },
    });
  } catch (err) {
    if (err instanceof FibSSOError && err.statusCode === 404) {
      // User hasn't approved yet
      return res.status(202).json({ authenticated: false, message: 'Awaiting user approval.' });
    }
    const status = err instanceof FibSSOError ? err.statusCode : 500;
    res.status(status).json({ error: err.message });
  }
});

app.listen(3000, () => console.log('Server running at http://localhost:3000'));
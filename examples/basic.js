   import { FibSSO } from '../index.js';

const fib = new FibSSO({
  clientIdentifier: process.env.FIB_CLIENT_IDENTIFIER || 'YOUR_CLIENT_IDENTIFIER',
  clientSecret: process.env.FIB_CLIENT_SECRET || 'YOUR_CLIENT_SECRET',
  environment: 'stage',
});

async function main() {
  // 1. Initiate SSO — get QR code and app links
  console.log('Initiating SSO session...');
  const session = await fib.initiateSSO();

  console.log('\n✅ SSO session created:');
  console.log('  Authorization Code :', session.ssoAuthorizationCode);
  console.log('  Valid Until        :', session.validUntil);
  console.log('  Redirection URL    :', session.redirectionUrl ?? '(none)');
  console.log('  Personal App Link  :', session.personalAppLink);
  console.log('  Business App Link  :', session.businessAppLink);
  console.log('  Corporate App Link :', session.corporateAppLink);
  console.log('  QR Code            : (base64 PNG — render as <img src={qrCode} />)');

  // 2. Wait for the user to scan and approve (up to 2 min for demo)
  console.log('\n⏳ Waiting for user to authorize in FIB app...');
  try {
    const user = await fib.waitForAuthorization(session.ssoAuthorizationCode, {
      intervalMs: 4000,
      timeoutMs: 120_000,
    });

    console.log('\n🎉 User authorized!');
    if (user.name)        console.log('  Name         :', user.name);
    if (user.iban)        console.log('  IBAN         :', user.iban);
    if (user.dateOfBirth) console.log('  Date of Birth:', user.dateOfBirth);
    if (user.phoneNumber) console.log('  Phone        :', user.phoneNumber);
    if (user.Gender)      console.log('  Gender       :', user.Gender);
  } catch (err) {
    console.warn('\n⚠️', err.message);
  }
}

main().catch(console.error);
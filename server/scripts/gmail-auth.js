import 'dotenv/config';
import http from 'http';
import crypto from 'crypto';

const PORT = 53682;
const REDIRECT_URI = `http://localhost:${PORT}/callback`;
const SCOPE = 'https://www.googleapis.com/auth/gmail.send';

const clientId = (process.env.GMAIL_CLIENT_ID || process.env.GDRIVE_CLIENT_ID || '').trim();
const clientSecret = (
  process.env.GMAIL_CLIENT_SECRET ||
  process.env.GDRIVE_CLIENT_SECRET ||
  ''
).trim();

if (!clientId || !clientSecret) {
  console.log('\n[GMAIL AUTH] Missing GDRIVE_CLIENT_ID / GDRIVE_CLIENT_SECRET in server/.env\n');
  console.log('Reuse the same OAuth client from Google Cloud Console, enable "Gmail API", then re-run:');
  console.log('  npm run gmail:auth\n');
  process.exit(1);
}

const state = crypto.randomBytes(16).toString('hex');
const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
authUrl.searchParams.set('client_id', clientId);
authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('scope', SCOPE);
authUrl.searchParams.set('access_type', 'offline');
authUrl.searchParams.set('prompt', 'consent');
authUrl.searchParams.set('state', state);

console.log('\n================================================================');
console.log('Open this URL in your browser and sign in with your academy Gmail:');
console.log('\n' + authUrl.toString() + '\n');
console.log(`Waiting for Google redirect on ${REDIRECT_URI} ...`);
console.log('================================================================\n');

const server = http.createServer(async (req, res) => {
  try {
    const reqUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
    if (reqUrl.pathname !== '/callback') {
      res.writeHead(404);
      res.end('Not found');
      return;
    }

    const errParam = reqUrl.searchParams.get('error');
    if (errParam) {
      res.writeHead(400, { 'Content-Type': 'text/html' });
      res.end(`<h2>Authorization failed: ${errParam}</h2><p>You can close this tab.</p>`);
      server.close();
      process.exit(1);
    }

    if (reqUrl.searchParams.get('state') !== state) {
      res.writeHead(400);
      res.end('Invalid OAuth state.');
      return;
    }

    const code = reqUrl.searchParams.get('code');
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.refresh_token) {
      console.error('[GMAIL AUTH ERROR]', tokenData);
      res.writeHead(500, { 'Content-Type': 'text/html' });
      res.end('<h2>Could not obtain refresh token.</h2><p>Check your terminal for details.</p>');
      server.close();
      process.exit(1);
    }

    console.log('\n================================================================');
    console.log('SUCCESS! Add this line to server/.env AND Render Environment Variables:\n');
    console.log(`GMAIL_REFRESH_TOKEN=${tokenData.refresh_token}`);
    console.log('\nReminder: Ensure "Gmail API" is Enabled in Google Cloud Console');
    console.log('and the OAuth app is set to "In Production" so the token stays valid!');
    console.log('================================================================\n');

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(
      '<div style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center">' +
        '<h2 style="color:#50090E">Gmail API Connected!</h2>' +
        '<p>Copy <strong>GMAIL_REFRESH_TOKEN</strong> from your terminal into <code>server/.env</code> and Render Environment Variables.</p>' +
        '<p style="color:#6E5C5E;font-size:12px">You can safely close this browser tab.</p>' +
        '</div>'
    );
    setTimeout(() => {
      server.close();
      process.exit(0);
    }, 300);
  } catch (err) {
    console.error('[GMAIL AUTH ERROR]', err);
    res.writeHead(500);
    res.end('Internal error during OAuth exchange.');
    server.close();
    process.exit(1);
  }
});

server.listen(PORT, '127.0.0.1');

import 'dotenv/config';
import http from 'http';
import crypto from 'crypto';

const PORT = 53682;
const REDIRECT_URI = `http://localhost:${PORT}/callback`;
const SCOPE = 'https://www.googleapis.com/auth/drive.file';

const clientId = (process.env.GDRIVE_CLIENT_ID || '').trim();
const clientSecret = (process.env.GDRIVE_CLIENT_SECRET || '').trim();

if (!clientId || !clientSecret) {
  console.log('\n[GDRIVE AUTH] Missing GDRIVE_CLIENT_ID or GDRIVE_CLIENT_SECRET in server/.env\n');
  console.log('One-time setup steps (free, no credit card needed):');
  console.log('1. Go to https://console.cloud.google.com/ signed in with your NEW tuition Gmail.');
  console.log('2. Create a project (e.g. "THE CONCEPT Academy").');
  console.log('3. Enable "Google Drive API" under APIs & Services -> Library.');
  console.log('4. Go to Google Auth Platform / OAuth consent screen -> External:');
  console.log('   - Add app name & email, save.');
  console.log('   - IMPORTANT: Click "PUBLISH APP" (In Production) so the token does NOT expire in 7 days!');
  console.log('5. Go to Credentials -> Create Credentials -> OAuth client ID:');
  console.log('   - Application type: "Web application"');
  console.log(`   - Authorized redirect URI: ${REDIRECT_URI}`);
  console.log('6. Paste GDRIVE_CLIENT_ID and GDRIVE_CLIENT_SECRET into server/.env');
  console.log('7. Re-run: npm run gdrive:auth\n');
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
console.log('Open this URL in your browser and sign in with your NEW tuition Gmail:');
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
      console.error('[GDRIVE AUTH ERROR]', tokenData);
      res.writeHead(500, { 'Content-Type': 'text/html' });
      res.end(
        '<h2>Could not obtain refresh token.</h2><p>Check your terminal for details.</p>'
      );
      server.close();
      process.exit(1);
    }

    // Create dedicated private folder "THE_CONCEPT_PDFs" in Drive using drive.file scope
    let folderId = '';
    try {
      const folderRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'THE_CONCEPT_PDFs',
          mimeType: 'application/vnd.google-apps.folder',
        }),
      });
      const folderData = await folderRes.json();
      if (folderRes.ok && folderData?.id) {
        folderId = folderData.id;
      }
    } catch {
      // Folder creation optional
    }

    console.log('\n================================================================');
    console.log('SUCCESS! Copy and paste these lines into server/.env:\n');
    console.log(`GDRIVE_REFRESH_TOKEN=${tokenData.refresh_token}`);
    if (folderId) {
      console.log(`GDRIVE_FOLDER_ID=${folderId}`);
    }
    console.log('\nThen restart your server (npm run dev).');
    console.log('Reminder: In Google Cloud OAuth Consent Screen, ensure the app');
    console.log('is set to "In Production" (Published) so the token stays valid!');
    console.log('================================================================\n');

    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(
      '<div style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center">' +
        '<h2 style="color:#16243E">Google Drive Connected!</h2>' +
        '<p>Copy <strong>GDRIVE_REFRESH_TOKEN</strong> and <strong>GDRIVE_FOLDER_ID</strong> from your terminal into <code>server/.env</code>, then restart the server.</p>' +
        '<p style="color:#64748B;font-size:12px">You can safely close this browser tab.</p>' +
        '</div>'
    );
    setTimeout(() => {
      server.close();
      process.exit(0);
    }, 300);
  } catch (err) {
    console.error('[GDRIVE AUTH ERROR]', err);
    res.writeHead(500);
    res.end('Internal error during OAuth exchange.');
    server.close();
    process.exit(1);
  }
});

server.listen(PORT, '127.0.0.1');

// Connects the shop's Google Business Profile, so the website can show its live rating.
// Run it on your own computer: npm run google:connect
// It opens nothing and stores nothing; it prints the settings to add in the hosting panel.
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const SCOPE = 'https://www.googleapis.com/auth/business.manage';
const readline = createInterface({ input, output });
const ask = async (question) => (await readline.question(question)).trim();

async function api(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = body.error_description || body.error?.message || response.statusText;
    throw new Error(`${new URL(url).hostname} answered ${response.status}: ${reason}`);
  }
  return body;
}

/** Waits for Google to send the browser back to this computer with a one-time code. */
async function signIn(clientId) {
  const state = randomBytes(16).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  let finish;
  const result = new Promise((resolve, reject) => { finish = { resolve, reject }; });
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname !== '/' || url.searchParams.get('state') !== state) {
      res.writeHead(404).end();
      return;
    }
    const code = url.searchParams.get('code');
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', connection: 'close' });
    res.end(code ? 'Connected. You can close this tab and go back to the terminal.' : 'Google did not allow access. Go back to the terminal.');
    if (code) finish.resolve(code);
    else finish.reject(new Error(`Google did not allow access (${url.searchParams.get('error') || 'no code'}).`));
  });
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const redirectUri = `http://127.0.0.1:${server.address().port}`;
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: SCOPE, state,
    access_type: 'offline', prompt: 'consent', code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  })}`;
  console.log(`\nOpen this address and sign in with the Google account that manages the shop's profile:\n\n${authUrl}\n`);
  try {
    return { code: await result, redirectUri, verifier };
  } finally {
    server.close();
  }
}

async function listLocations(headers) {
  const found = [];
  let accountPage = '';
  do {
    const accounts = await api(`https://mybusinessaccountmanagement.googleapis.com/v1/accounts?pageSize=20&pageToken=${accountPage}`, { headers });
    for (const account of accounts.accounts ?? []) {
      let page = '';
      do {
        const body = await api(`https://mybusinessbusinessinformation.googleapis.com/v1/${account.name}/locations?readMask=name,title&pageSize=100&pageToken=${encodeURIComponent(page)}`, { headers });
        for (const location of body.locations ?? []) found.push({ title: location.title, name: `${account.name}/${location.name}` });
        page = body.nextPageToken ?? '';
      } while (page);
    }
    accountPage = encodeURIComponent(accounts.nextPageToken ?? '');
  } while (accountPage);
  return found;
}

try {
  const clientId = await ask('OAuth client ID: ');
  const clientSecret = await ask('OAuth client secret: ');
  if (!clientId || !clientSecret) throw new Error('Both the client ID and the client secret are needed.');
  const { code, redirectUri, verifier } = await signIn(clientId);
  const tokens = await api('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, code_verifier: verifier, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
  });
  if (!tokens.refresh_token) throw new Error('Google sent no refresh token. Run this again and accept every permission.');
  const headers = { authorization: `Bearer ${tokens.access_token}` };
  const locations = await listLocations(headers);
  if (!locations.length) throw new Error('This Google account manages no business profile.');
  locations.forEach(({ title, name }, index) => console.log(`${index + 1}. ${title} (${name})`));
  const choice = locations.length === 1 ? 1 : Number(await ask('Which one is the shop? Number: '));
  const location = locations[choice - 1];
  if (!location) throw new Error('That number is not in the list.');
  const reviews = await api(`https://mybusiness.googleapis.com/v4/${location.name}/reviews?pageSize=1`, { headers });
  console.log(`\nGoogle reports ${reviews.averageRating ?? 'no rating'} from ${reviews.totalReviewCount ?? 0} reviews.`);
  console.log('\nAdd these four settings in the hosting panel. Keep them private:\n');
  console.log(`GOOGLE_BUSINESS_CLIENT_ID=${clientId}\nGOOGLE_BUSINESS_CLIENT_SECRET=${clientSecret}\nGOOGLE_BUSINESS_REFRESH_TOKEN=${tokens.refresh_token}\nGOOGLE_BUSINESS_LOCATION=${location.name}`);
} catch (err) {
  console.error(`\n${err.message}`);
  if (/ 403| 429/.test(err.message)) console.error('If the project is still waiting for Business Profile API approval, try again once Google has approved it.');
  process.exitCode = 1;
} finally {
  readline.close();
}

// Prints the values to set for the admin sign-in. The password itself is never stored or shown.
//   npm run hash-password                    for Hostinger / the Node server
//   npm run hash-password -- --cloudflare    for the Cloudflare Worker, which allows at most 100,000 rounds
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  const readline = createInterface({ input, output });
  password = await readline.question('Admin password (12 or more characters): ');
  readline.close();
}
if (password.length < 12) {
  console.error('Use a password of at least 12 characters.');
  process.exit(1);
}
const iterations = process.argv.includes('--cloudflare') ? 100_000 : 600_000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, iterations, 32, 'sha256');
// ":" rather than "$" between the parts: hosting panels and .env files treat "$" as the start of a variable.
console.log(`\nADMIN_PASSWORD_HASH=${['pbkdf2_sha256', iterations, salt.toString('base64url'), hash.toString('base64url')].join(':')}`);
console.log(`\nA fresh random value for SESSION_SECRET, if you need one:\nSESSION_SECRET=${randomBytes(32).toString('hex')}`);

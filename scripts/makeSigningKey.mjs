#!/usr/bin/env node
/**
 * Prints a new JWKS_KEY line for `.env`: `node scripts/makeSigningKey.mjs >> .env`
 *
 * The server signs its calls to itself with this key, for example when it reads an uploaded file.
 * It uses only Node's own modules, so it also runs where the packages are not installed.
 */
import { generateKeyPairSync, randomBytes } from 'node:crypto';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const key = {
  ...privateKey.export({ format: 'jwk' }),
  alg: 'RS256',
  kid: randomBytes(8).toString('hex'),
  use: 'sig',
};

console.log(`JWKS_KEY=${JSON.stringify({ keys: [key] })}`);

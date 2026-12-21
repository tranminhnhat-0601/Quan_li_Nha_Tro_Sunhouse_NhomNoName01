import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export async function hashPassword(raw) {
  const salt = randomBytes(16);
  const hash = await derive(raw, salt, 64, options);
  return ['scrypt', salt.toString('hex'), hash.toString('hex')].join('$');
}
export async function verifyPassword(raw, encoded) {
  const [scheme, salt, hash] = (encoded || '').split('$');
  const result = await derive(raw, Buffer.from(salt || '00'.repeat(16), 'hex'), 64, options);
  return scheme === 'scrypt' && hash?.length === 128 && timingSafeEqual(result, Buffer.from(hash, 'hex'));
}

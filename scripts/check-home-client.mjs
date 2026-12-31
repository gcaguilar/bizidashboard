// Run after the production build. Importing Prisma in the browser breaks hydration.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const assets = process.argv[2] ?? 'dist/client/assets';
const chunks = (await readdir(assets)).filter(name => name.endsWith('.js'));
if (!chunks.length) throw new Error(`No client chunks found in ${assets}`);
for (const name of chunks) {
  const code = await readFile(join(assets, name), 'utf8');
  if (/query_compiler_fast_bg\.postgresql|PrismaClientInitializationError|PrismaClientKnownRequestError/.test(code)) {
    throw new Error(`Server database code found in client chunk ${name}`);
  }
}
console.log(`Checked ${chunks.length} client chunks for Prisma runtime code.`);

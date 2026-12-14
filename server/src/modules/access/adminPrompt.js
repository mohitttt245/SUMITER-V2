import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { bootstrap } from './mfa.js';

export async function promptBootstrap(ctx, input, terminal) {
  if (!input.isTTY || !terminal.isTTY) throw Error('Interactive terminal required');
  let masked = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!masked) terminal.write(chunk);
      done();
    },
  });
  const rl = createInterface({ input, output, terminal: true, historySize: 0 });
  try {
    const fullName = await rl.question('Full name › ');
    const email = await rl.question('Verified administrator email › ');
    masked = true;
    terminal.write('Password (hidden) › ');
    const password = await rl.question('');
    terminal.write('\nConfirm password (hidden) › ');
    const confirmation = await rl.question('');
    terminal.write('\n');
    if (password !== confirmation) throw Error('Confirmation did not match');
    await bootstrap(ctx, { fullName, email, password });
  } finally {
    rl.close();
  }
}

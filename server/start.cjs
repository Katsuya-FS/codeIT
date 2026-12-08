process.chdir(__dirname);
require('dotenv').config();

const command = process.argv[2];
if (command !== 'dev' && command !== 'start') throw new Error('Expected dev or start.');

const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be a valid TCP port.');

process.env.CODEIT_SERVER_START = '1';
process.env.CODEIT_RUNTIME_NODE_ENV = process.env.NODE_ENV ?? '';
process.env.NODE_ENV = command === 'dev' ? 'development' : 'production';
const cli = require.resolve('next/dist/bin/next');
process.argv.splice(1, 2, cli, command, '--hostname', '0.0.0.0', '--port', String(port));
require(cli);

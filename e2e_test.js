require('dotenv').config();
const { prisma } = require('./dist/lib/prisma.js'); // Cannot require ts directly without ts-node/tsx, wait, let's write a TS script and run it with `tsx`.

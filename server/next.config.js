const path = require('node:path');

/** @type {import('next').NextConfig} */
module.exports = {
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  skipTrailingSlashRedirect: true,
  turbopack: { root: path.resolve(__dirname, '..') },
  serverExternalPackages: ['argon2', 'mysql2', 'typeorm', 'reflect-metadata'],
};

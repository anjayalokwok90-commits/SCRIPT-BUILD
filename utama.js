require('dotenv').config();

// Semua pengaturan GitHub dipisah dari config.js.
module.exports = {
  token: process.env.GITHUB_TOKEN || '',
  owner: process.env.GITHUB_OWNER || '',
  repo: process.env.GITHUB_REPO || '',
  branch: process.env.GITHUB_BRANCH || 'main',
  workflow: process.env.GITHUB_WORKFLOW || 'build.yml'
};

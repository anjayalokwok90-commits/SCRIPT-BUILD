require('dotenv').config();

module.exports = {
  botToken: process.env.BOT_TOKEN || '',
  adminIds: (process.env.ADMIN_IDS || '').split(',').map(x => x.trim()).filter(Boolean),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 18)
};

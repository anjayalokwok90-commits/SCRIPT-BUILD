const config = require('../config');
exports.isAdmin = (userId) => config.adminIds.includes(String(userId));

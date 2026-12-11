const { Markup } = require('telegraf');

exports.mainMenu = (admin = false) => Markup.inlineKeyboard([
  [Markup.button.callback('🚀  BUILD APK', 'MENU_BUILD')],
  [Markup.button.url('📖  Panduan GitHub', 'https://docs.github.com/actions')],
  ...(admin ? [[Markup.button.callback('🛡️  Admin Panel', 'ADMIN')]] : [])
]);

exports.buildMenu = () => Markup.inlineKeyboard([
  [Markup.button.callback('📱  Flutter', 'TYPE_FLUTTER')],
  [Markup.button.callback('🤖  Android / Gradle', 'TYPE_ANDROID')],
  [Markup.button.callback('✖️  Batal', 'CANCEL')]
]);

exports.cancelMenu = () => Markup.inlineKeyboard([
  [Markup.button.callback('✖️  Batalkan sesi', 'CANCEL')]
]);

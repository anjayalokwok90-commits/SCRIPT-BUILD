require('dotenv').config();

const { Telegraf } = require('telegraf');
const config = require('./config');
const { mainMenu, buildMenu, cancelMenu } = require('./lib/keyboards');
const { startBuild, getBuildStatus, getLatestApk } = require('./lib/github');
const { isAdmin } = require('./lib/auth');

if (!config.botToken) {
  console.error('BOT_TOKEN belum diisi di .env');
  process.exit(1);
}

const bot = new Telegraf(config.botToken);
const sessions = new Map();

const welcome = (name) =>
`<b>⚡ XAVENTAHRA APK BUILDER</b>\n` +
`<i>Build project Android jadi APK secara otomatis.</i>\n\n` +
`Halo ${escapeHtml(name)}! Pilih menu di bawah untuk mulai.`;

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}

bot.start(async (ctx) => {
  sessions.delete(ctx.from.id);
  await ctx.reply(welcome(ctx.from.first_name), {
    parse_mode: 'HTML',
    ...mainMenu(isAdmin(ctx.from.id))
  });
});

bot.action('MENU_BUILD', async (ctx) => {
  await ctx.answerCbQuery();
  sessions.set(ctx.from.id, { step: 'type' });
  await ctx.reply(
    '<b>🚀 BUAT BUILD BARU</b>\n\nPilih tipe project. Setelah itu kirim file ZIP project Android kamu.',
    { parse_mode: 'HTML', ...buildMenu() }
  );
});

bot.action(/^TYPE_(FLUTTER|ANDROID)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const session = sessions.get(ctx.from.id);
  if (!session || session.step !== 'type') return ctx.reply('Sesi sudah berakhir. Tekan /start lalu mulai lagi.');
  session.projectType = ctx.match[1].toLowerCase();
  session.step = 'zip';
  await ctx.reply(
    `✅ Tipe dipilih: <b>${session.projectType.toUpperCase()}</b>\n\nKirim project dalam bentuk <b>.zip</b> (maksimal ${config.maxUploadMb} MB).`,
    { parse_mode: 'HTML', ...cancelMenu() }
  );
});

bot.action('CANCEL', async (ctx) => {
  await ctx.answerCbQuery('Dibatalkan');
  sessions.delete(ctx.from.id);
  await ctx.reply('Sesi dibatalkan. Ketik /start untuk membuka menu.');
});

bot.on('document', async (ctx) => {
  const session = sessions.get(ctx.from.id);
  if (!session || session.step !== 'zip') {
    return ctx.reply('Pilih menu 🚀 Build APK dulu sebelum mengirim ZIP. Ketik /start.');
  }

  const doc = ctx.message.document;
  const fileName = doc.file_name || 'project.zip';
  if (!fileName.toLowerCase().endsWith('.zip')) return ctx.reply('File harus berformat .zip.');
  const sizeMb = (doc.file_size || 0) / (1024 * 1024);
  if (sizeMb > config.maxUploadMb) return ctx.reply(`Ukuran file terlalu besar. Batas bot ini ${config.maxUploadMb} MB.`);
  if (doc.file_size > 20 * 1024 * 1024) return ctx.reply('Telegram Bot API standar hanya dapat mengunduh file sampai 20 MB pada konfigurasi ini.');

  session.step = 'uploading';
  const statusMsg = await ctx.reply('⏳ <b>Menyiapkan project...</b>\nMohon tunggu, jangan kirim file berulang.', { parse_mode: 'HTML' });

  try {
    const fileUrl = await ctx.telegram.getFileLink(doc.file_id);
    const response = await fetch(fileUrl.href);
    if (!response.ok) throw new Error(`Gagal mengunduh file Telegram (${response.status})`);
    const buffer = Buffer.from(await response.arrayBuffer());

    const result = await startBuild({
      buffer,
      fileName,
      projectType: session.projectType,
      userId: ctx.from.id
    });

    session.step = 'building';
    session.buildId = result.buildId;
    await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, undefined,
      `🛠️ <b>BUILD DIMULAI</b>\n\n` +
      `ID: <code>${escapeHtml(result.buildId)}</code>\n` +
      `Project: <b>${session.projectType.toUpperCase()}</b>\n\n` +
      `GitHub Actions sedang memproses project kamu. Gunakan /status untuk cek progres.`,
      { parse_mode: 'HTML', ...mainMenu(isAdmin(ctx.from.id)) }
    );
  } catch (err) {
    sessions.delete(ctx.from.id);
    await ctx.telegram.editMessageText(ctx.chat.id, statusMsg.message_id, undefined,
      `❌ <b>Gagal memulai build</b>\n<code>${escapeHtml(err.message)}</code>\n\nCek konfigurasi GitHub dan coba lagi.`,
      { parse_mode: 'HTML' }
    );
  }
});

bot.command('status', async (ctx) => {
  const session = sessions.get(ctx.from.id);
  if (!session?.buildId) return ctx.reply('Belum ada build aktif di sesi ini. Mulai dari /start.');
  try {
    const info = await getBuildStatus(session.buildId);
    await ctx.reply(
      `📊 <b>STATUS BUILD</b>\n\nID: <code>${escapeHtml(session.buildId)}</code>\nStatus: <b>${escapeHtml(info.status)}</b>\nHasil: <b>${escapeHtml(info.conclusion || 'Sedang berjalan')}</b>`,
      { parse_mode: 'HTML' }
    );
    if (info.conclusion === 'success') {
      const apk = await getLatestApk(session.buildId);
      if (apk) await ctx.replyWithDocument({ source: apk, filename: 'XAVENTAHRA-release.apk' }, { caption: '✅ Build selesai! Ini file APK kamu.' });
      else await ctx.reply('Build sukses, tetapi APK tidak ditemukan di artifact. Periksa log GitHub Actions.');
      sessions.delete(ctx.from.id);
    } else if (info.conclusion && info.conclusion !== 'success') {
      await ctx.reply('Build gagal. Buka tab Actions di repository GitHub untuk melihat log error.');
      sessions.delete(ctx.from.id);
    }
  } catch (err) {
    await ctx.reply(`Tidak bisa mengambil status: ${err.message}`);
  }
});

bot.command('help', (ctx) => ctx.reply(
  '<b>📚 PANDUAN</b>\n\n' +
  '/start — Buka menu utama\n' +
  '/status — Cek build terakhir pada sesi ini\n' +
  '/help — Tampilkan panduan\n\n' +
  'Project wajib ZIP dan berisi source Android/Flutter yang valid.',
  { parse_mode: 'HTML' }
));

bot.command('admin', (ctx) => {
  if (!isAdmin(ctx.from.id)) return ctx.reply('Akses khusus admin.');
  return ctx.reply(
    `<b>🛡️ ADMIN PANEL</b>\n\nBot aktif.\nUpload limit: ${config.maxUploadMb} MB\nGitHub repository: terpisah di github.config.js`,
    { parse_mode: 'HTML' }
  );
});

bot.catch((err) => console.error('Telegram bot error:', err));
bot.launch().then(() => console.log('XAVENTAHRA APK BUILDER aktif.'));
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
  

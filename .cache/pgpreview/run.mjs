import EmbeddedPostgres from 'embedded-postgres';
const db = new EmbeddedPostgres({ databaseDir: '.cache/pgpreview/data', user: 'postgres', password: 'preview-only-password', port: 55433, persistent: true, postgresFlags: ['-c', 'listen_addresses=127.0.0.1'] });
await db.initialise(); await db.start(); await db.createDatabase('lookupdrone_preview'); console.log('PREVIEW_DATABASE_READY');
process.on('SIGTERM', async () => { await db.stop(); process.exit(0); });
setInterval(() => {}, 10000);

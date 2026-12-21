import { connect } from './db.js';
import { createApp } from './app.js';
const pool = await connect();
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const server = createApp(pool).listen(port, host, () => console.log('Sunhouse http://' + host + ':' + port));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => pool.close()));

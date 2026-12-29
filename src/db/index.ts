import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function buildPoolConfig() {
  const isServerless = Boolean(
    process.env['VERCEL'] || process.env['AWS_LAMBDA_FUNCTION_NAME']
  );

  const poolSettings = {
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 10000 : 30000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: isServerless,
  };

  const databaseUrl = process.env['DATABASE_URL'];

  if (databaseUrl) {
    return {
      connectionString: databaseUrl,
      ...poolSettings,
    };
  }

  const sqlHost = process.env['SQL_HOST'];

  if (!sqlHost) {
    throw new Error('DATABASE_URL or SQL_HOST must be configured.');
  }

  const isUnixSocket = sqlHost.startsWith('/');
  const rawPort = process.env['SQL_PORT'];
  const sqlPort = rawPort ? Number(rawPort) : 5432;
  const sslMode = process.env['SQL_SSL']?.trim().toLowerCase();
  const useSsl = !isUnixSocket && (sslMode === 'true' || sslMode === 'require');

  return {
    host: sqlHost,
    ...(isUnixSocket ? {} : {
      port: Number.isFinite(sqlPort) ? sqlPort : 5432,
    }),
    user: process.env['SQL_USER'],
    password: process.env['SQL_PASSWORD'],
    database: process.env['SQL_DB_NAME'],
    ssl: useSsl ? { rejectUnauthorized: true } : false,
    ...poolSettings,
  };
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool(buildPoolConfig());

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }

  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });

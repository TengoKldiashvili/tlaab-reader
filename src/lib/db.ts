import postgres from 'postgres';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { getDatabaseUrl } from './env';

// Cloudflare Workers do not support persistent TCP connections.
// Each Worker invocation gets a fresh connection. In order to reuse the database
// client instance during the same invocation lifecycle, we cache clients by
// connection string in a global map.
const globalForDb = globalThis as unknown as {
  clients: Map<string, postgres.Sql> | undefined;
};

if (!globalForDb.clients) {
  globalForDb.clients = new Map();
}

const dbUrl = getDatabaseUrl();

export function sanitizeErrorMessage(message: string): string {
  // Regex to match database connection string passwords and mask them
  return message.replace(/(postgres(?:ql)?:\/\/([^:]+):)([^@]+)(@)/g, '$1****$4');
}

export function logErrorSafely(prefix: string, error: unknown): void {
  if (error instanceof Error) {
    const cleanMessage = sanitizeErrorMessage(error.message);
    const cleanStack = error.stack ? sanitizeErrorMessage(error.stack) : '';
    console.error(`${prefix} ${cleanMessage}\nStack: ${cleanStack}`);
  } else if (typeof error === 'string') {
    console.error(`${prefix} ${sanitizeErrorMessage(error)}`);
  } else {
    console.error(prefix, error);
  }
}

export function resolveConnectionString(mockContext?: unknown) {
  let connectionString = dbUrl;
  let isHyperdrive = false;

  try {
    const context = (mockContext || getCloudflareContext()) as {
      env?: {
        HYPERDRIVE?: {
          connectionString?: string;
        };
      };
    } | undefined;
    if (context?.env?.HYPERDRIVE?.connectionString) {
      connectionString = context.env.HYPERDRIVE.connectionString;
      isHyperdrive = true;
    }
  } catch {
    // getCloudflareContext() will throw outside of request context (e.g. build, local scripts, unit tests)
  }

  return { connectionString, isHyperdrive };
}

export function getDbConfig(
  url: string,
  isProduction: boolean,
  disableSsl: boolean = false,
  isHyperdrive: boolean = false
) {
  try {
    const parsed = new URL(url);
    if (isProduction && parsed.hostname.endsWith('pooler.supabase.com')) {
      if (parsed.port === '5432') {
        throw new Error(
          'FATAL: Cloudflare production must use Supabase Transaction Pooler URL on port 6543, not Session Pooler on port 5432.'
        );
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('port 6543')) {
      throw err;
    }
  }

  // Hyperdrive connects securely to the origin, so the local workerd client driver
  // connection to the Hyperdrive local proxy socket must not use SSL.
  const useSsl = isProduction && !disableSsl && !isHyperdrive;

  return {
    ssl: useSsl ? ('require' as const) : undefined,
    // Supabase transaction pooler and Hyperdrive require prepare: false
    prepare: false,
    // Cloudflare Workers: keep connections minimal
    max: isProduction ? 1 : 10,
    // Idle connection timeout in seconds
    idle_timeout: isProduction ? 2 : 20,
    // Connection acquisition timeout
    connect_timeout: isProduction ? 3 : 10,
    // Query timeout to prevent worker hangs
    ...(isProduction ? { options: { statement_timeout: '4000' } } : {}),
  };
}

function getDbClient(): postgres.Sql {
  const { connectionString, isHyperdrive } = resolveConnectionString();
  const isProduction = process.env.NODE_ENV === 'production';

  let client = globalForDb.clients!.get(connectionString);
  if (!client) {
    const config = getDbConfig(
      connectionString,
      isProduction,
      process.env.DB_DISABLE_SSL === 'true',
      isHyperdrive
    );
    client = postgres(connectionString, config);
    globalForDb.clients!.set(connectionString, client);
  }

  return client;
}

export const sql = new Proxy((() => {}) as unknown as postgres.Sql, {
  apply(target, thisArg, argumentsList) {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      return Promise.resolve(Object.assign([], { count: 0 }));
    }
    const client = getDbClient();
    return Reflect.apply(client, thisArg, argumentsList);
  },
  get(target, prop, receiver) {
    if (process.env.NEXT_PHASE === 'phase-production-build') {
      if (prop === 'begin') {
        return async <T>(cb: (sql: postgres.Sql) => T | Promise<T>): Promise<T> => cb(sql);
      }
      return () => Promise.resolve(Object.assign([], { count: 0 }));
    }
    const client = getDbClient();
    const value = Reflect.get(client, prop, receiver);
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  }
});



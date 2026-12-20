/**
 * Retrieves and validates the SESSION_SECRET environment variable.
 * Throws a fatal error if it is missing or shorter than 32 characters.
 */
export function getSecretString(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('FATAL: SESSION_SECRET environment variable is missing or is shorter than 32 characters.');
  }
  return secret;
}

/**
 * Retrieves and validates the DATABASE_URL environment variable.
 * Throws a fatal error in production if missing.
 * In other environments, prints a warning and falls back to local default.
 */
export function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL: DATABASE_URL environment variable is missing.');
    } else if (process.env.NODE_ENV !== 'test') {
      console.warn('⚠️ Warning: DATABASE_URL is not set. Falling back to local default postgresql://localhost:5432/tlaab.');
    }
    return 'postgresql://localhost:5432/tlaab';
  }

  return databaseUrl;
}


/**
 * Zero-dependency structured logger with ISO-8601 timestamps for Express routes
 * and server lifecycle events.
 */

type LogLevel = 'INFO' | 'WARN' | 'ERROR';

function serializeContext(context: unknown): string {
  if (context === undefined) return '';
  if (context instanceof Error) {
    return ` | error=${context.message}`;
  }
  try {
    return ` | ${JSON.stringify(context)}`;
  } catch {
    return ` | ${String(context)}`;
  }
}

function writeLog(level: LogLevel, message: string, context?: unknown): void {
  const line = `[${new Date().toISOString()}] [${level}] ${message}${serializeContext(context)}`;
  if (level === 'ERROR') {
    process.stderr.write(`${line}\n`);
  } else if (level === 'WARN') {
    process.stderr.write(`${line}\n`);
  } else {
    process.stdout.write(`${line}\n`);
  }
}

/** Structured server logger supporting `info`, `warn`, and `error` levels. */
export const logger = {
  /** Logs an informational server event with an ISO timestamp. */
  info(message: string, context?: unknown): void {
    writeLog('INFO', message, context);
  },

  /** Logs a non-fatal warning with an ISO timestamp. */
  warn(message: string, context?: unknown): void {
    writeLog('WARN', message, context);
  },

  /** Logs a server error with an ISO timestamp and optional error context. */
  error(message: string, context?: unknown): void {
    writeLog('ERROR', message, context);
  },
};

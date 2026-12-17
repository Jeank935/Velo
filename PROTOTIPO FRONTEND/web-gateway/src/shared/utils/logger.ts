type LogLevel = 'info' | 'warn' | 'error';

export const logger = {
  log(level: LogLevel, module: string, message: string, meta?: Record<string, unknown>) {
    if (import.meta.env.DEV) {
      const payload = meta ? { module, message, ...meta } : { module, message };
      console[level](`[LOJAGAS:${module}]`, payload);
    }
  },
  info(module: string, message: string, meta?: Record<string, unknown>) {
    this.log('info', module, message, meta);
  },
  warn(module: string, message: string, meta?: Record<string, unknown>) {
    this.log('warn', module, message, meta);
  },
  error(module: string, message: string, meta?: Record<string, unknown>) {
    this.log('error', module, message, meta);
  },
};

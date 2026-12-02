type Level = "debug" | "info" | "warn" | "error";

type Fields = Readonly<Record<string, unknown>>;

export type Logger = {
  readonly debug: (args: { msg: string; fields?: Fields }) => void;
  readonly info: (args: { msg: string; fields?: Fields }) => void;
  readonly warn: (args: { msg: string; fields?: Fields }) => void;
  readonly error: (args: { msg: string; fields?: Fields }) => void;
  readonly child: (fields: Fields) => Logger;
};

const sinks: Record<Level, (line: string) => void> = {
  debug: (line) => globalThis.console.debug(line),
  info: (line) => globalThis.console.info(line),
  warn: (line) => globalThis.console.warn(line),
  error: (line) => globalThis.console.error(line),
};

export function createLogger(base: Fields): Logger {
  const write =
    (level: Level) =>
    ({ msg, fields }: { msg: string; fields?: Fields }): void => {
      sinks[level](JSON.stringify({ ts: new Date().toISOString(), level, msg, ...base, ...fields }));
    };
  return {
    debug: write("debug"),
    info: write("info"),
    warn: write("warn"),
    error: write("error"),
    child: (fields) => createLogger({ ...base, ...fields }),
  };
}

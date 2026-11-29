// Typed outcome for expected failures: the caller decides what to show, nothing is thrown for business cases.
export type Result<T> = { ok: true; value: T } | { ok: false; message: string };

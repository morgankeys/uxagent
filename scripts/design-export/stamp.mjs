// When an export ran. Every exported file says so, so that a copy taken to another tool can
// be told from a newer one. One time per run, in UTC.
//
// SOURCE_DATE_EPOCH (seconds since 1970, the convention for reproducible builds) fixes the
// time, so that the same sources give the same bytes when that matters.
const fixed = process.env.SOURCE_DATE_EPOCH;
export const EXPORTED_AT = fixed !== undefined && fixed !== '' && Number.isFinite(Number(fixed)) ? new Date(Number(fixed) * 1000) : new Date();

const iso = EXPORTED_AT.toISOString();
// "2026-12-01 at 23:50 UTC"
export const STAMP = `${iso.slice(0, 10)} at ${iso.slice(11, 16)} UTC`;

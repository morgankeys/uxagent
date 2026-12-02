// A small zip reader: enough for Figma's variable exports. Reads the central directory,
// then each entry's data. Handles stored (method 0) and deflated (method 8) entries and
// rejects everything else with a message a person can act on. No dependencies.
import { crc32, inflateRawSync } from 'node:zlib';

const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

export class ZipError extends Error {}

// Returns [{ name, data }] for every file entry (directories and macOS metadata skipped).
// `label` names the zip in error messages.
export function readZip(buf, label = 'zip') {
  const fail = (msg) => {
    throw new ZipError(`${label}: ${msg}`);
  };
  if (buf.length < 22) fail('not a zip file (too short).');

  // The end-of-central-directory record sits at the end, after an optional comment of up
  // to 65535 bytes. Search backwards for its signature.
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 0xffff); i--) {
    if (buf.readUInt32LE(i) === EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) fail('not a zip file (no end-of-central-directory record).');

  const count = buf.readUInt16LE(eocd + 10);
  const size = buf.readUInt32LE(eocd + 12);
  const start = buf.readUInt32LE(eocd + 16);
  if (count === 0xffff || size === 0xffffffff || start === 0xffffffff) {
    fail('uses the zip64 format, which this reader does not handle. Re-export it from Figma, or unzip it into unpacked/<collection>/ by hand.');
  }
  if (buf.readUInt16LE(eocd + 4) !== 0 || buf.readUInt16LE(eocd + 6) !== 0) {
    fail('is split across several files. Export it again as one zip.');
  }
  if (start + size > buf.length) fail('is truncated (central directory runs past the end of the file).');

  const entries = [];
  let p = start;
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== CENTRAL) fail('has a damaged central directory.');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const compressed = buf.readUInt32LE(p + 20);
    const uncompressed = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString(flags & 0x800 ? 'utf8' : 'latin1', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/') || name.startsWith('__MACOSX/') || name.split('/').pop() === '.DS_Store') continue;
    if (flags & 0x1) fail(`entry ${name} is encrypted. Export it again without a password.`);
    if (method !== 0 && method !== 8) {
      fail(`entry ${name} uses compression method ${method}. Only stored (0) and deflated (8) entries are supported; re-save the zip with standard compression.`);
    }

    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== LOCAL) fail(`entry ${name} has a damaged local header.`);
    const dataStart = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
    if (dataStart + compressed > buf.length) fail(`entry ${name} is truncated.`);
    const raw = buf.subarray(dataStart, dataStart + compressed);
    let data;
    try {
      data = method === 0 ? Buffer.from(raw) : inflateRawSync(raw);
    } catch (err) {
      fail(`entry ${name} could not be inflated: ${err.message}`);
    }
    if (data.length !== uncompressed || crc32(data) !== crc) fail(`entry ${name} is corrupt (size or checksum mismatch).`);
    entries.push({ name, data });
  }
  return entries;
}

// A zip entry name, made safe to write under a folder: forward slashes, no absolute
// paths, no `..`. Returns null for a name that would escape the folder.
export function safeEntryPath(name) {
  const parts = name.replace(/\\/g, '/').split('/').filter((s) => s && s !== '.');
  if (!parts.length || parts.includes('..') || /^[a-z]:$/i.test(parts[0])) return null;
  return parts.join('/');
}

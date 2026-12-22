// Store-only zip and ustar gzip, enough to hand a platform a zip or a .tgz
// without a native zip binary. No dependencies beyond Node 18+.
import { crc32, gzipSync } from "node:zlib";

// A zip keeps a time with no time zone. It is written in UTC, so that the same export time
// gives the same bytes wherever the export runs.
const dosTime = (date) => {
  const t = ((date.getUTCHours() & 0x1f) << 11) | ((date.getUTCMinutes() & 0x3f) << 5) | ((date.getUTCSeconds() / 2) & 0x1f);
  const d = (((date.getUTCFullYear() - 1980) & 0x7f) << 9) | (((date.getUTCMonth() + 1) & 0xf) << 5) | (date.getUTCDate() & 0x1f);
  return { t, d };
};

export function zipStore(files, date = new Date()) {
  const { t, d } = dosTime(date);
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    const nameBuf = Buffer.from(name.replace(/\\/g, "/"));
    const crc = crc32(data);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(t, 10);
    local.writeUInt16LE(d, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    locals.push(local, data);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(t, 12);
    central.writeUInt16LE(d, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    centrals.push(central);
    offset += local.length + data.length;
  }
  const centralBuf = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length, 8);
  end.writeUInt16LE(centrals.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuf, end]);
}

function octal(value, length) {
  const text = value.toString(8).padStart(length - 1, "0");
  const buf = Buffer.alloc(length);
  buf.write(text, 0, length - 1);
  return buf;
}

// A ustar header holds a path as a name of up to 100 bytes and, when the path is longer, the
// folders before it as a prefix of up to 155. A path that fits neither way is refused: cut
// short, it would unpack as a different file.
function tarPath(path) {
  if (Buffer.byteLength(path) <= 100) return { name: path, prefix: "" };
  for (let at = path.indexOf("/"); at !== -1; at = path.indexOf("/", at + 1)) {
    const prefix = path.slice(0, at);
    const name = path.slice(at + 1);
    if (name && Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(name) <= 100) return { name, prefix };
  }
  throw new Error(`The path ${path} is too long for a tarball. Give the file a shorter name.`);
}

function tarHeader(path, size) {
  const buf = Buffer.alloc(512);
  const { name, prefix } = tarPath(path.replace(/\\/g, "/"));
  buf.write(name, 0);
  buf.write(prefix, 345);
  octal(0o644, 8).copy(buf, 100);
  octal(0, 8).copy(buf, 108);
  octal(0, 8).copy(buf, 116);
  octal(size, 12).copy(buf, 124);
  octal(0, 12).copy(buf, 136);
  buf.fill(0x20, 148, 156);
  buf.write("0", 156);
  buf.write("ustar", 257);
  buf.write("00", 263);
  let sum = 0;
  for (const byte of buf) sum += byte;
  const checksum = sum.toString(8).padStart(6, "0");
  buf.write(checksum, 148, 6);
  buf[154] = 0;
  buf[155] = 0x20;
  return buf;
}

export function tarGz(files) {
  const chunks = [];
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    chunks.push(tarHeader(name, data.length), data, Buffer.alloc((512 - (data.length % 512)) % 512));
  }
  chunks.push(Buffer.alloc(1024));
  return gzipSync(Buffer.concat(chunks));
}

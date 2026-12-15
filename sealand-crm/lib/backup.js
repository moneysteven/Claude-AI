// A full backup of the data folder as one .zip file, and reading it back.
//
// The backup holds everything: customers, sales, the team (with their
// password hashes and two-step keys), settings, the security log and the
// assistant's conversations and photos. Folders starting with "_" (old data
// set aside by a restore) are left out. Plain ZIP (deflate), readable by any
// unzip tool; files over 4 GB aren't supported, which a CRM's data never
// reaches.

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function listFiles(dir, base = "") {
  const out = [];
  for (const entry of fs.readdirSync(path.join(dir, base), { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!entry.name.startsWith("_")) out.push(...listFiles(dir, rel));
    } else if (entry.isFile() && !entry.name.endsWith(".tmp")) {
      out.push(rel);
    }
  }
  return out.sort();
}

function dosDateTime(d) {
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | Math.floor(d.getSeconds() / 2);
  const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

// Writes the zip to a writable stream (an HTTP response or a file),
// one file at a time, waiting when the stream is full.
async function writeZip(dir, out) {
  const central = [];
  let offset = 0;
  const write = (buf) =>
    new Promise((resolve, reject) => {
      offset += buf.length;
      if (out.write(buf)) return resolve();
      out.once("drain", resolve);
      out.once("error", reject);
    });

  for (const rel of listFiles(dir)) {
    const full = path.join(dir, rel);
    let data;
    try {
      data = fs.readFileSync(full);
    } catch {
      continue; // removed while the backup was running
    }
    const stat = fs.statSync(full);
    const packed = zlib.deflateRawSync(data);
    const crc = zlib.crc32(data) >>> 0;
    const name = Buffer.from(rel, "utf8");
    const { time, date } = dosDateTime(stat.mtime);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // version needed
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    const at = offset;
    await write(local);
    await write(name);
    await write(packed);
    central.push({ name, crc, packed: packed.length, size: data.length, time, date, at });
  }

  const start = offset;
  for (const f of central) {
    const h = Buffer.alloc(46);
    h.writeUInt32LE(0x02014b50, 0);
    h.writeUInt16LE(20, 4); // made by
    h.writeUInt16LE(20, 6); // needed
    h.writeUInt16LE(0x0800, 8);
    h.writeUInt16LE(8, 10);
    h.writeUInt16LE(f.time, 12);
    h.writeUInt16LE(f.date, 14);
    h.writeUInt32LE(f.crc, 16);
    h.writeUInt32LE(f.packed, 20);
    h.writeUInt32LE(f.size, 24);
    h.writeUInt16LE(f.name.length, 28);
    h.writeUInt32LE(f.at, 42);
    await write(h);
    await write(f.name);
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length, 8);
  end.writeUInt16LE(central.length, 10);
  end.writeUInt32LE(offset - start, 12);
  end.writeUInt32LE(start, 16);
  await write(end);
  return { files: central.length, bytes: offset };
}

// Reads a backup made by writeZip (or any plain ZIP without encryption):
// returns [{ name, data }]. Refuses names that would land outside the folder.
function readZip(buf) {
  let endAt = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      endAt = i;
      break;
    }
  }
  if (endAt < 0) throw new Error("That isn't a ZIP file (or it's damaged).");
  const count = buf.readUInt16LE(endAt + 10);
  let p = buf.readUInt32LE(endAt + 16);
  const files = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error("The backup's file list is damaged.");
    const method = buf.readUInt16LE(p + 10);
    const crc = buf.readUInt32LE(p + 16);
    const packedSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localAt = buf.readUInt32LE(p + 42);
    const name = buf.toString("utf8", p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith("/")) continue; // a folder entry
    if (path.isAbsolute(name) || name.split(/[\\/]/).includes("..")) throw new Error(`Unsafe file name in the backup: ${name}`);
    const lNameLen = buf.readUInt16LE(localAt + 26);
    const lExtraLen = buf.readUInt16LE(localAt + 28);
    const dataAt = localAt + 30 + lNameLen + lExtraLen;
    const packed = buf.subarray(dataAt, dataAt + packedSize);
    const data = method === 8 ? zlib.inflateRawSync(packed) : method === 0 ? Buffer.from(packed) : null;
    if (!data) throw new Error(`${name} uses a compression this tool can't read.`);
    if ((zlib.crc32(data) >>> 0) !== crc) throw new Error(`${name} is damaged in the backup.`);
    files.push({ name, data });
  }
  return files;
}

module.exports = { writeZip, readZip, listFiles };

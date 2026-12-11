const utf8 = new TextEncoder();
const localHeaderSize = 30;
const centralHeaderSize = 46;
const endRecordSize = 22;
const zip16Limit = 0xffff;
const zip32Limit = 0xffff_ffff;

const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) {
    value = (value >>> 1) ^ (value & 1 ? 0xedb8_8320 : 0);
  }
  return value;
});

function crc32(bytes: Uint8Array) {
  let crc = 0xffff_ffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 0xff];
  return (crc ^ 0xffff_ffff) >>> 0;
}

function writeEntryFields(header: DataView, offset: number, crc: number, size: number, nameLength: number) {
  header.setUint16(offset, 20, true);
  header.setUint16(offset + 2, 0x0800, true); // UTF-8 name.
  // The initialized zero fields give stored compression and midnight.
  header.setUint16(offset + 8, 0x0021, true); // 1980-01-01 in DOS date format.
  header.setUint32(offset + 10, crc, true);
  header.setUint32(offset + 14, size, true);
  header.setUint32(offset + 18, size, true);
  header.setUint16(offset + 22, nameLength, true);
}

function encodeName(name: string) {
  if (name.includes("\\") || name.includes("\0") || /^[a-z]:/iu.test(name)
    || name.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Invalid ZIP entry path.");
  }
  const bytes = utf8.encode(name);
  if (bytes.byteLength > zip16Limit) throw new Error("ZIP entry name is too long.");
  return bytes;
}

export async function makeZip(files: readonly { name: string; data: Blob | string }[]): Promise<Blob> {
  if (files.length >= zip16Limit) throw new Error("Too many files for a standard ZIP archive.");
  const entries: BlobPart[] = [];
  const directory: BlobPart[] = [];
  const names = new Set<string>();
  let localSize = 0;
  let centralSize = 0;

  for (const { name, data } of files) {
    if (names.has(name)) throw new Error("ZIP entry names must be unique.");
    names.add(name);
    const nameBytes = encodeName(name);
    const content = typeof data === "string" ? utf8.encode(data) : data;
    const size = content instanceof Uint8Array ? content.byteLength : content.size;
    const localRecordSize = localHeaderSize + nameBytes.byteLength + size;
    const centralRecordSize = centralHeaderSize + nameBytes.byteLength;
    if (localSize + localRecordSize + centralSize + centralRecordSize + endRecordSize >= zip32Limit) {
      throw new Error("Files exceed the size limit of a standard ZIP archive.");
    }
    const bytes = content instanceof Uint8Array ? content : new Uint8Array(await content.arrayBuffer());
    const crc = crc32(bytes);

    const local = new DataView(new ArrayBuffer(localHeaderSize));
    local.setUint32(0, 0x0403_4b50, true);
    writeEntryFields(local, 4, crc, size, nameBytes.byteLength);
    entries.push(local.buffer, nameBytes, content);

    const central = new DataView(new ArrayBuffer(centralHeaderSize));
    central.setUint32(0, 0x0201_4b50, true);
    central.setUint16(4, 20, true);
    writeEntryFields(central, 6, crc, size, nameBytes.byteLength);
    central.setUint32(42, localSize, true);
    directory.push(central.buffer, nameBytes);

    localSize += localRecordSize;
    centralSize += centralRecordSize;
  }

  const end = new DataView(new ArrayBuffer(endRecordSize));
  end.setUint32(0, 0x0605_4b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, localSize, true);
  return new Blob([...entries, ...directory, end.buffer], { type: "application/zip" });
}

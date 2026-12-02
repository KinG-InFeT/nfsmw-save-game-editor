// PC career save container of NFS: Most Wanted (2005): header, integrity checks and sealing.
// Layout and checksum rules from eatincrispies/MW-Save-Editor (MIT License, see THIRD_PARTY_NOTICES.txt).

const FILE_SIZE = 0xf86c;
const MAGIC = [0x32, 0x30, 0x43, 0x4d]; // "20CM"
const PROFILE_SIZE_OFFSET = 0x0c;
const PROFILE_OFFSET = 0x24;
const PROFILE_SIZE = 0xf848;
const INFO_OFFSET = 0x1c;
const INFO_SIZE = 8;
const HEADER_SIGNED_SIZE = 0x18;
const INFO_SIGNATURE = 0x10;
const PROFILE_SIGNATURE = 0x14;
const HEADER_SIGNATURE = 0x18;
const GAMEPLAY_OFFSET = 0x34;
const GAMEPLAY_SIZE = 0x4000;
const HASH_SIZE = 16;
const PROFILE_HASH = FILE_SIZE - HASH_SIZE;

const MD5_SHIFTS = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
const MD5_K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32));

function md5(bytes) {
  const length = bytes.length;
  const padded = new Uint8Array(((length + 72) >>> 6) << 6);
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, (length * 8) >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(length / 2 ** 29), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  for (let offset = 0; offset < padded.length; offset += 64) {
    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;
    for (let i = 0; i < 64; i++) {
      let f;
      let g;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const shift = MD5_SHIFTS[(i >> 4) * 4 + (i & 3)];
      const x = (a + f + MD5_K[i] + view.getUint32(offset + g * 4, true)) | 0;
      a = d;
      d = c;
      c = b;
      b = (b + ((x << shift) | (x >>> (32 - shift)))) | 0;
    }
    a0 = (a0 + a) | 0;
    b0 = (b0 + b) | 0;
    c0 = (c0 + c) | 0;
    d0 = (d0 + d) | 0;
  }

  const digest = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((word, i) => digest.setUint32(i * 4, word, true));
  return new Uint8Array(digest.buffer);
}

// MSB-first CRC32 (polynomial 0x04C11DB7) seeded with the first four bytes, as the game signs its blocks.
const SIGNATURE_TABLE = Array.from({ length: 256 }, (_, i) => {
  let value = i << 24;
  for (let bit = 0; bit < 8; bit++) {
    value = value & 0x80000000 ? (value << 1) ^ 0x04c11db7 : value << 1;
  }
  return value >>> 0;
});

function signature(bytes) {
  let value = ~((bytes[0] << 24) | (bytes[1] << 16) | (bytes[2] << 8) | bytes[3]) >>> 0;
  for (let i = 4; i < bytes.length; i++) {
    value = (((value << 8) | bytes[i]) ^ SIGNATURE_TABLE[value >>> 24]) >>> 0;
  }
  return ~value >>> 0;
}

function view(bytes) {
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
}

function sameBytes(a, b) {
  return a.every((byte, i) => byte === b[i]);
}

const gameplayHash = (bytes) => md5(bytes.subarray(GAMEPLAY_OFFSET + HASH_SIZE, GAMEPLAY_OFFSET + GAMEPLAY_SIZE));
const profileHash = (bytes) => md5(bytes.subarray(GAMEPLAY_OFFSET, PROFILE_HASH));

// A PC save of the right size and layout, whatever the state of its checksums.
export function hasSaveHeader(bytes) {
  return bytes.length === FILE_SIZE
    && MAGIC.every((byte, i) => bytes[i] === byte)
    && view(bytes).getUint32(4, true) === FILE_SIZE
    && view(bytes).getUint32(PROFILE_SIZE_OFFSET, true) === PROFILE_SIZE;
}

// The checks the game makes when it loads a profile.
export function isValidSave(bytes) {
  return hasSaveHeader(bytes)
    && sameBytes(gameplayHash(bytes), bytes.subarray(GAMEPLAY_OFFSET, GAMEPLAY_OFFSET + HASH_SIZE))
    && sameBytes(profileHash(bytes), bytes.subarray(PROFILE_HASH));
}

// Recompute every hash and signature, in the order each one covers the previous ones.
export function seal(bytes) {
  const data = view(bytes);
  bytes.set(gameplayHash(bytes), GAMEPLAY_OFFSET);
  bytes.set(profileHash(bytes), PROFILE_HASH);
  data.setUint32(INFO_SIGNATURE, signature(bytes.subarray(INFO_OFFSET, INFO_OFFSET + INFO_SIZE)), true);
  data.setUint32(PROFILE_SIGNATURE, signature(bytes.subarray(PROFILE_OFFSET, PROFILE_OFFSET + PROFILE_SIZE)), true);
  data.setUint32(HEADER_SIGNATURE, signature(bytes.subarray(0, HEADER_SIGNED_SIZE)), true);
}

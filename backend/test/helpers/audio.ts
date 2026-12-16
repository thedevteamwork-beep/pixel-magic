// Audio files built in memory for tests (no binary fixtures are committed).

/** A mono 16 kHz 16-bit WAV of `seconds` of silence (byte rate 32000). */
export function wav(
  seconds: number,
  opts: { dataSizeField?: number; listChunk?: boolean } = {},
): Buffer {
  const byteRate = 32000;
  const dataSize = Math.round(seconds * byteRate);
  const list = opts.listChunk
    ? Buffer.concat([
        Buffer.from("LIST"),
        u32le(5),
        Buffer.from("abcde"),
        Buffer.from([0]), // padding to even
      ])
    : Buffer.alloc(0);
  const fmt = Buffer.concat([
    Buffer.from("fmt "),
    u32le(16),
    u16le(1), // PCM
    u16le(1), // mono
    u32le(16000),
    u32le(byteRate),
    u16le(2),
    u16le(16),
  ]);
  const data = Buffer.concat([
    Buffer.from("data"),
    u32le(opts.dataSizeField ?? dataSize),
    Buffer.alloc(dataSize),
  ]);
  const body = Buffer.concat([Buffer.from("WAVE"), fmt, list, data]);
  return Buffer.concat([Buffer.from("RIFF"), u32le(body.length), body]);
}

const MP3_FRAME_BYTES = 417; // MPEG 1 layer III, 128 kbps, 44.1 kHz, no padding

/** One MPEG 1 layer III frame header: 128 kbps, 44.1 kHz, joint stereo. */
const MP3_HEADER = Buffer.from([0xff, 0xfb, 0x90, 0x40]);

/** `frames` MP3 frames (1152 samples each at 44.1 kHz), optionally after an ID3v2 tag and with a Xing header in the first. */
export function mp3(
  frames: number,
  opts: { id3Bytes?: number; xing?: boolean } = {},
): Buffer {
  const parts: Buffer[] = [];
  if (opts.id3Bytes !== undefined) {
    const size = opts.id3Bytes;
    parts.push(
      Buffer.from([
        0x49,
        0x44,
        0x33,
        3,
        0,
        0,
        (size >> 21) & 0x7f,
        (size >> 14) & 0x7f,
        (size >> 7) & 0x7f,
        size & 0x7f,
      ]),
      Buffer.alloc(size),
    );
  }
  for (let i = 0; i < frames; i++) {
    const frame = Buffer.alloc(MP3_FRAME_BYTES);
    MP3_HEADER.copy(frame);
    if (i === 0 && opts.xing) {
      // After the 4 byte header and 32 bytes of side info: "Xing", flags (frames present), frame count.
      frame.write("Xing", 36, "ascii");
      frame.writeUInt32BE(1, 40);
      frame.writeUInt32BE(frames, 44);
    }
    parts.push(frame);
  }
  return Buffer.concat(parts);
}

function u16le(n: number): Buffer {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(n);
  return b;
}

function u32le(n: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
}

/** How much of the start of an audio file `audioDuration` reads: a WAV header, or an MP3's ID3 tag (cover art can be large) and first frames. */
export const AUDIO_HEADER_BYTES = 1024 * 1024;

const UINT32_UNKNOWN = 0xffffffff;

/**
 * The length in seconds of a WAV file, from its `fmt ` chunk (byte rate) and
 * its `data` chunk (size), read from the start of the file in `bytes`.
 * `fileSize` is the whole file: a streamed WAV states a data size of 0 or
 * 0xFFFFFFFF, and then the data is everything after its header. Null when
 * it isn't a WAV or the chunks are not in `bytes`.
 */
export function wavDuration(bytes: Buffer, fileSize: number): number | null {
  // 1. RIFF header: "RIFF", size, "WAVE".
  if (bytes.length < 12) return null;
  if (bytes.toString("ascii", 0, 4) !== "RIFF") return null;
  if (bytes.toString("ascii", 8, 12) !== "WAVE") return null;

  // 2. Walk the chunks: each is an id, a size and the data, padded to even.
  let byteRate = 0;
  let at = 12;
  while (at + 8 <= bytes.length) {
    const id = bytes.toString("ascii", at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    const body = at + 8;
    if (id === "fmt ") {
      // format (2), channels (2), sample rate (4), byte rate (4)
      if (body + 12 > bytes.length) return null;
      byteRate = bytes.readUInt32LE(body + 8);
    } else if (id === "data") {
      if (byteRate <= 0) return null;
      const rest = fileSize - body;
      const dataSize = size === 0 || size === UINT32_UNKNOWN ? rest : size;
      // A data size past the end of the file is a cut-off file: count what is there.
      const bytesOfAudio = Math.min(dataSize, rest);
      return bytesOfAudio > 0 ? bytesOfAudio / byteRate : null;
    }
    at = body + size + (size % 2);
  }
  return null;
}

// MPEG audio layer III only (every .mp3). Index = the header's bitrate or sample rate index.
const BITRATES_V1 = [
  0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320,
];
const BITRATES_V2 = [
  0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160,
];
const SAMPLE_RATES = {
  1: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  2.5: [11025, 12000, 8000],
} as const;

type Mp3Frame = {
  bitrate: number; // bits per second
  sampleRate: number;
  samplesPerFrame: number;
  frameBytes: number;
  sideInfoBytes: number;
  crc: boolean;
};

/** Reads an MPEG layer III frame header at `at`, or null when there isn't a valid one. */
function mp3Frame(bytes: Buffer, at: number): Mp3Frame | null {
  if (at + 4 > bytes.length) return null;
  const b1 = bytes[at + 1]!;
  const b2 = bytes[at + 2]!;
  const b3 = bytes[at + 3]!;
  // 1. 11 bits of sync.
  if (bytes[at] !== 0xff || (b1 & 0xe0) !== 0xe0) return null;
  // 2. version (MPEG 1, 2 or 2.5) and layer III.
  const versionBits = (b1 >> 3) & 3;
  const version =
    versionBits === 3
      ? 1
      : versionBits === 2
        ? 2
        : versionBits === 0
          ? 2.5
          : null;
  if (version === null) return null;
  if (((b1 >> 1) & 3) !== 1) return null;
  // 3. bitrate and sample rate indexes in range.
  const bitrateIndex = b2 >> 4;
  const sampleIndex = (b2 >> 2) & 3;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleIndex === 3)
    return null;
  const kbps = (version === 1 ? BITRATES_V1 : BITRATES_V2)[bitrateIndex]!;
  const sampleRate = SAMPLE_RATES[version][sampleIndex]!;
  const padding = (b2 >> 1) & 1;
  const mono = b3 >> 6 === 3;
  const samplesPerFrame = version === 1 ? 1152 : 576;
  const frameBytes =
    Math.floor(((samplesPerFrame / 8) * (kbps * 1000)) / sampleRate) + padding;
  const sideInfoBytes = version === 1 ? (mono ? 17 : 32) : mono ? 9 : 17;
  return {
    bitrate: kbps * 1000,
    sampleRate,
    samplesPerFrame,
    frameBytes,
    sideInfoBytes,
    crc: (b1 & 1) === 0,
  };
}

/**
 * The length in seconds of an MP3, from the start of the file in `bytes`:
 * skips an ID3v2 tag, finds the first frame, then uses the frame count in a
 * Xing/Info header when there is one. Without it the length is estimated as
 * a constant bitrate file: (file size - tag) * 8 / bitrate. A variable
 * bitrate file without a Xing header therefore gets an approximate length
 * (it can be off by a lot); nothing short of reading every frame is exact.
 * Null when it isn't an MP3 or the first frame is not in `bytes`.
 */
export function mp3Duration(bytes: Buffer, fileSize: number): number | null {
  // 1. Skip an ID3v2 tag: "ID3", version, flags, then a 28-bit "syncsafe" size.
  let start = 0;
  if (bytes.length >= 10 && bytes.toString("ascii", 0, 3) === "ID3") {
    const size =
      ((bytes[6]! & 0x7f) << 21) |
      ((bytes[7]! & 0x7f) << 14) |
      ((bytes[8]! & 0x7f) << 7) |
      (bytes[9]! & 0x7f);
    const footer = (bytes[5]! & 0x10) !== 0 ? 10 : 0;
    start = 10 + size + footer;
  }

  // 2. Find the first valid frame: its header, and a second header where the first frame ends.
  let frameAt = -1;
  let frame: Mp3Frame | null = null;
  const scanEnd = Math.min(bytes.length - 4, start + 8192);
  for (let at = start; at <= scanEnd; at++) {
    const candidate = mp3Frame(bytes, at);
    if (!candidate) continue;
    const next = at + candidate.frameBytes;
    // Past the bytes we have, the first header has to do; inside them the next must be a frame too.
    if (next + 4 <= bytes.length && !mp3Frame(bytes, next)) continue;
    frameAt = at;
    frame = candidate;
    break;
  }
  if (!frame) return null;

  // 3. A Xing or Info header sits after the side info and counts the frames.
  const xing = frameAt + 4 + (frame.crc ? 2 : 0) + frame.sideInfoBytes;
  if (xing + 12 <= bytes.length) {
    const tag = bytes.toString("ascii", xing, xing + 4);
    if (tag === "Xing" || tag === "Info") {
      const flags = bytes.readUInt32BE(xing + 4);
      const frames = bytes.readUInt32BE(xing + 8);
      if (flags & 1 && frames > 0) {
        return (frames * frame.samplesPerFrame) / frame.sampleRate;
      }
    }
  }

  // 4. No frame count: estimate as constant bitrate.
  const audioBytes = fileSize - frameAt;
  return audioBytes > 0 ? (audioBytes * 8) / frame.bitrate : null;
}

/**
 * The length in seconds of a WAV or MP3, read from the start of the file in
 * `bytes` (see AUDIO_HEADER_BYTES); `fileSize` is the whole file. Null when
 * it is neither or can't be read.
 */
export function audioDuration(bytes: Buffer, fileSize: number): number | null {
  const wav = wavDuration(bytes, fileSize);
  if (wav) return wav;
  return mp3Duration(bytes, fileSize);
}

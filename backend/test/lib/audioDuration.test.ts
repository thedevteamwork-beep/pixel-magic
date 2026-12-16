import { describe, expect, it } from "vitest";
import {
  audioDuration,
  mp3Duration,
  wavDuration,
} from "../../src/lib/audioDuration.js";
import { mp3, wav } from "../helpers/audio.js";

describe("wavDuration", () => {
  it("reads the data size over the byte rate", () => {
    const file = wav(3);
    expect(wavDuration(file, file.length)).toBeCloseTo(3, 5);
  });

  it("skips chunks between fmt and data", () => {
    const file = wav(2, { listChunk: true });
    expect(wavDuration(file, file.length)).toBeCloseTo(2, 5);
  });

  it("takes the rest of the file when the data size is unknown (streamed WAV)", () => {
    for (const unknown of [0, 0xffffffff]) {
      const file = wav(4, { dataSizeField: unknown });
      expect(wavDuration(file, file.length)).toBeCloseTo(4, 5);
    }
  });

  it("counts only what is there when the file is cut off", () => {
    const file = wav(4);
    const cut = file.subarray(0, file.length - 32000);
    expect(wavDuration(cut, cut.length)).toBeCloseTo(3, 5);
  });

  it("is null for something that is not a WAV", () => {
    expect(wavDuration(Buffer.from("not audio at all"), 16)).toBeNull();
    expect(wavDuration(mp3(3), 1251)).toBeNull();
  });

  it("is null when the data chunk is missing from the bytes read", () => {
    const file = wav(1);
    expect(wavDuration(file.subarray(0, 30), file.length)).toBeNull();
  });
});

describe("mp3Duration", () => {
  it("counts frames from a Xing header", () => {
    const file = mp3(100, { xing: true });
    expect(mp3Duration(file, file.length)).toBeCloseTo((100 * 1152) / 44100, 5);
  });

  it("estimates a constant bitrate file from its size when there is no Xing header", () => {
    const file = mp3(200);
    // 200 frames of 417 bytes at 128 kbps: 200 * 417 * 8 / 128000
    expect(mp3Duration(file, file.length)).toBeCloseTo(5.2125, 4);
  });

  it("skips an ID3v2 tag, including one longer than a frame", () => {
    const file = mp3(100, { id3Bytes: 5000, xing: true });
    expect(mp3Duration(file, file.length)).toBeCloseTo((100 * 1152) / 44100, 5);
  });

  it("is null when the ID3 tag runs past the bytes read", () => {
    const file = mp3(10, { id3Bytes: 5000 });
    expect(mp3Duration(file.subarray(0, 2000), file.length)).toBeNull();
  });

  it("is null for noise", () => {
    expect(mp3Duration(Buffer.alloc(5000, 0x41), 5000)).toBeNull();
  });
});

describe("audioDuration", () => {
  it("reads either format", () => {
    const w = wav(2);
    expect(audioDuration(w, w.length)).toBeCloseTo(2, 5);
    const m = mp3(100, { xing: true });
    expect(audioDuration(m, m.length)).toBeCloseTo((100 * 1152) / 44100, 5);
  });

  it("is null for anything else", () => {
    expect(audioDuration(Buffer.from("OggS...."), 8)).toBeNull();
  });
});

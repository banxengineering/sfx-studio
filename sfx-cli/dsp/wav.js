"use strict";
// PCM WAV writer: 16- or 24-bit, mono or stereo, any sample rate.

function encode(channels, rate, bits = 24) {
  if (bits !== 16 && bits !== 24) throw new Error("bits must be 16 or 24");
  const nch = channels.length, n = channels[0].length, bps = bits / 8;
  const dataLen = n * nch * bps;
  const buf = Buffer.alloc(44 + dataLen);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + dataLen, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(nch, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * nch * bps, 28); buf.writeUInt16LE(nch * bps, 32); buf.writeUInt16LE(bits, 34);
  buf.write("data", 36); buf.writeUInt32LE(dataLen, 40);
  const max = bits === 24 ? 8388607 : 32767;
  let off = 44, clipped = 0;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      let s = Math.round(channels[c][i] * max);
      if (s > max) { s = max; clipped++; } else if (s < -max - 1) { s = -max - 1; clipped++; }
      if (bits === 24) buf.writeIntLE(s, off, 3); else buf.writeInt16LE(s, off);
      off += bps;
    }
  }
  return { buf, clipped };
}

module.exports = { encode };

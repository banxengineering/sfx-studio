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

// Read a PCM (8/16/24/32-bit) or float (32/64-bit) WAV. Returns { channels: [L, R?], rate, bits }.
function decode(buf) {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE")
    throw new Error("not a WAV file");
  let off = 12, fmt = null, data = null;
  while (off + 8 <= buf.length) {
    const id = buf.toString("ascii", off, off + 4), size = buf.readUInt32LE(off + 4);
    const body = off + 8;
    if (id === "fmt ") {
      let format = buf.readUInt16LE(body);
      const nch = buf.readUInt16LE(body + 2), rate = buf.readUInt32LE(body + 4), bits = buf.readUInt16LE(body + 14);
      if (format === 0xfffe && size >= 26) format = buf.readUInt16LE(body + 24); // WAVE_FORMAT_EXTENSIBLE
      fmt = { format, nch, rate, bits };
    } else if (id === "data") {
      data = { start: body, size: Math.min(size, buf.length - body) };
    }
    off = body + size + (size & 1);
  }
  if (!fmt || !data) throw new Error("WAV is missing its fmt or data chunk");
  const { format, nch, rate, bits } = fmt, bps = bits / 8;
  if (format !== 1 && format !== 3) throw new Error(`unsupported WAV encoding (format ${format}); use PCM or float`);
  const n = Math.floor(data.size / (bps * nch));
  const channels = Array.from({ length: nch }, () => new Float64Array(n));
  let p = data.start;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nch; c++) {
      let v;
      if (format === 3) v = bits === 64 ? buf.readDoubleLE(p) : buf.readFloatLE(p);
      else if (bits === 8) v = (buf.readUInt8(p) - 128) / 128;
      else if (bits === 16) v = buf.readInt16LE(p) / 32768;
      else if (bits === 24) v = buf.readIntLE(p, 3) / 8388608;
      else if (bits === 32) v = buf.readInt32LE(p) / 2147483648;
      else throw new Error(`unsupported bit depth ${bits}`);
      channels[c][i] = v;
      p += bps;
    }
  }
  return { channels, rate, bits };
}

module.exports = { encode, decode };

// Sanity tests for every effect: finite output, expected level changes.
const root = require('path').join(__dirname, '..');
const fx = require(root + '/dsp/fx'), mix = require(root + '/dsp/mix');
const sr = 48000, n = sr;
const tone = (f, a = 0.5) => Float64Array.from({ length: n }, (_, i) => a * Math.sin(2 * Math.PI * f * i / sr));
const rms = (x) => 20 * Math.log10(Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length));
let fail = 0;
const check = (name, ok, msg) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + '  ' + msg); if (!ok) fail++; };
// every effect runs and stays finite
const imp = new Float64Array(n); imp[100] = 1;
for (const [name, e] of Object.entries(fx.EFFECTS)) {
  const spec = { eq: 'eq peak 1000 3', fade: 'fade out 0.2', delay: 'delay 200', crush: 'crush 6', pitch: 'pitch -5', pad: 'pad 0.5' }[name] || name;
  const out = fx.run(fx.parse(spec), tone(220), tone(330), sr);
  const finite = out.L.every(Number.isFinite) && out.R.every(Number.isFinite);
  check(name, finite && out.L.length > 0, `len ${out.L.length}`);
}
const d = (spec, f) => { const o = fx.run(fx.parse(spec), tone(f), tone(f), sr); return rms(o.L.subarray(n / 2)) - rms(tone(f).subarray(n / 2)); };
check('eq low_shelf +6 @40Hz', Math.abs(d('eq low_shelf 200 6', 40) - 6) < 0.5, d('eq low_shelf 200 6', 40).toFixed(2) + ' dB');
check('eq high_shelf -6 @10k', Math.abs(d('eq high_shelf 2000 -6', 10000) + 6) < 0.5, d('eq high_shelf 2000 -6', 10000).toFixed(2) + ' dB');
check('eq peak +4 @1k', Math.abs(d('eq peak 1000 4', 1000) - 4) < 0.2, d('eq peak 1000 4', 1000).toFixed(2) + ' dB');
check('eq lowcut 200 kills 30Hz', d('eq lowcut 200', 30) < -25, d('eq lowcut 200', 30).toFixed(1) + ' dB');
check('compress -20 4 (tone at -6dBFS peak)', d('compress -20 4 attack=1', 440) < -6, d('compress -20 4 attack=1', 440).toFixed(2) + ' dB');
check('distort raises rms', d('distort 0.6', 220) > 1, d('distort 0.6', 220).toFixed(2) + ' dB');
check('width 0 is mono', (() => { const o = fx.run(fx.parse('width 0'), tone(220), tone(330), sr); return o.L.every((v, i) => Math.abs(v - o.R[i]) < 1e-12); })(), '');
check('pitch +12 halves length', fx.run(fx.parse('pitch 12'), tone(220), tone(220), sr).L.length === Math.floor((n - 1) / 2), '');
// reverb impulse: decays, no blowup even at size=1
for (const spec of ['reverb room', 'reverb hall', 'reverb huge', 'reverb hall size=1 damp=0']) {
  const long = new Float64Array(sr * 12); long[10] = 1;
  const o = fx.run(fx.parse(spec + ' dry=0 wet=1 lowcut=0 highcut=0'), long, long, sr);
  const seg = (a, b) => rms(o.L.subarray(a * sr, b * sr));
  const p = mix.peakOf(o.L, o.R);
  check(spec, p < 1 && seg(9, 12) < seg(0, 1) - 20, `peak ${p.toFixed(3)}, 0-1s ${seg(0, 1).toFixed(0)} dB, 9-12s ${seg(9, 12).toFixed(0)} dB, est tail ${fx.tailSeconds(fx.parse(spec)).toFixed(1)}s`);
}
// limiter ceiling holds
const loud = tone(100, 3); const o = fx.run(fx.parse('limit -1'), loud, loud, sr);
check('limit -1 holds', mix.peakOf(o.L, o.R) <= mix.dbToGain(-1) + 1e-9, mix.gainToDb(mix.peakOf(o.L, o.R)).toFixed(3) + ' dB');
// parse errors
for (const bad of ['reverbb', 'reverb hall wett=0.3', 'eq shelf 80', 'fade 1', 'distort x']) {
  try { fx.run(fx.parse(bad), tone(220), tone(220), sr); check('error: ' + bad, false, 'no error'); }
  catch (e) { check('error: ' + bad, true, e.message); }
}
process.exit(fail ? 1 : 0);

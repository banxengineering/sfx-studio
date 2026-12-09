// Sample layers: playback, speed, trim, reverse, added layers, loading and copying files.
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const layer = require(root + '/engines/layer'), cinematic = require(root + '/recipes/cinematic');
const samples = require(root + '/samples'), wav = require(root + '/dsp/wav');
let fail = 0;
const check = (name, ok, msg = '') => { console.log((ok ? 'ok   ' : 'FAIL ') + name + '  ' + msg); if (!ok) fail++; };
const sr = 48000;

// 1 s ramp 0 -> 0.5 on L (below the safety limiter), constant 0.5 on R: easy to read back exactly.
const ramp = { channels: [Float64Array.from({ length: sr }, (_, i) => 0.5 * i / sr), new Float64Array(sr).fill(0.5)], rate: sr };
const src = (extra) => ({ type: 'sample', file: 'samples/r.wav', ...extra });
const play = (extra, n = sr) => {
  const recipe = { engine: 'layer', length: n / sr, master: [], layers: [{ name: 's', source: src(extra), env: [[0, 1], [n / sr, 1]] }] };
  return layer.renderRecipe(recipe, { samples: { 'samples/r.wav': ramp } });
};
const near = (a, b, e = 2e-3) => Math.abs(a - b) < e;

let o = play({});
check('plays as written', near(o.L[24000], 0.25) && near(o.R[24000], 0.5), `L ${o.L[24000].toFixed(4)} R ${o.R[24000].toFixed(4)}`);
o = play({ speed: 2 });
check('speed 2 reads twice as fast', near(o.L[12000], 0.25) && o.L[30000] === 0, `L@0.25s ${o.L[12000].toFixed(4)}, after end ${o.L[30000]}`);
o = play({ trim: 0.5 });
check('trim skips the start', near(o.L[480], 0.255), o.L[480].toFixed(4));
o = play({ reverse: true });
check('reverse plays from the end', near(o.L[480], 0.495) && near(o.L[24000], 0.25), `L@10ms ${o.L[480].toFixed(4)} L@0.5s ${o.L[24000].toFixed(4)}`);
o = play({}, sr * 2);
check('silence after the sample ends', o.L[sr + 100] === 0 && o.R[sr + 100] === 0);
try { layer.renderRecipe({ engine: 'layer', length: 1, layers: [{ source: src({}) }] }); check('missing sample errors', false); }
catch (e) { check('missing sample errors', /not loaded/.test(e.message), e.message); }

// Added sample layer through the recipe builder, with the layer pitch knob.
const r = cinematic.build('sub_boom', 1, {});
cinematic.addLayers(r, [{ type: 'sample', name: '+hit', file: 'samples/r.wav', decay: 0.8, trim: 0.1, fade: 0.2, reverse: true }]);
const added = r.layers[r.layers.length - 1];
check('addLayers builds a sample layer', added.source.type === 'sample' && added.length === 0.8 && added.source.trim === 0.1 && added.source.reverse === true, JSON.stringify(added.source));
cinematic.applyLayerEdits(r, { '+hit': { pitch: 12 } });
check('pitch knob doubles speed', added.source.speed === 2, String(added.source.speed));
for (const bad of ['../x.wav', 'samples/../../x.wav', 'C:/x.wav', 'samples/x.mp3']) {
  try { cinematic.addLayers(cinematic.build('sub_boom', 1, {}), [{ type: 'sample', file: bad }]); check('rejects ' + bad, false); }
  catch (e) { check('rejects ' + bad, true, e.message); }
}

// Loading from disk and copying next to an exported recipe.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sfx-sample-'));
fs.mkdirSync(path.join(tmp, 'a', 'samples'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'a', 'samples', 'r.wav'), wav.encode(ramp.channels, sr, 24).buf);
const loaded = samples.load(r, path.join(tmp, 'a'));
check('load reads the WAV', loaded['samples/r.wav'] && loaded['samples/r.wav'].channels[0].length === sr);
const out = layer.renderRecipe(r, { samples: loaded });
check('preset + sample renders', out.L.every(Number.isFinite) && out.L.length > 0, `${(out.L.length / sr).toFixed(2)} s`);
fs.mkdirSync(path.join(tmp, 'b', 'samples'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'b', 'samples', 'r.wav'), Buffer.from('different file'));
samples.copy(r, path.join(tmp, 'a'), path.join(tmp, 'b'));
check('copy never overwrites a different file', added.source.file === 'samples/r_2.wav' && fs.existsSync(path.join(tmp, 'b', 'samples', 'r_2.wav')), added.source.file);
fs.rmSync(tmp, { recursive: true, force: true });
process.exit(fail ? 1 : 0);

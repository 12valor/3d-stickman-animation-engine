const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const esbuild = require('esbuild');

const os = require('node:os');
const {spawnSync} = require('node:child_process');
const {repository} = require('../production/workspace.cjs');

const output = path.join(__dirname,'local');
const bundledZip = path.join(repository,'animated-shorts-kit.zip');
const hash = createHash('sha256');
const read = file => {
  const text=fs.readFileSync(file,'utf8');
  hash.update(text);
  return text;
};
const replace = (text, before, after) => {
  if (!text.includes(before)) throw new Error('Unsupported Styx source. Expected: '+before);
  return text.replace(before,after);
};

async function buildRuntime(code, source) {
  const src = path.join(code,'src','engine');
  const rigPath = path.join(src,'chars_full','rig.tsx');
  const lookPath = path.join(src,'look','look.ts');
  const lock = JSON.parse(fs.readFileSync(path.join(code,'package-lock.json'),'utf8'));
  if (lock.packages['node_modules/three'].version !== '0.187.0' ||
      lock.packages['node_modules/postprocessing'].version !== '6.39.6') {
    throw new Error('This integration targets the audited Styx dependency versions.');
  }
  const entry = [
    'export {withCardTree} from '+JSON.stringify(path.join(__dirname,'native-jsx.mjs')),
    'export {Character, computePose, setCharTint} from '+JSON.stringify(rigPath),
    'export {LOOKS, SHAPES, SK} from '+JSON.stringify(path.join(src,'chars_full','charparts.ts')),
    'export {setFaceLight} from '+JSON.stringify(path.join(src,'chars_full','faceLight.ts')),
    'export {InkPass, LensBlur, GradeEffect, NOINK, noInkFallback} from '+JSON.stringify(path.join(src,'look','ink.ts')),
    'export {AOPass, ColourEffect, PREM} from '+JSON.stringify(path.join(src,'look','premium.ts')),
    'export {LOOK_LIGHT, LOOK_PREM, LOOK_BLOOM, LOOK_DOF, LOOK_GRADE, LOOK_COLOUR, LOOK_BLACK, LOOK_NOISE} from '+JSON.stringify(lookPath),
  ].join(';\n');
  const bundle = await esbuild.build({
    stdin:{contents:entry,resolveDir:code,sourcefile:'local-styx-entry.ts',loader:'ts'},
    absWorkingDir:code,bundle:true,format:'esm',platform:'browser',external:['three','postprocessing'],
    tsconfigRaw:{compilerOptions:{jsx:'react'}},jsxFactory:'node',jsxFragment:'fragment',write:false,logLevel:'silent',
    plugins:[{
      name:'styx-native-three',
      setup(build) {
        build.onLoad({filter:/[\\/]src[\\/]engine[\\/].*\.tsx?$/}, args => {
          let text=read(args.path);
          if (args.path===rigPath) {
            text=replace(text,"import React from 'react';",
              'import {node, fragment} from '+JSON.stringify(path.join(__dirname,'native-jsx.mjs'))+';');
            text=replace(text,'({c, f, cam, vel}) => {','({c, f, cam, vel, overridePose, scale}) => {');
            text=replace(text,'S = L.scale ?? 1, hk','S = (L.scale ?? 1) * (scale ?? 1), hk');
            text=replace(text,'([a-z0-9]+)','([a-z0-9-]+)');
            text=replace(text,'<group position={[0, -SK.S, 0]}','<group name={l === p.lL ? "leftFoot" : "rightFoot"} position={[0, -SK.S, 0]}');
            text=replace(text,'<group position={[0, -SK.FA * st, 0]}','<group name={a === p.aL ? "leftHand" : "rightHand"} position={[0, -SK.FA * st, 0]}');
            text=replace(text,'<group position={[0, SK.HC * hk, 0]}>','<group name="head" position={[0, SK.HC * hk, 0]}>');
            text=replace(text,'const p = computePose(c, f, view, dir, cam);',
              'const p = computePose(c, f, view, dir, cam); overridePose?.(p, {view, dir, yaw, S});');
          }
          if (args.path===lookPath) {
            text=replace(text,"import {getInputProps} from 'remotion';",'const getInputProps=()=>({});');
            text=replace(text,"import {TOD} from '@story/look';",'const TOD=[[0,"day"]];');
          }
          return {contents:text,loader:args.path.endsWith('.tsx')?'tsx':'ts',resolveDir:path.dirname(args.path)};
        });
      },
    }],
  });
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,'kit.mjs'),bundle.outputFiles[0].contents);
  fs.writeFileSync(path.join(output,'source.json'),JSON.stringify({source,sha256:hash.digest('hex')},null,2)+'\n');
  console.log('Built the Styx runtime from '+source);
}
async function main() {
  const source = path.resolve(process.env.INIT_CWD || process.cwd(),
    process.argv[2] || process.env.STYX_KIT_CODE || bundledZip);
  if (!source.toLowerCase().endsWith('.zip')) {
    await buildRuntime(source,source);
    return;
  }
  if (!fs.existsSync(source)) {
    throw new Error('Styx archive is missing: '+source+'. Restore it or pass the extracted code directory.');
  }
  const tempRoot = fs.realpathSync(os.tmpdir());
  const scratch = fs.mkdtempSync(path.join(tempRoot,'stickman-styx-'));
  try {
    const python = process.platform === 'win32' ? 'python' : 'python3';
    const extraction = spawnSync(python,['-m','zipfile','-e',source,scratch],{encoding:'utf8'});
    if (extraction.error || extraction.status !== 0) {
      throw new Error('Could not extract the Styx ZIP with Python 3. '+(extraction.error?.message || extraction.stderr?.trim() || ''));
    }
    await buildRuntime(path.join(scratch,'animated-shorts-kit','code'),source);
  } finally {
    if (path.dirname(scratch) === tempRoot) fs.rmSync(scratch,{recursive:true,force:true});
  }
}

main().catch(error => { console.error(error.message); process.exitCode=1; });

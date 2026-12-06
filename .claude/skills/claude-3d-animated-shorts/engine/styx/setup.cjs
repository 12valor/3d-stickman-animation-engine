const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const esbuild = require('esbuild');

const code = path.resolve(process.argv[2] || process.env.STYX_KIT_CODE ||
  path.join(process.env.USERPROFILE || require('node:os').homedir(), 'Downloads', 'repoplayground', 'animated-shorts-kit', 'code'));
const src = path.join(code,'src','engine');
const output = path.join(__dirname,'local');
const rigPath = path.join(src,'chars_full','rig.tsx');
const lookPath = path.join(src,'look','look.ts');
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

async function main() {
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
    bundle:true,format:'esm',platform:'browser',external:['three','postprocessing'],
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
  fs.writeFileSync(path.join(output,'source.json'),JSON.stringify({code,sha256:hash.digest('hex')},null,2)+'\n');
  console.log('Built the Styx runtime from '+code);
}
main().catch(error => { console.error(error.message); process.exitCode=1; });

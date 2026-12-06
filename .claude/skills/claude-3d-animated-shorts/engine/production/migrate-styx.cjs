const fs = require('node:fs');
const path = require('node:path');
const { productionHome, outsideRepository } = require('./workspace.cjs');

const home = productionHome();

function rewrite(file, transform) {
  const source = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, transform(source), 'utf8');
}

function replace(source, pattern, to) {
  if (!source.match(pattern)) throw new Error('Scene has changed. Missing '+pattern);
  return source.replace(pattern,to);
}

function migrateHtml(source) {
  const pattern=/<script type="importmap">\s*({[\s\S]*?})\s*<\/script>/;
  return replace(source,pattern,(_all,json)=>{
    const map=JSON.parse(json);
    map.imports.three='/node_modules/three/build/three.module.js';
    map.imports['three/addons/']='/node_modules/three/examples/jsm/';
    map.imports.postprocessing='/node_modules/postprocessing/build/index.js';
    return '<script type="importmap">'+JSON.stringify(map)+'</script>';
  });
}

function migrateScene(source,kind) {
  const importPost="import { makeEpisodePost } from '/post.js';\n";
  let text=source;
  if(kind==='pinya') {
    text=replace(text,/^import \{(?:EffectComposer|RenderPass|BokehPass|OutputPass)\}[^\n]*\n/gm,'');
    text=replace(text,/const focusComposer = new EffectComposer\(renderer\);[\s\S]*?focusComposer.addPass\(new OutputPass\(\)\);/,'const styxPost = makeEpisodePost(renderer, scene, camera);');
    text=replace(text,/    depthOfField\.uniforms\.focus\.value=([^;]*);\s*focusComposer\.render\(\);\s*}else\{\s*renderer\.render\(scene,camera\);\s*}/,
      "    styxPost.bokeh.enabled=true;\n    styxPost.bokeh.uniforms.focus.value=$1;\n    styxPost.bokeh.uniforms.aperture.value=.010;\n  }else{\n    styxPost.bokeh.enabled=false;\n  }\n  styxPost.render(t);");
  } else {
    text=replace(text,/(\bcamera\s*=\s*new \w+\.PerspectiveCamera\([^;]*\);)/,'$1\nconst styxPost = makeEpisodePost(renderer, scene, camera);');
    text=replace(text,/renderer\.render\(scene,\s*camera\);/, kind==='tup-upgrade'
      ? 'styxPost.render(frame / plan.fps);' : 'styxPost.render(t);');
  }
  return importPost+text.replace(/PCFSoftShadowMap/g,'PCFShadowMap');
}

function migrateCast(source,kind) {
  if(kind==='lolong') {
    return replace(source,/\.map\(outfit => rig\.build\(\{ \.\.\.base, \.\.\.outfit \}\)\)/,
      ".map((outfit,index) => rig.build({ ...base, ...outfit, styxWho:['man','mechanic','rancher'][index], styxResetClip:true }))")
      .replace(/c\.faceMesh\.material\.map = neutral;/g,"c.styxMood = 'neutral';")
      .replace('c.faceMesh.material.map = discovery && u > .78 ? startled : neutral;',
        "c.styxMood = discovery && u > .78 ? 'surprised' : 'worried';");
  }
  if(kind==='pinya') {
    return replace(source,/const character = rig\.build\(\{\s*head:/,"const character = rig.build({\n      styxWho: child ? 'kid' : 'mary', head:")
      .replace('return ({ open, brow, curve, gap, eyeX, eyeY, tired, tear }) => {',
        "return ({ open, brow, curve, gap, eyeX, eyeY, tired, tear }) => {\n    character.styxMood = tear > .2 ? 'sad' : open < .18 ? 'closed' : tired > .6 ? 'tired' : gap > .48 ? 'surprised' : brow > .25 ? 'angry' : curve < -.12 ? 'worried' : curve > .24 ? 'happy' : 'neutral';");
  }
  if(kind==='makahiya') {
    return replace(source,/const c = rig\.build\(\{\s*head:/,"const c = rig.build({\n      styxWho: ({ maria:'kid', mother:'youngwoman', ama:'man', ina:'mary', nanay:'mary', tatay:'man', tulisan1:'rancher', tulisan2:'preacher' })[id] || 'youngwoman', head:")
      .replace('eyeX = 0, eyeY = 0, tear = 0 }) => {',
        "eyeX = 0, eyeY = 0, tear = 0 }) => {\n    character.styxMood = tear > .2 ? 'sad' : open < .18 ? 'closed' : gap > .48 ? 'surprised' : brow > .25 ? 'angry' : curve < -.12 ? 'worried' : curve > .24 ? 'happy' : 'neutral';");
  }
  return replace(source,/const student = rig\.build\(uniform\);/,"const student = rig.build({ ...uniform, styxWho:'youngman' });")
    .replace('const pack = new THREE.Group();','const pack = new THREE.Group(); pack.userData.styxProp = true;')
    .replace('const uniform = {','const uniform = {\n  styxResetClip: true,')
    .replace('character.head.rotation.y = dir * 0.20;', 'character.head.rotation.set(0, dir * 0.20, 0);')
    .replace("...uniform, jacket: '#82938b'", "...uniform, styxWho:'teacher', jacket: '#82938b'")
    .replace("const show = (char, mood) => { char.faceMesh.material.map = moods[mood]; };",
      "const show = (char, mood) => { char.styxMood = ({grinBlink:'closed',confusion:'worried',stress:'worried',tender:'happy',glance:'tired'})[mood] || mood; };");
}

function makePlan(title,starts) {
  const total=450;
  const shots=starts.map((start,index)=>({id:'shot-'+(index+1),environment:'original-world',start,end:starts[index+1]??total}));
  const beats=shots.map(({id,start,end})=>({id:id+'-beat',shot:id,start,end,purpose:'preserve authored scene timing'}));
  return {title,duration:15,fps:30,width:1080,height:1920,page:'index.html',profile:'balanced',mode:title.startsWith('TUP')?'comedy':'historical',
    narration:{required:true}, assets:{environments:[{id:'original-world'}],characters:[],props:[]},
    beats,shots,tracks:{animation:[],camera:[],vfx:[],audio:[],captions:[]}};
}

function migrate(name) {
  if (!['lolong','makahiya','pinya','tup'].includes(name)) throw new Error('Unsupported production: '+name);
  const original=outsideRepository(path.join(home,name));
  const out=outsideRepository(path.join(home,name+'-styx'));
  if(fs.existsSync(out)) throw new Error('Migration already exists: '+out);
  fs.mkdirSync(out);
  const scene=path.join(out,'scene');
  fs.cpSync(path.join(original,'scene'),scene,{recursive:true,errorOnExist:true,force:false});
  fs.mkdirSync(path.join(out,'renders'));
  const audio=name==='pinya' && fs.existsSync(path.join(original,'energetic','mix.wav'))
    ? path.join(original,'energetic','mix.wav') : path.join(original,'mix.wav');
  fs.copyFileSync(audio,path.join(out,'mix.wav'),fs.constants.COPYFILE_EXCL);
  if(name==='tup') fs.copyFileSync(path.join(original,'upgrade','mix.wav'),path.join(out,'upgrade-mix.wav'),fs.constants.COPYFILE_EXCL);
  rewrite(path.join(scene,'index.html'),migrateHtml);
  rewrite(path.join(scene,'scene.js'),text=>migrateScene(text,name));
  rewrite(path.join(scene,'cast.js'),text=>migrateCast(text,name));
  if(name==='tup') {
    rewrite(path.join(scene,'exterior.js'),text=>text.replace('../node_modules/three/examples/fonts/helvetiker_bold.typeface.json','/styx/fonts/helvetiker_bold.typeface.json'));
    rewrite(path.join(scene,'upgrade.html'),migrateHtml);
    rewrite(path.join(scene,'upgrade-scene.mjs'),text=>migrateScene(text,'tup-upgrade'));
  }
  const plan=path.join(scene,'plan.json');
  if (!fs.existsSync(plan)) fs.writeFileSync(plan,JSON.stringify(makePlan(
    name==='lolong'?'Lolong':'TUP-Visayas: Week One',
    [0,90,180,270,360],
  ),null,2)+'\n');
  console.log(out);
}

try {
  for(const name of process.argv.slice(2)) migrate(name);
} catch(error) { console.error(error.message); process.exitCode=1; }

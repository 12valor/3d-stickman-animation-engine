const fs = require('node:fs');
const {createEpisodeCast} = require('../styx/episode-cast.cjs');
const path = require('node:path');
const { productionHome, outsideRepository } = require('./workspace.cjs');

try {
  const [name] = process.argv.slice(2);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name || '')) throw new Error('Usage: node production/new-episode.cjs episode-name');
  const home = productionHome();
  const episode = outsideRepository(path.join(home, name));
  fs.mkdirSync(home, { recursive: true });
  fs.mkdirSync(episode);
  for (const directory of ['scene', 'renders', 'assets']) fs.mkdirSync(path.join(episode, directory));
  const template = path.join(__dirname, '..', 'styx', 'template');
  fs.cpSync(template, path.join(episode, 'scene'), {recursive:true, force:false, errorOnExist:true});
  fs.writeFileSync(path.join(episode, 'scene', 'cast.json'), JSON.stringify(createEpisodeCast(name), null, 2) + '\n');
  const manifest = { episode: name, assets: [] };
  fs.writeFileSync(path.join(episode, 'assets-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(episode);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

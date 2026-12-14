const {createHash} = require('node:crypto');
const leads = ['youngman','baker','mechanic','youngwoman'];
const supports = ['teacher','rancher','shopper','goldman'];

function createEpisodeCast(episode) {
  const seed = createHash('sha256').update(episode).digest();
  const hue = seed.readUInt16BE(0) % 360;
  const role = (name, base, color, spread) => ({
    id: `${episode}-${name}`,
    base,
    look: {bigArms:false,main:`hsl(${color}, 46%, 46%)`,accent:`hsl(${(color+44)%360}, 52%, 52%)`},
    shape: {w:1 + spread*.005},
  });
  return {
    lead:role('lead',leads[seed[2]%leads.length],hue,seed[3]%9-4),
    support:role('support',supports[seed[4]%supports.length],(hue+148)%360,seed[5]%9-4),
  };
}

module.exports = {createEpisodeCast};

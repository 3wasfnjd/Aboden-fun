import { strict as assert } from 'node:assert';
import { readdirSync, statSync, readFileSync } from 'node:fs';
import {Game,levels,door,plates} from '../../public/games/talla3/world.js';
const advance=(g,sec)=>{for(let i=0;i<Math.ceil(sec*60);i++)g.tick(1/60)};
const finish=(g)=>{advance(g,5);assert(g.finished&&g.won&&g.open,'Failed stage '+g.n);assert.equal(g.delay.length,0)};
function taps(g,...names){for(let id of names)g.tap(id)}
for(let g=1;g<=levels.length;g++){
 let level=new Game(g);
 assert.equal(level.hintsFor().length,2);
 advance(level,12);assert(!level.won&&!level.locked);
 for(const o of Object.values(level.items)){
  if(o.asset!=='bubble')assert(statSync('public/games/talla3/art/'+o.asset+'.webp').size>400);
  assert(Number.isFinite(o.x)&&Number.isFinite(o.y));
 }
}
{
 let g=new Game(1);g.tap('door');assert(!g.open);g.tap('pillow');advance(g,.5);
 assert(!g.items.key.hide);g.drop('key',472,734,'hero');assert(!g.won);taps(g,'key','door');finish(g)
}
{
 let g=new Game(2);g.tap('pad');advance(g,1.32);assert(g.open&&!g.won);advance(g,2);
 assert(!g.open&&!g.locked);g.drop('duck',783,763);assert(!g.won);g.tap('box');g.tap('pad');finish(g)
}
{
 let g=new Game(3);g.drop('alarm',505,719);assert(!g.asleep);advance(g,1.3);assert(g.asleep);
 g.tap('pillow');g.tap('alarm');finish(g)
 let alt=new Game(3);taps(alt,'pillow','alarm','hero');finish(alt);
}
{
 let g=new Game(4);g.drop('fan',833,525);advance(g,2);assert(!g.won&&g.items.key.hide&&!g.locked);
 g.drop('fan',433,580);advance(g,1.2);assert(!g.items.key.hide);
 g.drop('key',...door);finish(g)
}
{
 let g=new Game(5);g.tap('star0');assert.equal(g.stars,0);taps(g,'switch','star0','star0','star1','switch');assert(!g.night&&g.stars===2);
 taps(g,'box','switch','star2');finish(g)
}
{
 let g=new Game(6);advance(g,5);taps(g,'p0');assert(!g.order.length);
 g.tap('clock');advance(g,4);taps(g,'p1','p0','p2','p0');finish(g);
}
for(const a of [0,1])for(const id of ['box','donut']){
  let g=new Game(7);g.drop(id,...plates[a]);advance(g,1);assert(!g.won);
  let second=id==='donut'?'box':'donut';g.drop(second,...plates[a]);assert.equal(g.items[second].slot,-1);g.drop(second,...plates[1-a]);finish(g)
}
{
  const possible=new Set();
  for(let m=0;m<32;m++){
    const g=new Game(8);
    g.bits^=(m^m<<1^m>>1)&31;
    if(g.bits===0)continue;
    possible.add(g.bits);
    const moves=g.hintsFor()[1].match(/[١٢٣٤٥]/g);
    assert(moves);
    for(const move of moves)g.tap('d'+'١٢٣٤٥'.indexOf(move));finish(g)
  }
  assert.equal(possible.size,15);
}
{
 let g=new Game(9);g.drop('fake',...door);assert(!g.won&&g.items.fake.hide);
 taps(g,'hudkey','door');finish(g)
 let alt=new Game(9);alt.drop('hudkey',...door);finish(alt)
}
for(const f of readdirSync('public/games/talla3/art'))assert.equal(readFileSync('public/games/talla3/art/'+f).toString('ascii',8,12),'WEBP');
console.log('All 9 stages and alternate solutions passed, including all reachable duck positions.');

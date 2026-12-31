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
import {route,follow,mirrorGoal,pipeGoal} from '../../public/games/talla3/chapters.js';
const cells=(g,...moves)=>moves.forEach(i=>g.tap('c'+i));
assert.equal(levels.length,30);
for(let i=1;i<=30;i++){
  const g=new Game(i);
  for(const a of [g.meta[2],g.meta[3]])assert(statSync('public/games/talla3/art/'+a+'.webp').size>400);
  g.tap('door');assert(!g.won);
}
for(const tap of [true,false]){
  const g=new Game(10);
  if(tap)taps(g,'can','bud');else{g.tap('switch');g.drop('can',791,737,'bud')}
  advance(g,1.2);assert(g.s.wet);if(tap){assert(!g.won);g.tap('switch')}finish(g);
}
{
  const g=new Game(11);g.tap('plus');assert.equal(g.s.v[0],6);
  taps(g,'minus','minus');assert.equal(g.s.v[0],3);taps(g,'plus','minus');finish(g)
}
{
  const g=new Game(12);cells(g,0);assert(!g.won);advance(g,6);assert.equal(g.s.positions[1],0);
  cells(g,2);assert(g.locked);advance(g,6);g.tap('clock');advance(g,6);cells(g,0);finish(g)
}
{
  const g=new Game(13);cells(g,7,1,4);assert.equal(g.s.trail.length,2);g.tap('clock');
  cells(g,3,6,7,8,5,2,1,4);finish(g)
}
{
  const g=new Game(14);cells(g,0,0,2,4,5,6);finish(g)
}
for(let n of [15,16,22,23,29]){
  const g=new Game(n);
  if(n===15){cells(g,1,0,0,0,2);g.tap('clock')}
  if(n===22){cells(g,0,2,1);assert.match(g.hintsFor()[1],/للتراجع/);taps(g,'clock','clock')}
  if(n===23){cells(g,0,1,0,1);assert.deepEqual(g.s.v,[1,0,0]);g.tap('clock')}
  const steps=route(n,g.s.v);assert(steps.length>=4);
  for(const m of steps){
    cells(g,...[m].flat());
    for(const h of g.hintsFor())assert(h&&!h.includes('undefined'));
  }
  finish(g)
}
{
  const g=new Game(17);taps(g,'ice','window');advance(g,2);assert(g.items.key.hide);
  taps(g,'fan','ice','window');advance(g,2);assert(g.items.ice.hide);taps(g,'key','door');finish(g)
}
{
  const g=new Game(18);cells(g,0,1,5);assert(g.locked);advance(g,1.2);assert.equal(g.s.from,-1);
  cells(g,0,5,1,7,2,4,3,6);finish(g)
}
{
  const g=new Game(19);cells(g,0,1);assert.equal(g.s.round,0);cells(g,2,0,3);finish(g)
}
for(const n of [20,28]){
  const g=new Game(n),goal=n===20?pipeGoal:mirrorGoal;
  assert(!follow(n,g.s.v).done);
  for(let i=0;i<9&&!g.locked;i++){
    for(let j=0;j<4;j++){
      let a=g.s.v[i];if(n===20?a.every(x=>goal[i].includes(x)):a===goal[i])break;
      cells(g,i);
    }
  }
  assert(follow(n,g.s.v).done);finish(g);
}
{
  const g=new Game(21);cells(g,0,1,2,4);assert(!g.locked);cells(g,1,2,3,4);finish(g)
}
{
  const g=new Game(24);taps(g,'flat','robot');assert(!g.s.power);
  taps(g,'flat','planet');advance(g,1.25);assert(g.s.charged);taps(g,'flat','robot','robot');finish(g)
}
{
  const g=new Game(25);cells(g,1,7);assert.equal(g.s.v[0],0);
  for(let j of [4,7,3,2,14,15]){cells(g,j);advance(g,.37);assert.equal(g.s.v[0],j)}
  finish(g)
}
{
  const g=new Game(26);cells(g,2,1,0);assert.deepEqual(g.s.used,[0]);g.tap('clock');
  cells(g,1,2,3,4,0,3,1,4);finish(g)
}
{
  const g=new Game(27);taps(g,'key','door');assert(!g.won&&!g.items.key.hide);
  g.muted=true;g.drop('key',...door);finish(g)
}
for(const tap of [false,true]){
  const g=new Game(30);taps(g,'hudkey','rocket','c2');assert.equal(g.s.step,0);
  taps(g,'switch','switch','c2','c1');assert.equal(g.s.step,0);
  cells(g,2,0,1);assert.equal(g.s.step,3);
  if(tap)taps(g,'hudkey','rocket');else g.drop('hudkey',851,609,'rocket');
  assert(g.stolen);finish(g);
}
console.log('Passed all 30 stages, including alternate actions, failed attempts and recovery.');

import { Sand } from '../src/physics/handling.ts';
const bog = new Sand();
for (let i=0; i<1800; i++) bog.step(1/480,1,.2,1,false,1,1,false);
if (bog.bog < .95) throw Error('Stationary wheelspin should dig');
for (let i=0; i<360; i++) bog.step(1/480,1,.2,.4,true,1,1,true);
if (bog.bog > .01) throw Error('Reversing on low pressure should release the car');
const soft = (v: number, weight: number, low = false) => {
  const s = new Sand();
  for (let k=0;k<480;k++) s.step(1/480,1,v,.5,false,weight,1,low);
  return s.depth;
};
if (!(soft(3,1) > soft(10,1) && soft(3,1) > soft(3,1,true) && soft(3,1) > soft(3,.7)))
  throw Error('Flotation regression');

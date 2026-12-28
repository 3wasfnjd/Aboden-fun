import { Car } from '../src/physics/car.ts';
import { Driver, newInput } from '../src/physics/driver.ts';
import { DT } from '../src/physics/params.ts';
import { useVehicle, VEHICLES } from '../src/vehicle.ts';
import { World } from '../src/world/world.ts';

const track = new World().as;
const mode = { analogSteer: false, analogPedals: false, help: 1, gearbox: 'auto' } as const;

// Same flat test strip for every car. Only the softness changes for the sand run.
function run(speed: number, seconds: number, input: Partial<ReturnType<typeof newInput>>, soft = 0) {
  const strip = Object.assign(Object.create(track), {
    height: () => 0, ground: () => 0, normal: () => ({ x: 0, y: 0, z: 1 }),
    sample: (s: number, out = {}) => Object.assign(out, {
      s, x: 0, y: s, z: 0, heading: 0, curvature: 0, slope: 0, bank: 0,
      edgeL: 6, edgeR: 8, open: 1, lineD: 0, lineV: 30,
    }),
    project: (x: number, y: number, _hint: number, out = {}) => Object.assign(out, { s: y, d: x }),
    surface: (_s: number, _d: number, out = {}) => Object.assign(out, { water: 0, patch: 0, soft, dirt: .04 }),
    foot: () => ({ d: 0, h: 0, z: 0 }), near: () => ({ way: null }),
    solidsNear: () => [],
  });
  const car = new Car(strip), driver = new Driver(car), controls = Object.assign(newInput(), input);
  car.place(500, 0, 0, speed);
  for (let k = 0; k < Math.round(seconds / DT); k++) {
    car.step(driver.step(controls, mode));
    car.events.length = 0;
  }
  return car;
}

for (const { id } of VEHICLES) {
  useVehicle(id);
  const speed = run(0, 4, { throttle: 1 }).speed;
  const coast = run(25, 1, {}).speed;
  const stop = run(25, 1, { brake: .5 }).speed;
  const yaw = Math.abs(run(15, .7, { steer: .6 }).yaw);
  const sand = run(0, 4, { throttle: 1 }, 1).speed;
  console.log(id, { speed, coast, stop, yaw, sand });
  if (!(speed > 10 && speed < 50 && stop >= 0 && stop < coast - 5 && yaw > .1 && yaw < 2 && sand > 5 && sand < speed))
    throw Error(id + ' failed driving checks');
}

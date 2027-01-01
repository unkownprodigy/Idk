// The test run agrees with itself: shorter gears pull harder and top out sooner.
import assert from 'node:assert'; import { BIKES } from '../js/config.js'; import { fit, tune } from '../js/physics.js'; import { run } from '../js/dyno.js';
fit(0); const at = o => { tune(o); return run(BIKES[0].maps[1]); }, stock = at({}), short = at({ gear: 1.25 }), long = at({ gear: 0.85 }), low = at({ band: 1.2 });
assert(stock.to30 > 1 && stock.to30 < 3.5 && stock.quarter > 10 && stock.quarter < 30); assert(short.top < stock.top * 0.9 && long.top > stock.top * 1.02); assert(short.to30 <= stock.to30 && long.to30 >= stock.to30 && low.top <= stock.top * 1.01);
console.log('dyno ok', stock.to30.toFixed(2), stock.quarter.toFixed(1), short.to30.toFixed(2), long.to30.toFixed(2));

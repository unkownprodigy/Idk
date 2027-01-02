// Trophies: things to have done at least once, each with a present. What they count is in save.stats, and a few other places in a save. No graphics
// in here, so tests/ can run it. save.won holds the ids of those he has.
import { UNITS } from './config.js';
import { levelOf, total, COINS } from './missions.js';

const MILE = UNITS * 1609.34, stat = k => s => s.stats?.[k] || 0;
// [id, name, what for, how much of it he has, how much it takes, cash]
export const TROPHIES = [
  ['smoke', 'Smoke signal', 'Do your first burnout', stat('burnouts'), 1, 200],
  ['cook', 'Slow cooked', 'Spend 60 seconds in burnouts', stat('burnt'), 60, 800],
  ['pop', 'Bang', 'Burn a tire until it pops', stat('pops'), 1, 400],
  ['pops', 'Tire bill', 'Pop 10 tires', stat('pops'), 10, 2000],
  ['donut', 'Fresh donut', 'Spin all the way round in a burnout', stat('donuts'), 1, 200],
  ['dozen', 'Dozen donuts', 'Spin 12 donuts', stat('donuts'), 12, 900],
  ['launch', 'Hot launch', 'Pull away on a hot tire 10 times', stat('launches'), 10, 700],
  ['nose', 'Other end up', 'Do a stoppie', stat('stoppies'), 1, 200],
  ['noses', 'Nose job', 'Do 25 stoppies', stat('stoppies'), 25, 1200],
  ['drift', 'Sideways', 'Do 15 drifts', stat('drifts'), 15, 800],
  ['ten', 'Ten seconds up', 'Hold a wheelie for 10 seconds', s => s.best || 0, 10, 300],
  ['minute', 'One wheel wonder', 'Hold a wheelie for 60 seconds', s => s.best || 0, 60, 4000],
  ['mile', 'Unicycle', 'Ride 5 miles on one wheel', s => stat('up')(s) / MILE, 5, 1500],
  ['far', 'Long way home', 'Ride 50 miles', s => stat('far')(s) / MILE, 50, 2500],
  ['flip', 'Upside down', 'Land 1 flip', stat('flips'), 1, 200],
  ['flips', 'Washing machine', 'Land 50 flips', stat('flips'), 50, 3000],
  ['spin', 'Dizzy', 'Land 20 360s', stat('spins'), 20, 1500],
  ['air', 'Frequent flyer', 'Stay in the air for 5 seconds', stat('air'), 5, 1000],
  ['high', 'Roof view', 'Jump 60 feet high', stat('high'), 60, 1200],
  ['combo', 'Full house', 'Build a combo to x15', stat('mult'), 15, 1500],
  ['rich', 'Payday', 'Bank $2,000 in one combo', stat('paid'), 2000, 2000],
  ['cops', 'Ghost', 'Get away from the police 5 times', stat('escapes'), 5, 1500],
  ['fall', 'Rubber bones', 'Crash 50 times', stat('crashes'), 50, 500],
  ['token', 'Collector', 'Find every hidden coin', s => s.coins?.length || 0, COINS, 5000],
  ['stars', 'Star rider', 'Earn 40 mission stars', s => total(s.stars || {}), 40, 4000],
  ['zones', 'Zoned out', 'Clear 10 wheelie zones', stat('zones'), 10, 1500],
  ['rings', 'Ringmaster', 'Fly through 30 rings', stat('rings'), 30, 1500],
  ['gold', 'Gold rush', 'Catch 5 gold cars', stat('golds'), 5, 1500],
  ['laps', 'Round and round', 'Finish 10 laps', stat('laps'), 10, 2000],
  ['snap', 'Say cheese', 'Get flashed by 20 speed cameras', stat('flashed'), 20, 800],
  ['level', 'City legend', 'Reach level 15', s => levelOf(s.points || 0), 15, 3000],
  ['spell', 'Spelling bee', 'Collect all the letters of REARBOUND', stat('words'), 1, 1000],
  ['wake', 'Slipstreamer', 'Ride in the wake of 20 cars', stat('wakes'), 20, 900],
  ['wrong', 'Against the grain', 'Hold a wheelie on the wrong side for 60 seconds', stat('wrong'), 60, 1500],
  ['calls', 'On demand', 'Do 15 tricks that are called out', stat('calls'), 15, 1500],
  ['sweet', 'Spirit level', 'Hold the perfect balance for 11 seconds', stat('sweet'), 11, 2000],
  ['tape', 'Finisher', 'Break the tape 5 times', stat('tapes'), 5, 1000],
  ['kit', 'Fully loaded', 'Fit 6 parts to one bike', stat('parts'), 6, 1200],
  ['peak', 'Top of the world', 'Ride to the summit', s => +!!s.spots?.includes('summit'), 1, 500],
  ['map', 'Been everywhere', 'Find all 12 places round Coast City', s => s.spots?.length || 0, 12, 3000],
  ['moto', 'Holeshot', 'Win gold at the motocross park', s => s.mx?.medal || 0, 3, 2000],
].map(([id, name, about, has, need, cash]) => ({ id, name, about, has, need, cash }));
// Those he has just earned. Marks them as his.
export function earned(save) {
  save.won ||= [];
  const now = TROPHIES.filter(t => !save.won.includes(t.id) && t.has(save) >= t.need);
  save.won.push(...now.map(t => t.id));
  return now;
}

// The free demo is this same game with a few doors closed. tools/one-file.mjs makes it (DEMO=1): there these two are set, here they never are.
export const DEMO = false;
export const STORE = ''; // where the full game is sold
export const FREE = ['s1', 's2', 's3']; // the missions that are in it
export const inDemo = id => !DEMO || FREE.includes(id);

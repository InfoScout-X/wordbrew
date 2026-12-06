// config.js — the numbers that tune Wordbrew. One place, no magic numbers
// scattered through the engine: change a round here and the whole game follows.

export const GAME_NAME = 'Wordbrew';
export const GAME_TAGLINE = 'Anagram alchemy: brew words from a bubbling rack.';

export const ROUNDS = 3; // cauldrons per game
export const ROUND_SECONDS = 90; // the clock per cauldron
export const MIN_WORD = 3; // brews shorter than this do not count
export const RACK_SIZE = 6; // letters in every cauldron

// Points for a brew of each length. A six-letter brew uses the whole rack.
export const LENGTH_POINTS = { 3: 30, 4: 40, 5: 60, 6: 120 };
export const WHOLE_RACK_BONUS = 150; // the Philosopher's Word: all six letters
export const VOLATILE_MULTIPLIER = 2; // a brew touching a golden letter
export const CHAIN_CAP = 5; // the chain multiplier stops growing here

// How the game explains itself, in the player's own words.
export const HOW_TO_PLAY = [
  'Brew words from the six letters in the cauldron. Type or tap the letters, press Enter.',
  'Chain reaction: start a word with the last letter of the word before it and your multiplier grows.',
  'Golden letters are volatile: any brew that uses one scores double.',
  'Brew all six letters at once to find the Philosopher\u2019s Word: +150 and the round ends in glory.',
];

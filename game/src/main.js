// main.js — wires the page to the engine: keyboard and mouse in, screens out.
// No rules live here; every brew, tick, and round change goes through engine.js.
import { brewWord, finalTally, newGame, nextRound, restart, startRound, tick } from './engine.js';
import {
  bindElements, praiseFor, renderFinal, renderFound, renderHowTo,
  renderHud, renderPlay, renderRack, renderRoundEnd, say, showScreen,
} from './render.js';
import { stageShot } from './shots.js';

const el = bindElements(document);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

let game;
let timer = null;

function draw() {
  if (game.status === 'title') showScreen(el, 'title');
  else if (game.status === 'playing') { showScreen(el, 'play'); renderPlay(el, game); }
  else if (game.status === 'roundEnd') showScreen(el, 'roundEnd');
  else showScreen(el, 'over');
}

function startTimer() {
  stopTimer();
  let last = Date.now();
  timer = setInterval(() => {
    const now = Date.now();
    const dt = (now - last) / 1000;
    last = now;
    if (game.status === 'playing' && tick(game, dt)) {
      const summary = game.roundsPlayed[game.roundsPlayed.length - 1];
      if (game.status === 'roundEnd') {
        renderRoundEnd(el, summary);
        say(el, 'info', "Time's up — see how the round went.");
      } else {
        renderFinal(el, finalTally(game));
      }
      draw();
    } else if (game.status === 'playing') {
      renderHud(el, game);
    }
  }, 100);
}

function stopTimer() {
  if (timer !== null) { clearInterval(timer); timer = null; }
}

function submitBrew() {
  if (game.status !== 'playing') return;
  const word = el.wordInput.value.trim();
  if (!word) return;
  const result = brewWord(game, word);
  el.wordInput.value = '';
  el.wordInput.focus();
  if (result.ok) {
    say(el, 'good', praiseFor(result));
    renderPlay(el, game);
    if (result.wholeRack) {
      const summary = game.roundsPlayed[game.roundsPlayed.length - 1];
      if (game.status === 'roundEnd') renderRoundEnd(el, summary);
      else renderFinal(el, finalTally(game));
      draw();
    }
  } else {
    say(el, 'bad', `${result.word || 'That'} — ${result.reason}.`);
    renderHud(el, game);
  }
}

function shuffleRack() {
  if (game.status !== 'playing') return;
  const letters = game.rackDisplay.slice();
  for (let i = letters.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  game.rackDisplay = letters;
  renderRack(el, game);
  el.wordInput.focus();
}

renderHowTo(el);

if (shot) {
  // Screenshot mode: stage a real scene, draw it once, no timer.
  const staged = stageShot(shot, seed);
  game = staged.game;
  if (staged.screen === 'title') showScreen(el, 'title');
  else if (staged.screen === 'play') {
    showScreen(el, 'play');
    renderPlay(el, game);
    const last = game.roundWords[game.roundWords.length - 1];
    if (last) say(el, 'good', praiseFor(last));
  } else if (staged.screen === 'roundEnd') {
    renderRoundEnd(el, staged.summary);
    showScreen(el, 'roundEnd');
  }
} else {
  game = newGame(seed);
  draw();
  startTimer();
}

el.startButton.addEventListener('click', () => {
  game.status = 'playing';
  el.wordInput.value = '';
  say(el, 'info', `Brew words from ${game.rack} — ${game.timeLeft | 0}s on the clock.`);
  draw();
  el.wordInput.focus();
});

el.brewButton.addEventListener('click', submitBrew);
el.wordInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') submitBrew();
});
el.wordInput.addEventListener('input', () => {
  el.wordInput.value = el.wordInput.value.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 6);
});
el.rack.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile || game.status !== 'playing') return;
  if (el.wordInput.value.length < 6) el.wordInput.value += tile.dataset.letter;
  el.wordInput.focus();
});
el.shuffleButton.addEventListener('click', shuffleRack);
el.clearButton.addEventListener('click', () => {
  el.wordInput.value = '';
  el.wordInput.focus();
});
el.nextButton.addEventListener('click', () => {
  // A round-end screen only ever appears mid-game (the last round ends
  // straight on the final tally), so this always steps into the next round.
  if (game.status !== 'roundEnd') return;
  nextRound(game);
  el.wordInput.value = '';
  say(el, 'info', `Cauldron ${game.round}: ${game.rack} — brew away.`);
  draw();
  el.wordInput.focus();
});
el.againButton.addEventListener('click', () => {
  restart(game, game.seed + 1);
  el.wordInput.value = '';
  say(el, 'info', `Fresh cauldrons — round 1 is ${game.rack}.`);
  draw();
  startTimer();
  el.wordInput.focus();
});

// ==========================================
// 8b. FIRST-RUN TUTORIAL (interactive: each step waits for the real action)
// ==========================================
const TUTORIAL = [
  { text: 'Welcome! This is your capital, marked with a crown. Tap it.',
    done: () => { const cap = state.cities.find(c => c.owner === me() && c.isCapital); return !!(cap && state.selectedTile && state.selectedTile.x === cap.x && state.selectedTile.y === cap.y); } },
  { text: 'Your first unit stands on the capital. The dots show where it can go: tap one to move.',
    done: () => state.units.some(u => u.owner === me() && u.moved) },
  { text: 'Houses on the map are villages. Move a unit onto one, and on your next turn tap Found City to grow your realm.', button: 'Got it' },
  { text: 'Research unlocks new units and ways to harvest the land. Open Research.', target: 'btn-research',
    done: () => document.getElementById('research-screen').style.display === 'flex' },
  { text: 'Each tech costs more the more cities you have. Close this screen when you are ready.', target: 'btn-research-close',
    done: () => document.getElementById('research-screen').style.display !== 'flex' },
  { text: 'Tap your capital to train units with gold. When you have done what you want, tap End Turn.', target: 'btn-end-turn',
    done: () => state.turn >= 2 },
  { text: 'Well played! Next unit finds units that can still act. Conquer every rival, or in Chronicle mode, score the most in 30 turns. The Codex in the menu explains every unit.', button: 'Start playing' }
];
let tutorialStep = -1;

function startTutorial() {
  tutorialStep = 0;
  renderTutorial();
}

function endTutorial() {
  tutorialStep = -1;
  prefs.tutorialDone = true;
  savePrefs();
  document.getElementById('tutorial').hidden = true;
  document.querySelectorAll('.tut-target').forEach(e => e.classList.remove('tut-target'));
}

function renderTutorial() {
  const el = document.getElementById('tutorial');
  document.querySelectorAll('.tut-target').forEach(e => e.classList.remove('tut-target'));
  if (tutorialStep < 0) { el.hidden = true; return; }
  const step = TUTORIAL[tutorialStep];
  document.getElementById('tut-step').textContent = `${tutorialStep + 1} / ${TUTORIAL.length}`;
  document.getElementById('tut-text').textContent = t('tut.' + (tutorialStep + 1));
  const next = document.getElementById('btn-tut-next');
  next.hidden = !step.button;
  next.textContent = step.button ? t(step.button === 'Start playing' ? 'tut.startPlaying' : 'tut.gotIt') : '';
  if (step.target) document.getElementById(step.target).classList.add('tut-target');
  el.hidden = false;
}

function advanceTutorial() {
  tutorialStep += 1;
  if (tutorialStep >= TUTORIAL.length) endTutorial();
  else renderTutorial();
}

// Called after anything the player does; moves on when the current step is done
function tutorialTick() {
  if (tutorialStep < 0) return;
  const step = TUTORIAL[tutorialStep];
  if (step.done && step.done()) advanceTutorial();
}

document.getElementById('btn-tut-next').onclick = advanceTutorial;
document.getElementById('btn-tut-skip').onclick = endTutorial;

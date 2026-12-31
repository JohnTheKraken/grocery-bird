import './styles.css';
import { GroceryBirdGame } from './game';
import { GroceryBirdUI } from './ui';

const canvasHost = document.getElementById('canvas-host')!;
const uiHost = document.getElementById('ui-host')!;

let game: GroceryBirdGame;

const ui = new GroceryBirdUI(uiHost, {
  onSelectSpecies: (id) => game.selectSpecies(id),
  onStart: (id) => game.startNewGame(id),
  onResume: () => game.resumeGame(),
  onReturnToTitle: () => game.returnToTitle(),
  onToggleMute: () => game.toggleMute(),
});

game = new GroceryBirdGame(
  canvasHost,
  (snap) => ui.updateHud(snap),
  (phase, survival) => ui.setPhase(phase, survival)
);

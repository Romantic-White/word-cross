import './style.css';
import './modals.css';
import { WordCrossApp } from './ui/app.ts';
import { initGameTooltips } from './ui/tooltip.ts';

const root = document.getElementById('app');
if (root) {
  new WordCrossApp(root);
}

initGameTooltips();

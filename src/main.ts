import './style.css';
import { WordCrossApp } from './ui/app.ts';

const root = document.getElementById('app');
if (root) {
  new WordCrossApp(root);
}

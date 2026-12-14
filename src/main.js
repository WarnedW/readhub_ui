import './styles.css';
import { createLayout } from './ui/layout.js';

const app = document.querySelector('#app');
const layout = createLayout(app, document.querySelector('#feedback'));
const demo = new URLSearchParams(location.search).get('demo') === '1';

if (demo) {
  void import('./features/demo/demo.js').then(({ startDemo }) => startDemo(app, layout));
} else {
  void import('./app.js').then(({ startLive }) => startLive(app, layout));
}

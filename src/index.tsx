import { createRoot } from 'react-dom/client';
import 'tailwindcss/tailwind.css';
import App from 'components/App';

const container = document.getElementById('root') as HTMLDivElement;
const root = createRoot(container);

function render() {
  root.render(<App />);
}
// Private Desk disallows third-party icon requests. Register the small local set before mounting the sidebar.
if (document.documentElement.dataset.privateDesk === 'yes') {
  void import('./pages/extensions/deskIcons').then(render, render);
} else render();

import { createRoot, type Root } from 'react-dom/client';
import { ColorLab } from './ColorLab';
import './styles.css';

let activeRoot: Root | null = null;
let activeContainer: HTMLElement | null = null;

function unmount(view?: HTMLElement) {
  if (!activeRoot) return;
  if (view && activeContainer && !view.contains(activeContainer)) return;
  activeRoot.unmount();
  activeRoot = null;
  activeContainer = null;
}

function html() {
  return '<div class="color-react-root" data-color-react-root></div>';
}

function mount(view: HTMLElement, initialId?: string, onSelect?: (id: string) => void) {
  unmount(view);
  try {
    localStorage.removeItem('tianhua-color-mode');
  } catch {
    // Storage can be unavailable in hardened browser contexts.
  }
  const container = view.querySelector<HTMLElement>('[data-color-react-root]');
  if (!container) return;
  activeContainer = container;
  activeRoot = createRoot(container);
  activeRoot.render(<ColorLab initialId={initialId} onSelect={onSelect} />);
}

declare global {
  interface Window {
    PORTAL_COLORS?: {
      html: () => string;
      mount: (view: HTMLElement, initialId?: string, onSelect?: (id: string) => void) => void;
      unmount: (view?: HTMLElement) => void;
    };
  }
}

window.PORTAL_COLORS = { html, mount, unmount };

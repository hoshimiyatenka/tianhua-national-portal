import { createRoot, type Root } from 'react-dom/client';
import AccountCenter from './TianhuaAccountCenter';
import './styles.css';

type IdentityRecord = {
  name: string;
  idNo: string;
  region: string;
  submittedAt?: number;
};

type AccountSession = {
  roleKey: string;
  person: string;
  no: string;
  state: string;
  at?: number;
  demo?: boolean;
  phone?: string;
  identityStatus?: string;
  identityReceipt?: string;
  identity?: IdentityRecord | null;
};

type IdentitySubmission = {
  name: string;
  idNo: string;
  region: string;
};

type IdentityResult = {
  ok: boolean;
  message: string;
  session?: AccountSession;
};

type AccountHost = {
  session: AccountSession;
  initialTab: string;
  onRoleSwitch: (roleKey: string) => void;
  onIdentitySubmit: (payload: IdentitySubmission) => IdentityResult;
  onSaveProfile: (name: string) => void;
  onLogout: () => void;
  onReset: () => void;
};

let activeRoot: Root | null = null;
let activeContainer: HTMLElement | null = null;

function unmount(view?: HTMLElement) {
  if (!activeRoot) return;
  if (view && activeContainer && !view.contains(activeContainer)) return;
  activeRoot.unmount();
  activeRoot = null;
  activeContainer = null;
}

function mount(view: HTMLElement, host: AccountHost) {
  unmount(view);
  const container = view.querySelector<HTMLElement>('[data-account-react-root]');
  if (!container) return;
  activeContainer = container;
  activeRoot = createRoot(container);
  activeRoot.render(
    <AccountCenter
      session={host.session}
      initialTab={host.initialTab}
      onRoleSwitch={host.onRoleSwitch}
      onIdentitySubmit={host.onIdentitySubmit}
      onSaveProfile={host.onSaveProfile}
      onLogout={host.onLogout}
      onReset={host.onReset}
    />
  );
}

declare global {
  interface Window {
    PORTAL_ACCOUNT_REACT?: {
      mount: (view: HTMLElement, host: AccountHost) => void;
      unmount: (view?: HTMLElement) => void;
    };
  }
}

window.PORTAL_ACCOUNT_REACT = { mount, unmount };

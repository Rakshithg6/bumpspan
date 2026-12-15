import { act } from 'react-dom/test-utils';
import { createRoot } from 'react-dom/client';

export function renderInAct(container: HTMLElement) {
  act(() => {
    createRoot(container).render(<div />);
  });
}

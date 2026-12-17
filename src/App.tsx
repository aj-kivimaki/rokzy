import { StrictMode } from 'react';
// `RouterProvider` from the main entry, like every other React Router import: under
// Vitest, `react-router/dom` resolves to a separate copy with its own contexts. The
// `/dom` variant only adds `flushSync` support, which this app does not use.
import { RouterProvider, type DataRouter } from 'react-router';

export function App({ router }: { router: DataRouter }) {
  return (
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  );
}

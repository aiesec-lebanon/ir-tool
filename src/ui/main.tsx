import './aiesec/tokens.css';
import './aiesec/bundle.css';
import './app.css';
import { QueryClientProvider } from '@tanstack/react-query';
import { Link, RouterProvider } from '@tanstack/react-router';
import { type AnchorHTMLAttributes, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { LinkProvider } from './aiesec/LinkProvider.tsx';
import { ToastProvider } from './aiesec/Toast.tsx';
import { client } from './api.ts';
import { keepFocus } from './frame/focus.ts';
import { router } from './routes.tsx';

const RouterLink = ({ href = '/', ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <Link to={href} {...rest} />;

keepFocus();
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <LinkProvider component={RouterLink}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </LinkProvider>
    </QueryClientProvider>
  </StrictMode>,
);

import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  notFound,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { lazy, Suspense } from 'react';
import { z } from 'zod';
import { canEdit, canPartner, canView } from '../shared/access.ts';
import { readAddress, writeAddress } from './address.ts';
import { ApiError, client, me, network } from './api.ts';
import { BottomBar, OfficeBar } from './frame/Bar.tsx';
import { ROLES } from './guide/roles.ts';
import { insightsSearch } from './insights/search.ts';
import { NetworkPage } from './network/page.tsx';
import { networkSearch } from './network/search.ts';
import { rememberOffice, startAt } from './offices.ts';
import { Choose } from './pages/Choose.tsx';
import { Broken, NoAccess, NotFound, Privacy } from './pages/Plain.tsx';
import { SignIn } from './pages/SignIn.tsx';
import { Tours } from './tour/Tours.tsx';

const root = createRootRoute({ component: Outlet, notFoundComponent: NotFound, errorComponent: Broken });

const signIn = createRoute({
  getParentRoute: () => root,
  path: '/signin',
  validateSearch: z.object({
    to: z.string().optional().catch(undefined),
    failed: z.literal('1').optional().catch(undefined),
    expired: z.literal('1').optional().catch(undefined),
  }),
  component: SignIn,
});
const privacy = createRoute({ getParentRoute: () => root, path: '/privacy', component: Privacy });
const status = createRoute({
  getParentRoute: () => root,
  path: '/status',
  component: lazyRouteComponent(() => import('./pages/Status.tsx'), 'StatusPage'),
});
const howItWorks = createRoute({
  getParentRoute: () => root,
  path: '/how-it-works',
  component: lazyRouteComponent(() => import('./guide/page.tsx'), 'HowItWorks'),
});
const guide = createRoute({
  getParentRoute: () => root,
  path: '/how-it-works/$role',
  params: {
    parse: ({ role }) => {
      const known = ROLES.find((one) => one === role);
      if (!known) throw notFound();
      return { role: known };
    },
  },
  component: lazyRouteComponent(() => import('./guide/page.tsx'), 'Guide'),
});
const noAccess = createRoute({ getParentRoute: () => root, path: '/no-access', component: NoAccess });

const signedIn = createRoute({
  getParentRoute: () => root,
  id: 'signed-in',
  beforeLoad: async ({ location }) => {
    const { held } = await client.ensureQueryData(me).catch((error) => {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      throw redirect({ to: '/signin', search: location.pathname === '/' ? {} : { to: location.href } });
    });
    if (held.length === 0) throw redirect({ to: '/no-access' });
    return { held, offices: await client.ensureQueryData(network) };
  },
  component: Tours,
});
const start = createRoute({
  getParentRoute: () => signedIn,
  path: '/',
  beforeLoad: ({ context: { held, offices } }) => {
    const officeId = startAt(held, offices);
    throw officeId ? redirect({ to: '/o/$officeId', params: { officeId } }) : redirect({ to: '/choose' });
  },
});
const choose = createRoute({
  getParentRoute: () => signedIn,
  path: '/choose',
  beforeLoad: ({ context: { held, offices } }) => {
    if (![...offices.open.keys()].some((id) => canView(held, id, offices.open))) throw redirect({ to: '/no-access' });
  },
  component: Choose,
});

const LogPanel = lazy(() => import('./log/LogPanel.tsx'));

const wholeId = z.coerce.number().int().positive();
const id = wholeId.catch(0);
const office = createRoute({
  getParentRoute: () => signedIn,
  path: '/o/$officeId',
  params: {
    parse: ({ officeId }) => ({ officeId: id.parse(officeId) }),
    stringify: ({ officeId }) => ({ officeId: `${officeId}` }),
  },
  validateSearch: z.object({
    log: z.literal('1').optional().catch(undefined),
    with: wholeId.optional().catch(undefined),
    edit: wholeId.optional().catch(undefined),
  }),
  beforeLoad: ({ context: { held, offices }, params: { officeId } }) => {
    if (!canView(held, officeId, offices.open)) throw redirect({ to: '/no-access' });
    rememberOffice(officeId);
  },
  component: function Office() {
    const { officeId } = office.useParams();
    return (
      <>
        <OfficeBar officeId={officeId} />
        <Outlet />
        <BottomBar officeId={officeId} />
        <Suspense>
          <LogPanel officeId={officeId} />
        </Suspense>
      </>
    );
  },
});
const waiting = createRoute({
  getParentRoute: () => office,
  path: '/',
  validateSearch: networkSearch,
  component: NetworkPage,
});
const lcs = createRoute({
  getParentRoute: () => office,
  path: '/lcs',
  beforeLoad: ({ context: { offices }, params: { officeId } }) => {
    if (offices.all.get(officeId)?.type !== 'mc') throw redirect({ to: '/no-access' });
  },
  validateSearch: networkSearch.pick({ off: true }),
  component: lazyRouteComponent(() => import('./lcs/page.tsx'), 'LcsPage'),
});
const partner = createRoute({
  getParentRoute: () => office,
  path: '/partners/$partnerId',
  params: {
    parse: ({ partnerId }) => ({ partnerId: id.parse(partnerId) }),
    stringify: ({ partnerId }) => ({ partnerId: `${partnerId}` }),
  },
  beforeLoad: ({ context: { offices }, params: { officeId, partnerId } }) => {
    if (!canPartner(officeId, partnerId, offices.all)) throw notFound();
  },
  component: lazyRouteComponent(() => import('./partner/page.tsx'), 'PartnerPage'),
});
const insights = createRoute({
  getParentRoute: () => office,
  path: '/insights',
  validateSearch: insightsSearch,
  component: lazyRouteComponent(() => import('./insights/page.tsx'), 'InsightsPage'),
});
const importer = createRoute({
  getParentRoute: () => office,
  path: '/import',
  beforeLoad: ({ context: { held, offices }, params: { officeId } }) => {
    if (!canEdit(held, officeId, offices.open)) throw redirect({ to: '/no-access' });
  },
  component: lazyRouteComponent(() => import('./import/page.tsx'), 'ImportPage'),
});

const tree = root.addChildren([
  signIn,
  privacy,
  status,
  howItWorks,
  guide,
  noAccess,
  signedIn.addChildren([start, choose, office.addChildren([waiting, lcs, partner, insights, importer])]),
]);

export const router = createRouter({
  routeTree: tree,
  scrollRestoration: true,
  defaultPreload: false,
  parseSearch: readAddress,
  stringifySearch: writeAddress,
});
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

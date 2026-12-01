import {
  createBrowserHistory,
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
} from '@tanstack/react-router';
import type { ComponentType } from 'react';
import { AnnualBudgetPage, AnnualBudgetsPage } from './pages/budgets/AnnualPage';
import { BudgetPage } from './pages/budgets/BudgetPage';
import {
  BudgetHeadsPage,
  CostCentresPage,
  DepartmentsPage,
  DistributionMethodsPage,
} from './pages/budgets/masters';
import { NewProposalPage, ProposalRecordPage } from './pages/budgets/ProposalPage';
import { ProposalsPage } from './pages/budgets/ProposalsPage';
import { ScenariosPage } from './pages/budgets/ScenariosPage';
import { ChoosePage } from './pages/ChoosePage';
import { EmailConfirmPage } from './pages/EmailConfirmPage';
import { ForgotPage } from './pages/ForgotPage';
import { HomePage } from './pages/HomePage';
import { NoAccessPage } from './pages/NoAccessPage';
import { PartiesPage } from './pages/parties/PartiesPage';
import { NewPartyPage, PartyRecordPage } from './pages/parties/PartyPage';
import { ResetPage } from './pages/ResetPage';
import { SecurityPage } from './pages/SecurityPage';
import { SignInPage } from './pages/SignInPage';
import { requirePermission } from './access';
import { RequireAuth, WebShell } from './shell';

const rootRoute = createRootRoute({ component: Outlet });

/** Pages for signed-in people only, in the app shell. */
const signedIn = (Page: ComponentType) =>
  function SignedInPage() {
    return (
      <RequireAuth>
        <WebShell>
          <Page />
        </WebShell>
      </RequireAuth>
    );
  };

/** Signed-in pages without the shell: the company choice comes before any company. */
const signedInBare = (Page: ComponentType) =>
  function SignedInBarePage() {
    return (
      <RequireAuth>
        <Page />
      </RequireAuth>
    );
  };

const parent = () => rootRoute;

const routeTree = rootRoute.addChildren([
  createRoute({ getParentRoute: parent, path: '/', component: signedIn(HomePage) }),
  createRoute({ getParentRoute: parent, path: '/signin', component: SignInPage }),
  createRoute({ getParentRoute: parent, path: '/forgot', component: ForgotPage }),
  createRoute({ getParentRoute: parent, path: '/reset/$token', component: ResetPage }),
  createRoute({
    getParentRoute: parent,
    path: '/email/confirm/$token',
    component: EmailConfirmPage,
  }),
  createRoute({ getParentRoute: parent, path: '/choose', component: signedInBare(ChoosePage) }),
  createRoute({
    getParentRoute: parent,
    path: '/account/security',
    component: signedIn(SecurityPage),
  }),
  // Parties (Part 06 §6.2.1): replaces the old build's Business Partners.
  createRoute({
    getParentRoute: parent,
    path: '/parties',
    beforeLoad: requirePermission('core.parties.view'),
    component: signedIn(PartiesPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/parties/new',
    beforeLoad: requirePermission('core.parties.create'),
    component: signedIn(NewPartyPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/parties/$id',
    beforeLoad: requirePermission('core.parties.view'),
    component: signedIn(PartyRecordPage),
  }),
  // Budget setup (finance.budgets): proposals, the annual budget and their masters.
  createRoute({
    getParentRoute: parent,
    path: '/budgets',
    beforeLoad: requirePermission('finance.budget_proposals.view'),
    component: signedIn(ProposalsPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/proposals/new',
    beforeLoad: requirePermission('finance.budget_proposals.create'),
    component: signedIn(NewProposalPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/proposals/$id',
    beforeLoad: requirePermission('finance.budget_proposals.view'),
    component: signedIn(ProposalRecordPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/annual',
    beforeLoad: requirePermission('finance.annual_budgets.view'),
    component: signedIn(AnnualBudgetsPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/annual/$id',
    beforeLoad: requirePermission('finance.annual_budgets.view'),
    component: signedIn(AnnualBudgetPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/departments',
    beforeLoad: requirePermission('core.departments.view'),
    component: signedIn(DepartmentsPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/cost-centres',
    beforeLoad: requirePermission('core.cost_centres.view'),
    component: signedIn(CostCentresPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/heads',
    beforeLoad: requirePermission('finance.budget_heads.view'),
    component: signedIn(BudgetHeadsPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/scenarios',
    beforeLoad: requirePermission('finance.budget_scenarios.view'),
    component: signedIn(ScenariosPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/distribution-methods',
    beforeLoad: requirePermission('finance.distribution_methods.view'),
    component: signedIn(DistributionMethodsPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/budgets/budget',
    validateSearch: (search: Record<string, unknown>) => ({
      scenario: typeof search.scenario === 'string' ? search.scenario : undefined,
    }),
    beforeLoad: requirePermission('finance.budget_scenarios.view'),
    component: signedIn(BudgetPage),
  }),
  createRoute({
    getParentRoute: parent,
    path: '/no-access',
    validateSearch: (search: Record<string, unknown>) => ({
      permission: typeof search.permission === 'string' ? search.permission : '',
    }),
    component: signedIn(NoAccessPage),
  }),
]);

// The packaged desktop app loads the build from file://, where only hash URLs work.
const history =
  typeof window !== 'undefined' && window.location.protocol === 'file:'
    ? createHashHistory()
    : createBrowserHistory();

export const router = createRouter({ routeTree, history });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

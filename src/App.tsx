/**
 * Application shell — client-side routing for Kung Fu Master.
 *
 * Routes: `/` dashboard · `/summary` · `/forest-layouts` · `/team-layouts`
 */

import { lazy, Suspense } from "react";
import { Switch, Route, Redirect, Router as WouterRouter } from "wouter";
import { LoadingState } from "@/components/layout/LoadingState";
import { TeamRobotNamesProvider } from "@/features/team-roster/TeamRobotNamesProvider";
import { MatchSessionProvider } from "@/features/match-session/useMatchSession";

const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const SummaryPage = lazy(() => import("@/pages/SummaryPage"));
const ForestLayoutsPage = lazy(() => import("@/pages/ForestLayoutsPage"));
const TeamLayoutsPage = lazy(() => import("@/pages/TeamLayoutsPage"));

function AppRoutes() {
  return (
    <Suspense fallback={<LoadingState showLogo basePath={import.meta.env.BASE_URL} />}>
      <Switch>
        <Route path="/" component={DashboardPage} />
        <Route path="/summary" component={SummaryPage} />
        <Route path="/forest-layouts" component={ForestLayoutsPage} />
        <Route path="/team-layouts" component={TeamLayoutsPage} />
        {/* Unknown paths fall back to the dashboard */}
        <Route>
          <Redirect to="/" />
        </Route>
      </Switch>
    </Suspense>
  );
}

export default function App() {
  // BASE_URL supports GitHub Pages sub-path deployment (e.g. /kung-fu-master/)
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <TeamRobotNamesProvider>
        <MatchSessionProvider>
          <AppRoutes />
        </MatchSessionProvider>
      </TeamRobotNamesProvider>
    </WouterRouter>
  );
}

/**
 * Application shell — client-side routing for the TrackMaster SPA.
 *
 * Routes:
 *   /         → live match dashboard
 *   /summary          → saved session database
 *   /forest-layouts   → Zone 2 KFS placement catalog
 *   /team-layouts     → per-team competition layout planner
 *   *         → redirect to dashboard (unknown URLs)
 */

import { lazy, Suspense } from "react";
import { Switch, Route, Redirect, Router as WouterRouter } from "wouter";
import { TeamRobotNamesProvider } from "@/features/team-roster/TeamRobotNamesProvider";
import { MatchSessionProvider } from "@/features/match-session/useMatchSession";

const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const SummaryPage = lazy(() => import("@/pages/SummaryPage"));
const ForestLayoutsPage = lazy(() => import("@/pages/ForestLayoutsPage"));
const TeamLayoutsPage = lazy(() => import("@/pages/TeamLayoutsPage"));

function AppRoutes() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">
          Loading TrackMaster...
        </div>
      }
    >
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
  // BASE_URL supports GitHub Pages sub-path deployment (e.g. /hku-robocon-2026-trackmaster/)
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

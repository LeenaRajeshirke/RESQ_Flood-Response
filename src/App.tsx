import { useEffect, useState } from 'react';
import { Layout, type PageId } from '@/components/Layout';
import { DemoPanel } from '@/components/DemoPanel';
import { useResqStore } from '@/store/useResqStore';
import { useDemoEngine } from '@/demo/demoEngine';
import { OverviewPage } from '@/pages/OverviewPage';
import { IncidentsPage } from '@/pages/IncidentsPage';
import { RoadsPage } from '@/pages/RoadsPage';
import { RoutesPage } from '@/pages/RoutesPage';
import { VerificationPage } from '@/pages/VerificationPage';
import { ScenariosPage } from '@/pages/ScenariosPage';

function App() {
  const store = useResqStore();
  const [page, setPage] = useState<PageId>('overview');
  const [notifOpen, setNotifOpen] = useState(false);
  const demo = useDemoEngine(store);

  // Refresh expired-evidence tasks as the demo clock advances.
  useEffect(() => {
    store.refreshExpiryTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.now]);

  const navigateWithLog = (p: PageId) => setPage(p);

  return (
    <Layout
      page={page}
      onNavigate={navigateWithLog}
      store={store}
      notifOpen={notifOpen}
      setNotifOpen={setNotifOpen}
      demoRunning={demo.running}
      demoSteps={demo.steps}
      onRunDemo={demo.run}
      onResetDemo={demo.resetDemo}
    >
      {page === 'overview' && <OverviewPage store={store} onNavigate={setPage} />}
      {page === 'incidents' && <IncidentsPage store={store} />}
      {page === 'roads' && <RoadsPage store={store} />}
      {page === 'routes' && <RoutesPage store={store} />}
      {page === 'verification' && <VerificationPage store={store} />}
      {page === 'scenarios' && <ScenariosPage store={store} />}

      <DemoPanel
        store={store}
        steps={demo.steps}
        running={demo.running}
        onContinueAfterMerge={demo.continueAfterMerge}
        onFinishStep8={demo.finishStep8}
      />
    </Layout>
  );
}

export default App;

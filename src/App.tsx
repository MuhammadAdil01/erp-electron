import { useQuery } from '@tanstack/react-query';
import { Toolbar } from './components/layout/Toolbar';
import { Sidebar } from './components/layout/Sidebar';
import { WorkspaceWindows } from './components/layout/workspace/WorkspaceWindows';
import { InventoryWindows } from './components/inventory/InventoryWindows';
import { useWindowManager } from './hooks/useWindowManager';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { settingsApi } from './api/administration.api';
import { setActiveDateFormat } from './utils/dateFormatter';

function MainApp() {
  const wm = useWindowManager();
  const { logout } = useAuth();

  return (
    <div className="flex flex-col h-screen w-screen bg-[#f0f0f0] overflow-hidden text-[11px] font-sans select-none">
      {/* User Info Bar */}
      <div className="flex items-center justify-end px-3 py-1 bg-gradient-to-b from-[#fff6d5] to-[#ffec99] border-b border-[#d4d0c8] text-[10.5px]">
        <button
          onClick={logout}
          className="px-3 py-0.5 bg-gradient-to-b from-[#f8f8f8] to-[#e4e4e4] border border-gray-500 text-[10.5px] shadow-sm rounded-[1px] hover:brightness-95 active:shadow-inner font-medium"
        >
          Log Out
        </button>
      </div>

      <Toolbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar onOpen={wm.openWindow} />
        <div className="flex-1 relative bg-white overflow-hidden">
          {/* Backstop: a render error in any window used to unmount the whole
              app to a white screen. Contain it to the workspace so the shell —
              and the Log Out button — stay usable. */}
          <ErrorBoundary label="This window">
            <WorkspaceWindows wm={wm} />
            <InventoryWindows nextZ={wm.nextZ} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}

function AppRouter() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <MainApp /> : <LoginScreen />;
}
function SystemSettingsSync() {
  const { activeCompanyId } = useAuth();
  useQuery({
    queryKey: ['settings-group', activeCompanyId, 'display'],
    queryFn: async () => {
      const data = await settingsApi.getGroup('display');
      if (data && typeof data.dateFormat === 'string') {
        setActiveDateFormat(data.dateFormat);
      }
      return data;
    },
    enabled: !!activeCompanyId,
    staleTime: 5 * 60 * 1000,
  });
  return null;
}

function App() {
  return (
    <AuthProvider>
      <SystemSettingsSync />
      <AppRouter />
    </AuthProvider>
  );
}

export default App;

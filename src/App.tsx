import { useQuery } from '@tanstack/react-query';
import { Toolbar } from './components/layout/Toolbar';
import { Sidebar } from './components/layout/Sidebar';
import { WorkspaceWindows } from './components/layout/workspace/WorkspaceWindows';
import { CockpitBoard } from './components/layout/workspace/CockpitBoard';
import { useWindowManager } from './hooks/useWindowManager';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginScreen } from './components/auth/LoginScreen';
import { PasswordExpiredScreen } from './components/auth/PasswordExpiredScreen';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { settingsApi } from './api/administration.api';
import { myDefaultsApi } from './api/setup.api';
import { setCompanyDateFormat, setPersonalDateFormat } from './utils/dateFormatter';
import { setTooltipsEnabled } from './utils/tooltips';

function MainApp() {
  const wm = useWindowManager();
  const { user, logout, isSuperAdmin } = useAuth();

  return (
    <div className="flex flex-col h-screen w-screen bg-[#f0f0f0] overflow-hidden text-[11px] font-sans select-none">
      {/* User Info Bar */}
      <div className="flex items-center justify-between px-3 py-1 bg-gradient-to-b from-[#fff6d5] to-[#ffec99] border-b border-[#d4d0c8] text-[10.5px]">
        <div className="flex items-center gap-3">
          <span className="font-bold text-gray-800">ERP System</span>
          <span className="text-gray-600">|</span>
          <span className="text-gray-700">
            Logged in as: <span className="font-bold">{user?.name}</span>
            {/* Only add the badge when the name doesn't already say it — the
                seeded platform account is literally named "Super Admin", and
                showing both read as the same words twice in a row. */}
            {isSuperAdmin && !user?.name?.toLowerCase().includes('super admin') && (
              <span className="ml-1.5 px-1.5 py-0.5 bg-[#f39c12] text-white text-[9px] font-bold rounded-sm">SUPER ADMIN</span>
            )}
          </span>
        </div>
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
          <ErrorBoundary label="My Cockpit">
            <CockpitBoard onOpen={wm.openWindow} />
          </ErrorBoundary>
          <ErrorBoundary label="This window">
            <WorkspaceWindows wm={wm} />
          </ErrorBoundary>
        </div>
      </div>
    </div>
  );
}

function AppRouter() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <LoginScreen />;
  return user?.passwordExpired ? <PasswordExpiredScreen /> : <MainApp />;
}
function SystemSettingsSync() {
  const { activeCompanyId, user } = useAuth();
  useQuery({
    queryKey: ['settings-group', activeCompanyId, 'display'],
    queryFn: async () => {
      const data = await settingsApi.getGroup('display');
      if (data && typeof data.dateFormat === 'string') {
        setCompanyDateFormat(data.dateFormat);
      }
      setTooltipsEnabled(data?.showTooltips !== false);
      return data;
    },
    enabled: !!activeCompanyId,
    staleTime: 5 * 60 * 1000,
  });
  useQuery({
    queryKey: ['my-defaults', activeCompanyId, user?.id],
    queryFn: async () => {
      const mine = await myDefaultsApi.get();
      const display = mine.defaults?.display as Record<string, unknown> | undefined;
      setPersonalDateFormat(typeof display?.dateFormat === 'string' ? display.dateFormat : null);
      return mine;
    },
    enabled: !!activeCompanyId && !!user && !user.passwordExpired,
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

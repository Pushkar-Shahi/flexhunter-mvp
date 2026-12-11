import { CalendarClock, Clock, RefreshCw } from 'lucide-react';
import React, { useState, useEffect, useRef } from 'react';
import Sidebar, { LogoMark } from './components/Sidebar';
import TopBar from './components/TopBar';
import BottomNav from './components/BottomNav';
import ProfileAvailabilityView from './components/ProfileAvailabilityView';
import FeedView from './components/FeedView';
import ApplicationTrackerView from './components/ApplicationTrackerView';
import SavedJobsView from './components/SavedJobsView';
import EmailDraftModal from './components/EmailDraftModal';
import { InstallBanner } from './components/InstallPrompt';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import DemoDataNotice from './components/DemoDataNotice';
import AccountCard from './components/AccountCard';
import { useJobs } from './hooks/useJobs';
import { useExtensionHandoff } from './hooks/useExtensionHandoff';
import { useSync } from './hooks/useSync';
import { cloud as realCloud } from './lib/supabase';
import { isDemoEntry, isDemoWeek } from './lib/demoData';
import { entryFor, localDay, markApplied, toggleSaved } from './lib/saved';
import { ownPortfolio, readBrowserData } from './lib/browserData';
import { CheckCircle2 } from 'lucide-react';

// Set after sign out or account delete so other open tabs drop the student's data too.
const CLEARED_KEY = 'flexhunter_cleared';

const ADDRESS = { settings: 'week', feed: 'feed', tracker: 'tracker', saved: 'saved' };
const viewFromAddress = () => Object.keys(ADDRESS).find((view) => location.hash === `#/${ADDRESS[view]}`);

export default function App({ cloud = realCloud }) {
  // Navigation: 'settings' | 'feed' | 'tracker' | 'saved'
  // Each screen has its own address (#/feed), which also works on static hosting.
  const [activeView, setView] = useState(() => viewFromAddress() ?? 'settings');
  const setActiveView = (view) => {
    setView(view);
    history.pushState(null, '', `#/${ADDRESS[view]}`);
  };
  useEffect(() => {
    // Back, forward, or an address typed by hand.
    const follow = () => {
      const view = viewFromAddress();
      if (view) setView(view);
    };
    window.addEventListener('popstate', follow);
    window.addEventListener('hashchange', follow);
    return () => {
      window.removeEventListener('popstate', follow);
      window.removeEventListener('hashchange', follow);
    };
  }, []);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Theme State: 'light' | 'dark'
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('flexhunter_theme') || 'light';
  });

  const install = useInstallPrompt();

  // The job list, and when this browser last saw it
  const feed = useJobs();
  const [previousVisit] = useState(() => localStorage.getItem('flexhunter_last_visit'));
  // Remember which list was seen (not when it was looked at), so nothing posted since is missed.
  useEffect(() => {
    if (feed.status !== 'ready' || !feed.fetchedAt) return;
    const seen = localStorage.getItem('flexhunter_last_visit');
    if (!seen || Date.parse(feed.fetchedAt) > Date.parse(seen)) localStorage.setItem('flexhunter_last_visit', feed.fetchedAt);
  }, [feed.status, feed.fetchedAt]);
  const [demoKept, setDemoKept] = useState(() => localStorage.getItem('flexhunter_demo_kept') === '1');

  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // The student's data as saved in this browser
  const [stored] = useState(readBrowserData);

  // Constraints State (Screen 1)
  const [maxHours, setMaxHours] = useState(stored.maxHours);
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [stipendRequired, setStipendRequired] = useState(stored.stipendRequired);
  const [schedule, setSchedule] = useState(stored.schedule);
  const [name, setName] = useState(stored.name);
  const [portfolio, setPortfolio] = useState(stored.portfolio);
  // Bumped on reset or import so screens that keep their own copy of saved data reload it.
  const [dataVersion, setDataVersion] = useState(0);

  // Modals State
  const [draftEmailApp, setDraftEmailApp] = useState(null);

  // Toast State
  const [toastMessage, setToastMessage] = useState(null);

  // Applications CRM State (Screen 3 & Saved Jobs)
  const [applications, setApplications] = useState(stored.applications);

  // Sync theme with <html> class and localStorage
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('flexhunter_theme', theme);
  }, [theme]);

  // LocalStorage Persistence
  useEffect(() => {
    localStorage.setItem('flexhunter_exact_hours', maxHours.toString());
  }, [maxHours]);

  useEffect(() => {
    localStorage.setItem('flexhunter_exact_apps', JSON.stringify(applications));
  }, [applications]);

  useEffect(() => {
    localStorage.setItem('flexhunter_stipend_req', String(stipendRequired));
  }, [stipendRequired]);

  useEffect(() => {
    localStorage.setItem('flexhunter_name', name);
  }, [name]);

  useEffect(() => {
    localStorage.setItem('flexhunter_portfolio_link', portfolio);
  }, [portfolio]);

  useEffect(() => {
    localStorage.setItem('flexhunter_schedule', JSON.stringify(schedule));
  }, [schedule]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  useExtensionHandoff(setApplications, showToast);

  const sync = useSync({
    cloud,
    state: { applications, schedule, maxHours, stipendRequired, name, portfolio },
    apply: (data) => {
      setApplications(data.applications);
      setSchedule(data.schedule);
      setMaxHours(data.maxHours);
      setStipendRequired(data.stipendRequired);
      setName(data.name);
      setPortfolio(ownPortfolio(data.portfolio));
    }
  });

  // Save a role from the list, or take the save back
  const handleToggleSave = (job) => {
    const entry = entryFor(applications, job);
    if (entry && entry.status !== 'saved') return;
    setApplications((current) => toggleSaved(current, job, localDay()));
    showToast(entry ? `Removed "${job.title}" from Saved.` : `Saved "${job.title}".`);
  };

  // The student says they applied on the listing
  const handleApplied = (job) => {
    setApplications((current) => markApplied(current, job, localDay()));
    showToast(`Marked "${job.title}" as applied.`);
  };

  // Remove from Saved
  const handleRemoveFromSaved = (appId) => {
    setApplications(applications.filter((a) => a.id !== appId));
    showToast("Role removed from saved list.");
  };

  // Export Data Backup as JSON
  const handleExportData = () => {
    const backup = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      maxHours,
      remoteOnly,
      theme,
      applications,
      schedule,
      name,
      portfolio
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `flexhunter_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Data exported successfully!');
  };

  // Import Data Backup from JSON
  const handleImportData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (data.applications && Array.isArray(data.applications)) {
          setApplications(data.applications);
        }
        if (data.maxHours) {
          setMaxHours(data.maxHours);
        }
        if (data.theme) {
          setTheme(data.theme);
        }
        if (data.schedule) {
          setSchedule(data.schedule);
        }
        if (typeof data.name === 'string') {
          setName(data.name);
        }
        if (typeof data.portfolio === 'string') {
          setPortfolio(ownPortfolio(data.portfolio));
        }
        setDataVersion((v) => v + 1);
        showToast('Backup restored successfully!');
      } catch (err) {
        showToast('Error parsing JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  // Remove everything FlexHunter keeps in this browser, in storage and on screen
  const clearBrowserData = () => {
    // Only FlexHunter's own keys: other sites on this address share localStorage.
    Object.keys(localStorage)
      .filter((key) => key.startsWith('flexhunter_'))
      .forEach((key) => localStorage.removeItem(key));
    setApplications([]);
    setMaxHours(15);
    setRemoteOnly(true);
    setStipendRequired(false);
    setSchedule({});
    setName('');
    setPortfolio('');
    setTheme('light');
    setSearchQuery('');
    setDraftEmailApp(null);
    setDemoKept(false);
    setDataVersion((v) => v + 1);
    sync.clearStatus();
  };

  // Tells other open tabs to clear too. Only after a signed-in clear: they may hold the same student's data.
  const clearOtherTabs = () => localStorage.setItem(CLEARED_KEY, String(Date.now()));

  // Another tab signed out or deleted: stop syncing here, then clear without re-sending the signal.
  const onClearedElsewhere = useRef(null);
  onClearedElsewhere.current = async () => {
    await sync.signOut();
    clearBrowserData();
  };
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === CLEARED_KEY && event.newValue) onClearedElsewhere.current();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Clear this browser, and the account copy too when signed in
  const handleResetData = async () => {
    const signedIn = Boolean(sync.user);
    const question = signedIn
      ? 'Delete your FlexHunter data from your account and this browser?'
      : 'Delete your FlexHunter data from this browser?';
    if (!window.confirm(question)) return;
    if (signedIn) {
      try {
        await sync.removeAccountData();
      } catch (error) {
        showToast("Couldn't delete your account data. Nothing was removed.");
        return;
      }
    }
    clearBrowserData();
    if (signedIn) clearOtherTabs();
    showToast('Your data was cleared.');
  };

  // Signing out leaves nothing of this student's in the browser; the account copy stays.
  const handleSignOut = async () => {
    const warning = sync.unsynced ? " Some changes haven't synced yet and will be lost." : '';
    if (!window.confirm(`Sign out and remove FlexHunter data from this browser?${warning}`)) return;
    await sync.signOut();
    clearBrowserData();
    clearOtherTabs();
  };

  const getBreadcrumb = () => {
    switch (activeView) {
      case 'settings':
        return 'Settings / Availability & Preferences';
      case 'feed':
        return 'Discover / Match Feed';
      case 'tracker':
        return 'Tracker / Applications';
      case 'saved':
        return 'Collections / Saved Jobs';
      default:
        return 'FlexHunter';
    }
  };

  const savedApplications = applications.filter((a) => a.status === 'saved');

  const demoWeek = isDemoWeek(schedule);
  const demoEntries = applications.filter(isDemoEntry).length;
  const removeDemoData = () => {
    if (demoWeek) setSchedule({});
    setApplications((current) => current.filter((entry) => !isDemoEntry(entry)));
  };
  const keepDemoData = () => {
    localStorage.setItem('flexhunter_demo_kept', '1');
    setDemoKept(true);
  };

  // Keep the address in step with what is on screen.
  useEffect(() => {
    if (cloud && !sync.ready) return;
    const hash = cloud && !sync.user ? '#/login' : `#/${ADDRESS[activeView]}`;
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
  }, [cloud, sync.ready, sync.user, activeView]);

  // With accounts set up, the app sits behind the sign-in page.
  if (cloud && !sync.user) {
    return (
      <main className="min-h-[100dvh] fh-page font-['Plus_Jakarta_Sans',sans-serif] grid lg:grid-cols-[1.05fr_1fr]">
        {sync.ready && (
          <>
            <section className="relative overflow-hidden px-6 pt-10 pb-8 sm:px-10 lg:p-14 flex flex-col justify-between gap-10 text-white bg-gradient-to-br from-[#1f3f46] via-[#17323a] to-[#122026]">
              <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-blue-500/20 blur-3xl" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-16 h-72 w-72 rounded-full bg-emerald-300/10 blur-3xl" />
              <div className="relative flex items-center gap-3">
                <LogoMark className="w-10 h-10" />
                <span className="text-xl font-extrabold tracking-tight">FlexHunter</span>
              </div>
              <div className="relative space-y-4 max-w-md">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.08]">
                  Internships that fit around your classes.
                </h1>
                <p className="text-sm sm:text-base text-slate-200/90 leading-relaxed">
                  Add your timetable and weekly hour limit once. FlexHunter shows the roles that actually work for your week.
                </p>
              </div>
              <ul className="relative hidden lg:grid gap-3 max-w-md text-sm font-semibold text-slate-100">
                {[
                  [CalendarClock, 'Roles checked against your class timetable'],
                  [Clock, 'Weekly hour limits respected'],
                  [RefreshCw, 'Your week and applications sync across devices']
                ].map(([Icon, text]) => (
                  <li key={text} className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </section>
            <section className="flex flex-col items-center justify-center px-4 py-8 sm:px-8 lg:p-14 relative">
              <div className="w-full max-w-sm space-y-5">
                <AccountCard sync={sync} />
                {sync.status === 'blocked' && (
                  <button type="button" onClick={handleResetData} className="w-full min-h-11 text-sm font-bold underline cursor-pointer text-slate-700 dark:text-slate-300">
                    Delete this browser's data
                  </button>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    );
  }

  return (
    <div className="flex h-[100dvh] fh-page font-['Plus_Jakarta_Sans',sans-serif] overflow-hidden antialiased transition-colors">
      
      {/* Sidebar with all 5 active views */}
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
        savedCount={savedApplications.length}
        install={install}
      />

      {/* Main View Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* Top Bar with breadcrumb, search, theme toggle and data menu */}
        <TopBar
          signedIn={Boolean(sync.user)}
          breadcrumb={getBreadcrumb()}
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onExportData={handleExportData}
          onImportData={handleImportData}
          onResetData={handleResetData}
        />

        {/* Content View Container */}
        <main className="flex-1 min-h-0 p-4 sm:p-5 md:p-6 overflow-y-auto max-w-7xl w-full mx-auto">
          
          {!demoKept && (demoWeek || demoEntries > 0) && (
            <DemoDataNotice week={demoWeek} entries={demoEntries > 0} onRemove={removeDemoData} onKeep={keepDemoData} />
          )}

          {activeView === 'feed' && (
            <InstallBanner offer={install.offer} onInstall={install.install} onDismiss={install.dismiss} />
          )}

          {/* Screen 1: Availability & Preferences */}
          {activeView === 'settings' && (
            <>
              <ProfileAvailabilityView
                key={dataVersion}
                maxHours={maxHours}
                setMaxHours={setMaxHours}
                remoteOnly={remoteOnly}
                setRemoteOnly={setRemoteOnly}
                stipendRequired={stipendRequired}
                setStipendRequired={setStipendRequired}
                schedule={schedule}
                setSchedule={setSchedule}
                name={name}
                setName={setName}
                portfolio={portfolio}
                setPortfolio={setPortfolio}
                signedIn={Boolean(sync.user)}
                onSave={() => {
                  showToast("Preferences saved! Showing your curated match feed.");
                  setActiveView('feed');
                }}
              />
              {cloud && <AccountCard sync={sync} onSignOut={handleSignOut} />}
            </>
          )}

          {/* Screen 2: Job feed */}
          {activeView === 'feed' && (
            <FeedView
              key={dataVersion}
              feed={feed}
              prefs={{ maxHours, remoteOnly, stipendRequired, schedule }}
              previousVisit={previousVisit}
              applications={applications}
              onToggleSave={handleToggleSave}
              onApplied={handleApplied}
              searchQuery={searchQuery}
            />
          )}

          {/* Screen 3: Application Tracker (5-Column Kanban) */}
          {activeView === 'tracker' && (
            <ApplicationTrackerView
              applications={applications}
              setApplications={setApplications}
              onOpenDraftEmail={(app) => setDraftEmailApp(app)}
            />
          )}

          {/* View: Saved Jobs */}
          {activeView === 'saved' && (
            <SavedJobsView
              jobs={feed.jobs}
              prefs={{ maxHours, remoteOnly, stipendRequired, schedule }}
              savedApplications={savedApplications}
              onRemoveFromSaved={handleRemoveFromSaved}
              onGoToFeed={() => setActiveView('feed')}
            />
          )}

        </main>

        <BottomNav activeView={activeView} setActiveView={setActiveView} savedCount={savedApplications.length} />
      </div>


      {/* Actionable Follow-Up Email Generator Modal */}
      {draftEmailApp && (
        <EmailDraftModal
          application={draftEmailApp}
          profile={{ name, portfolio }}
          onClose={() => setDraftEmailApp(null)}
        />
      )}

      {/* Notification Toast */}
      {toastMessage && (
        <div role="status" className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-4 right-4 md:bottom-5 md:left-auto md:right-5 z-50 bg-black text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl flex items-center space-x-2 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}

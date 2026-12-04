import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import BottomNav from './components/BottomNav';
import ProfileAvailabilityView from './components/ProfileAvailabilityView';
import FeedView from './components/FeedView';
import ApplicationTrackerView from './components/ApplicationTrackerView';
import SavedJobsView from './components/SavedJobsView';
import ResumeStudioView from './components/ResumeStudioView';
import EmailDraftModal from './components/EmailDraftModal';
import { InstallBanner } from './components/InstallPrompt';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useJobs } from './hooks/useJobs';
import { entryFor, localDay, markApplied, toggleSaved } from './lib/saved';
import { initialApplications, initialScheduleSlots } from './data/mockData';
import { CheckCircle2 } from 'lucide-react';

export default function App() {
  // Navigation: 'settings' | 'feed' | 'tracker' | 'saved' | 'resume'
  const [activeView, setActiveView] = useState('settings');
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Theme State: 'light' | 'dark'
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('flexhunter_theme') || 'light';
  });

  const install = useInstallPrompt();

  // The job list, and when this browser last saw it
  const feed = useJobs();
  const [previousVisit] = useState(() => localStorage.getItem('flexhunter_last_visit'));
  useEffect(() => {
    if (feed.status === 'ready') localStorage.setItem('flexhunter_last_visit', new Date().toISOString());
  }, [feed.status]);

  // Search Query
  const [searchQuery, setSearchQuery] = useState('');

  // Constraints State (Screen 1)
  const [maxHours, setMaxHours] = useState(() => {
    return Number(localStorage.getItem('flexhunter_exact_hours')) || 15;
  });
  const [remoteOnly, setRemoteOnly] = useState(true);
  const [stipendRequired, setStipendRequired] = useState(
    () => localStorage.getItem('flexhunter_stipend_req') === 'true'
  );
  const [weekendsOnly, setWeekendsOnly] = useState(
    () => localStorage.getItem('flexhunter_weekends_only') === 'true'
  );
  const [schedule, setSchedule] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('flexhunter_schedule')) || initialScheduleSlots;
    } catch (e) {
      return initialScheduleSlots;
    }
  });
  // Bumped on reset or import so screens that keep their own copy of saved data reload it.
  const [dataVersion, setDataVersion] = useState(0);

  // Modals State
  const [draftEmailApp, setDraftEmailApp] = useState(null);

  // Toast State
  const [toastMessage, setToastMessage] = useState(null);

  // Applications CRM State (Screen 3 & Saved Jobs)
  const [applications, setApplications] = useState(() => {
    const saved = localStorage.getItem('flexhunter_exact_apps');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return initialApplications;
  });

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
    localStorage.setItem('flexhunter_weekends_only', String(weekendsOnly));
  }, [weekendsOnly]);

  useEffect(() => {
    localStorage.setItem('flexhunter_schedule', JSON.stringify(schedule));
  }, [schedule]);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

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
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      maxHours,
      remoteOnly,
      theme,
      applications,
      skills: JSON.parse(localStorage.getItem('flexhunter_skills') || '[]'),
      schedule,
      resumeInfo: JSON.parse(localStorage.getItem('flexhunter_resume_info') || '{}')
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
        if (data.skills) {
          localStorage.setItem('flexhunter_skills', JSON.stringify(data.skills));
        }
        if (data.schedule) {
          setSchedule(data.schedule);
        }
        if (data.resumeInfo) {
          localStorage.setItem('flexhunter_resume_info', JSON.stringify(data.resumeInfo));
        }
        setDataVersion((v) => v + 1);
        showToast('Backup restored successfully!');
      } catch (err) {
        showToast('Error parsing JSON backup file.');
      }
    };
    reader.readAsText(file);
  };

  // Reset to Demo Data
  const handleResetData = () => {
    if (window.confirm('Reset FlexHunter to default demo state?')) {
      // Only FlexHunter's own keys: other sites on this address share localStorage.
      Object.keys(localStorage)
        .filter((key) => key.startsWith('flexhunter_'))
        .forEach((key) => localStorage.removeItem(key));
      setApplications(initialApplications);
      setMaxHours(15);
      setRemoteOnly(true);
      setStipendRequired(false);
      setWeekendsOnly(false);
      setSchedule(initialScheduleSlots);
      setTheme('light');
      setDataVersion((v) => v + 1);
      showToast('Reset to default demo data.');
    }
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
      case 'resume':
        return 'Studio / Resume & Portfolio';
      default:
        return 'FlexHunter';
    }
  };

  const savedApplications = applications.filter((a) => a.status === 'saved');

  return (
    <div className="flex h-[100dvh] bg-[#F4F6FB] dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-['Plus_Jakarta_Sans',sans-serif] overflow-hidden antialiased transition-colors">
      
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
        <main className="flex-1 min-h-0 p-3 sm:p-4 md:p-6 overflow-y-auto max-w-7xl w-full mx-auto">
          
          {activeView === 'feed' && (
            <InstallBanner offer={install.offer} onInstall={install.install} onDismiss={install.dismiss} />
          )}

          {/* Screen 1: Availability & Preferences */}
          {activeView === 'settings' && (
            <ProfileAvailabilityView
              key={dataVersion}
              maxHours={maxHours}
              setMaxHours={setMaxHours}
              remoteOnly={remoteOnly}
              setRemoteOnly={setRemoteOnly}
              stipendRequired={stipendRequired}
              setStipendRequired={setStipendRequired}
              weekendsOnly={weekendsOnly}
              setWeekendsOnly={setWeekendsOnly}
              schedule={schedule}
              setSchedule={setSchedule}
              onSave={() => {
                showToast("Preferences saved! Showing your curated match feed.");
                setActiveView('feed');
              }}
            />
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
              savedApplications={savedApplications}
              onRemoveFromSaved={handleRemoveFromSaved}
              onGoToFeed={() => setActiveView('feed')}
            />
          )}

          {/* View: Resume Studio */}
          {activeView === 'resume' && (
            <ResumeStudioView
              key={dataVersion}
              maxHours={maxHours}
              userSchedule="afternoon"
            />
          )}

        </main>

        <BottomNav activeView={activeView} setActiveView={setActiveView} savedCount={savedApplications.length} />
      </div>


      {/* Actionable Follow-Up Email Generator Modal */}
      {draftEmailApp && (
        <EmailDraftModal
          application={draftEmailApp}
          onClose={() => setDraftEmailApp(null)}
        />
      )}

      {/* Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-24 left-4 right-4 md:bottom-5 md:left-auto md:right-5 z-50bg-black text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl flex items-center space-x-2 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

    </div>
  );
}

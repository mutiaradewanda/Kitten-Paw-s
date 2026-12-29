import { useState } from 'react';

function CatPawBackdrop({ animateKey }) {
  return (
    <span key={animateKey} className="nav-paw-wrap" aria-hidden="true">
      <span className="nav-paw-ripple" />
      <svg className="nav-paw-svg" viewBox="0 0 64 56" fill="none">
        {/* 4 cute cat toe beans */}
        <ellipse className="paw-toe paw-toe-1" cx="14" cy="20" rx="5.5" ry="7.2" transform="rotate(-22 14 20)" />
        <ellipse className="paw-toe paw-toe-2" cx="26" cy="11.5" rx="5.4" ry="7.4" transform="rotate(-7 26 11.5)" />
        <ellipse className="paw-toe paw-toe-3" cx="38" cy="11.5" rx="5.4" ry="7.4" transform="rotate(7 38 11.5)" />
        <ellipse className="paw-toe paw-toe-4" cx="50" cy="20" rx="5.5" ry="7.2" transform="rotate(22 50 20)" />
        {/* Main cat paw pad */}
        <path
          className="paw-pad"
          d="M32 22C23.5 22 16 28.5 16 36.5C16 42.5 20.5 46.5 26 45.8C28.6 45.5 30.2 44.5 32 44.5C33.8 44.5 35.4 45.5 38 45.8C43.5 46.5 48 42.5 48 36.5C48 28.5 40.5 22 32 22Z"
        />
      </svg>
    </span>
  );
}

/**
 * 5 bottom navigation tabs with animated cat paw button indicator.
 * 1: Form | 2: Calendar | 3: Home (center) | 4: Catatan | 5: Tugas
 */
export function BottomNav({ activeTab, onSelectTab }) {
  const [pulseCount, setPulseCount] = useState(0);

  const tabs = [
    {
      id: 'form',
      label: 'Form',
      icon: (
        <svg className="nav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
          <path d="M8 8.5h8" />
          <path d="M8 12.5h8" />
          <path d="M8 16.5h5" />
        </svg>
      ),
    },
    {
      id: 'calendar',
      label: 'Calendar',
      icon: (
        <svg className="nav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M3.5 9.5h17" />
          <path d="M8 3.5v3" />
          <path d="M16 3.5v3" />
          <path d="M8 13.5h2M12 13.5h2M8 16.8h2" />
        </svg>
      ),
    },
    {
      id: 'home',
      label: 'Home',
      icon: (
        <svg className="nav-icon" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
          <path d="M10 21v-5.5a2 2 0 0 1 4 0V21" />
        </svg>
      ),
    },
    {
      id: 'notes',
      label: 'Catatan',
      icon: (
        <svg className="nav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 4h9l4 4v11.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-14A1.5 1.5 0 0 1 6.5 4z" />
          <path d="M14.5 4v4.5H19" />
          <path d="M12 11.5v5" />
          <path d="M9.5 14h5" />
        </svg>
      ),
    },
    {
      id: 'tasks',
      label: 'Tugas',
      icon: (
        <svg className="nav-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 6h11" />
          <path d="M9 12h11" />
          <path d="M9 18h11" />
          <path d="M4 6l1.5 1.5L7.5 5" />
          <path d="M4 12l1.5 1.5L7.5 11" />
          <circle cx="5.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
  ];

  function handleTabClick(tabId) {
    setPulseCount((c) => c + 1);
    onSelectTab(tabId);
  }

  return (
    <nav className="bottom-nav" aria-label="Navigasi utama">
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            className={`nav-tab ${active ? 'is-active' : ''}`}
            aria-label={tab.label}
            aria-current={active ? 'page' : undefined}
            onClick={() => handleTabClick(tab.id)}
          >
            <span className="nav-icon-stage">
              {active ? (
                <CatPawBackdrop animateKey={`${tab.id}-${pulseCount}`} />
              ) : (
                <span className="nav-paw-hover" aria-hidden="true">
                  <svg className="nav-paw-svg" viewBox="0 0 64 56" fill="none">
                    <ellipse cx="14" cy="20" rx="5.5" ry="7.2" transform="rotate(-22 14 20)" />
                    <ellipse cx="26" cy="11.5" rx="5.4" ry="7.4" transform="rotate(-7 26 11.5)" />
                    <ellipse cx="38" cy="11.5" rx="5.4" ry="7.4" transform="rotate(7 38 11.5)" />
                    <ellipse cx="50" cy="20" rx="5.5" ry="7.2" transform="rotate(22 50 20)" />
                    <path d="M32 22C23.5 22 16 28.5 16 36.5C16 42.5 20.5 46.5 26 45.8C28.6 45.5 30.2 44.5 32 44.5C33.8 44.5 35.4 45.5 38 45.8C43.5 46.5 48 42.5 48 36.5C48 28.5 40.5 22 32 22Z" />
                  </svg>
                </span>
              )}
              <span key={active ? `icon-${pulseCount}` : tab.id} className="nav-icon-fg">
                {tab.icon}
              </span>
            </span>
            <span className="nav-label">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

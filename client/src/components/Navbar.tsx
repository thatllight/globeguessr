import React from 'react';
import {
  Award,
  BarChart3,
  Compass,
  Globe2,
  Map as MapIcon,
  PlusSquare,
  Users,
} from 'lucide-react';
import { PlayerStats } from '../types/game';

export type NavTab = 'play' | 'maps' | 'explorer' | 'custom' | 'multiplayer';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  stats: PlayerStats;
  onChangeName: (name: string) => void;
  onOpenStats: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  stats,
  onChangeName,
  onOpenStats,
}) => {
  const tabs: Array<{ id: NavTab; label: string; shortLabel: string; icon: React.ReactNode }> = [
    { id: 'play', label: 'Spielen', shortLabel: 'Spielen', icon: <Compass size={18} /> },
    { id: 'maps', label: 'Karten & Städte', shortLabel: 'Karten', icon: <MapIcon size={18} /> },
    { id: 'explorer', label: 'Explorer', shortLabel: 'Explorer', icon: <Award size={18} /> },
    { id: 'custom', label: 'Map Creator', shortLabel: 'Creator', icon: <PlusSquare size={18} /> },
    { id: 'multiplayer', label: 'Party (P2P)', shortLabel: 'Party', icon: <Users size={18} /> },
  ];

  return (
    <>
      <header className="navbar">
        <div className="nav-brand" onClick={() => onSelectTab('play')}>
          <div className="nav-logo">
            <Globe2 size={20} strokeWidth={2.3} />
          </div>
          <div>
            <div className="nav-title">GlobeGuessr</div>
            <div className="nav-subtitle">360° Geo-Guessing</div>
          </div>
        </div>

        {/* Desktop Nav Tabs */}
        <nav className="nav-links" aria-label="Hauptnavigation">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => onSelectTab(tab.id)}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* Instant Name-and-Go Input + Stats Button (No Account System) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="name-chip" title="Einfach Namen eingeben — kein Account nötig">
            <span style={{ fontSize: '0.95rem' }}>{stats.avatar}</span>
            <input
              aria-label="Spielername"
              className="name-chip-input"
              maxLength={18}
              placeholder="Dein Name"
              value={stats.playerName}
              onChange={(e) => onChangeName(e.target.value)}
            />
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onOpenStats}
            title="Highscores & Verlauf"
            aria-label="Highscores & Verlauf"
          >
            <BarChart3 size={17} />
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`mobile-nav-item ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => onSelectTab(tab.id)}
          >
            {tab.icon}
            <span>{tab.shortLabel}</span>
          </button>
        ))}
      </nav>
    </>
  );
};

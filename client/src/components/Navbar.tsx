import React from 'react';
import {
  Award,
  Compass,
  Globe2,
  Map as MapIcon,
  PlusSquare,
  User,
  Users,
} from 'lucide-react';
import { PlayerStats } from '../types/game';

export type NavTab = 'play' | 'maps' | 'explorer' | 'custom' | 'multiplayer';

interface NavbarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  stats: PlayerStats;
  onOpenProfile: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onSelectTab,
  stats,
  onOpenProfile,
}) => {
  const tabs: Array<{ id: NavTab; label: string; icon: React.ReactNode }> = [
    { id: 'play', label: 'Spielen', icon: <Compass size={16} /> },
    { id: 'maps', label: 'Karten & Städte', icon: <MapIcon size={16} /> },
    { id: 'explorer', label: 'Explorer', icon: <Award size={16} /> },
    { id: 'custom', label: 'Map Creator', icon: <PlusSquare size={16} /> },
    { id: 'multiplayer', label: 'Multiplayer', icon: <Users size={16} /> },
  ];

  return (
    <header className="navbar">
      <div className="nav-brand" onClick={() => onSelectTab('play')}>
        <div className="nav-logo">
          <Globe2 size={21} strokeWidth={2.3} />
        </div>
        <div>
          <div className="nav-title">TerraGuess</div>
          <div className="nav-subtitle">GeoWorld · 360° Open Maps</div>
        </div>
      </div>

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

      <button
        type="button"
        className="btn btn-sm"
        onClick={onOpenProfile}
        title="Profil, Statistiken & Export/Import"
      >
        <span>{stats.avatar}</span>
        <span>{stats.playerName}</span>
        <User size={14} color="var(--text-muted)" />
      </button>
    </header>
  );
};

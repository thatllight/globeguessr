import React, { useEffect, useState } from 'react';
import { GameConfig, MapDefinition, PlayerStats } from './types/game';
import { WORLD_MAPS } from './data/maps';
import {
  deleteCustomMap,
  loadPlayerStats,
  saveCustomMap,
  savePlayerStats,
} from './services/storageService';
import { Navbar, NavTab } from './components/Navbar';
import { HomeView } from './components/HomeView';
import { MapLibrary } from './components/MapLibrary';
import { ExplorerView } from './components/ExplorerView';
import { CustomMapCreator } from './components/CustomMapCreator';
import { MultiplayerLobby } from './components/MultiplayerLobby';
import { GamePlayView } from './components/GamePlayView';
import { ProfileStatsModal } from './components/ProfileStatsModal';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('play');
  const [selectedMap, setSelectedMap] = useState<MapDefinition>(WORLD_MAPS[0]);
  const [activeGame, setActiveGame] = useState<GameConfig | null>(null);
  const [stats, setStats] = useState<PlayerStats>(() => loadPlayerStats());
  const [showStats, setShowStats] = useState(false);
  const [inviteJoinCode, setInviteJoinCode] = useState('');

  // Auto-detect ?join=XXXXXX invite links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const join = params.get('join');
    if (join) {
      setInviteJoinCode(join.toUpperCase());
      setActiveTab('multiplayer');
    }
  }, []);

  const refreshStats = () => setStats(loadPlayerStats());

  const handleChangeName = (name: string, avatar?: string) => {
    const updated: PlayerStats = {
      ...stats,
      playerName: name.slice(0, 20),
      avatar: avatar ?? stats.avatar,
    };
    savePlayerStats(updated);
    setStats(updated);
  };

  const quickPlayMap = (map: MapDefinition, mode: GameConfig['mode'] = 'classic') => {
    setSelectedMap(map);
    setActiveGame({
      mode,
      map,
      ruleset: 'move',
      rounds: 5,
      timeLimitSec: 0,
      blinkDurationSec: 0,
    });
  };

  if (activeGame) {
    return (
      <GamePlayView
        config={activeGame}
        onExit={() => setActiveGame(null)}
        onStatsUpdated={refreshStats}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        stats={stats}
        onChangeName={(name) => handleChangeName(name)}
        onOpenStats={() => setShowStats(true)}
      />

      <main className="main-content">
        {activeTab === 'play' && (
          <HomeView
            selectedMap={selectedMap}
            stats={stats}
            onSelectMap={setSelectedMap}
            onStartGame={(cfg) => setActiveGame(cfg)}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'maps' && (
          <MapLibrary
            selectedMap={selectedMap}
            customMaps={stats.customMaps}
            onSelectAndPlay={(map) => quickPlayMap(map, 'classic')}
            onSelectOnly={(map) => {
              setSelectedMap(map);
              setActiveTab('play');
            }}
            onDeleteCustomMap={(id) => setStats(deleteCustomMap(id))}
          />
        )}

        {activeTab === 'explorer' && (
          <ExplorerView
            explorer={stats.explorer}
            onPlayCountry={(map) => quickPlayMap(map, 'explorer')}
          />
        )}

        {activeTab === 'custom' && (
          <CustomMapCreator
            onSaveMap={(map) => setStats(saveCustomMap(map))}
            onPlayMap={(map) => quickPlayMap(map, 'classic')}
          />
        )}

        {activeTab === 'multiplayer' && (
          <MultiplayerLobby
            stats={stats}
            selectedMap={selectedMap}
            initialJoinCode={inviteJoinCode}
            onChangeName={handleChangeName}
          />
        )}
      </main>

      {showStats && (
        <ProfileStatsModal
          stats={stats}
          onClose={() => setShowStats(false)}
          onUpdated={(updated) => setStats(updated)}
        />
      )}
    </div>
  );
}

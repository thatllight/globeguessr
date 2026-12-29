import React, { useState } from 'react';
import { Award, Download, Flame, Trophy, Upload, X } from 'lucide-react';
import { PlayerStats } from '../types/game';
import { exportStatsJSON, importStatsJSON, savePlayerStats } from '../services/storageService';

interface ProfileStatsModalProps {
  stats: PlayerStats;
  onClose: () => void;
  onUpdated: (stats: PlayerStats) => void;
}

const AVATARS = ['🧭', '🌍', '🗺️', '🛰️', '🏔️', '🚀', '🦊', '🦉'];

export const ProfileStatsModal: React.FC<ProfileStatsModalProps> = ({
  stats,
  onClose,
  onUpdated,
}) => {
  const [name, setName] = useState(stats.playerName);
  const [avatar, setAvatar] = useState(stats.avatar);
  const [importText, setImportText] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleSaveProfile = () => {
    const updated: PlayerStats = {
      ...stats,
      playerName: name.trim().slice(0, 20) || 'Explorer',
      avatar,
    };
    savePlayerStats(updated);
    onUpdated(updated);
    setFeedback('Profil gespeichert.');
  };

  const handleDownloadJSON = () => {
    const json = exportStatsJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `globeguessr-profil-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = () => {
    const res = importStatsJSON(importText);
    if (!res.ok || !res.stats) {
      setFeedback(res.error || 'Import fehlgeschlagen.');
      return;
    }
    onUpdated(res.stats);
    setName(res.stats.playerName);
    setAvatar(res.stats.avatar);
    setImportText('');
    setFeedback('Statistiken & Medaillen erfolgreich importiert!');
  };

  const medalsCount = Object.values(stats.explorer).filter((e) => e.medal !== 'none').length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card glass-strong" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ margin: 0 }}>Profil &amp; Statistiken</h2>
          <button type="button" className="btn btn-icon" onClick={onClose}>
            <X size={17} />
          </button>
        </div>

        {/* Name & Avatar */}
        <div style={{ display: 'grid', gap: 12, marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              className="input"
              style={{ maxWidth: 260 }}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Spielername"
            />
            <div style={{ display: 'flex', gap: 6 }}>
              {AVATARS.map((av) => (
                <button
                  key={av}
                  type="button"
                  className={`btn btn-icon ${avatar === av ? 'btn-primary' : ''}`}
                  onClick={() => setAvatar(av)}
                >
                  {av}
                </button>
              ))}
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveProfile}>
              Speichern
            </button>
          </div>
        </div>

        {/* KPI Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 12,
            marginBottom: 22,
          }}
        >
          <div className="card" style={{ padding: 14 }}>
            <div className="hud-stat-label">Best Classic</div>
            <div className="hud-stat-val" style={{ color: '#10b981', fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Trophy size={16} /> {stats.bestClassicScore.toLocaleString('de-DE')}
            </div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div className="hud-stat-label">Country Streak</div>
            <div className="hud-stat-val" style={{ color: '#f59e0b', fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Flame size={16} /> {stats.bestCountryStreak}
            </div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div className="hud-stat-label">City/State Streak</div>
            <div className="hud-stat-val" style={{ color: '#0ea5e9', fontSize: '1.3rem' }}>
              {stats.bestCityStreak}
            </div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div className="hud-stat-label">Explorer Medaillen</div>
            <div className="hud-stat-val" style={{ fontSize: '1.3rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Award size={16} color="#facc15" /> {medalsCount}
            </div>
          </div>
        </div>

        {/* Recent History */}
        <div style={{ marginBottom: 22 }}>
          <h3 style={{ margin: '0 0 10px', fontSize: '0.96rem' }}>Letzte Spiele ({stats.history.length})</h3>
          <div style={{ maxHeight: 180, overflowY: 'auto', display: 'grid', gap: 6 }}>
            {stats.history.slice(0, 15).map((h) => (
              <div
                key={h.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.84rem',
                }}
              >
                <div>
                  <span style={{ fontWeight: 600 }}>{h.mapName}</span>{' '}
                  <span className="badge" style={{ marginLeft: 6 }}>{h.mode}</span>
                </div>
                <div className="mono" style={{ color: '#10b981', fontWeight: 700 }}>
                  {h.streakCount != null
                    ? `Streak ${h.streakCount}`
                    : `${h.totalScore.toLocaleString('de-DE')} Pkt`}
                </div>
              </div>
            ))}
            {stats.history.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Noch keine Spiele gespielt.
              </div>
            )}
          </div>
        </div>

        {/* JSON Export / Import */}
        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 16, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Backup (JSON Export / Import)</span>
            <button type="button" className="btn btn-sm" onClick={handleDownloadJSON}>
              <Download size={14} /> JSON exportieren
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              className="input mono"
              placeholder="Exportiertes JSON hier einfügen…"
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
            />
            <button type="button" className="btn btn-sm btn-primary" onClick={handleImport}>
              <Upload size={14} /> Import
            </button>
          </div>
          {feedback && <div style={{ fontSize: '0.82rem', color: '#34d399' }}>{feedback}</div>}
        </div>
      </div>
    </div>
  );
};

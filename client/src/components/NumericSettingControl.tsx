import React, { useEffect, useState } from 'react';

export interface NumericPreset {
  value: number;
  label: string;
}

interface NumericSettingControlProps {
  label: React.ReactNode;
  value: number;
  onChange: (next: number) => void;
  presets: NumericPreset[];
  min: number;
  max: number;
  step?: number;
  unit?: string;
  allowFloat?: boolean;
  disabled?: boolean;
  placeholder?: string;
  formatHint?: (value: number) => string | null;
  ariaLabel: string;
}

/**
 * Format seconds into a readable duration hint (e.g., 90 -> "1:30 min", 0 -> "Unbegrenzt").
 */
export function formatDurationHint(seconds: number, zeroLabel = 'Unbegrenzt'): string {
  if (seconds <= 0) return zeroLabel;
  if (seconds < 60) return `${seconds} Sek.`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  if (rem === 0) return `${mins} Min.`;
  return `${mins}:${String(rem).padStart(2, '0')} Min.`;
}

export const NumericSettingControl: React.FC<NumericSettingControlProps> = ({
  label,
  value,
  onChange,
  presets,
  min,
  max,
  step = 1,
  unit,
  allowFloat = false,
  disabled = false,
  placeholder,
  formatHint,
  ariaLabel,
}) => {
  const [draft, setDraft] = useState<string>(String(value));
  const [isFocused, setIsFocused] = useState<boolean>(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const isCustomValue = !presets.some((p) => p.value === value);
  const hint = formatHint ? formatHint(value) : null;

  const clampValue = (raw: number): number => {
    const clamped = Math.min(max, Math.max(min, raw));
    return allowFloat ? Math.round(clamped * 10) / 10 : Math.round(clamped);
  };

  const commitDraft = (text: string) => {
    const normalized = text.replace(',', '.').trim();
    if (normalized === '') {
      setDraft(String(value));
      return;
    }
    const parsed = allowFloat ? Number.parseFloat(normalized) : Number.parseInt(normalized, 10);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const next = clampValue(parsed);
    onChange(next);
    setDraft(String(next));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawText = e.target.value;
    setDraft(rawText);
    const normalized = rawText.replace(',', '.').trim();
    if (normalized === '') return;
    const parsed = allowFloat ? Number.parseFloat(normalized) : Number.parseInt(normalized, 10);
    if (!Number.isNaN(parsed) && parsed >= min && parsed <= max) {
      const next = allowFloat ? Math.round(parsed * 10) / 10 : Math.round(parsed);
      onChange(next);
    }
  };

  const handleStep = (delta: number) => {
    if (disabled) return;
    const next = clampValue(value + delta);
    onChange(next);
    setDraft(String(next));
  };

  return (
    <div className="numeric-setting">
      <div className="numeric-setting-header">
        <span className="numeric-setting-label">{label}</span>
        {hint && <span className="numeric-setting-hint">{hint}</span>}
      </div>

      <div className="segmented numeric-setting-bar">
        {presets.map((preset) => (
          <button
            key={preset.value}
            type="button"
            disabled={disabled}
            className={`segmented-btn ${value === preset.value ? 'active' : ''}`}
            onClick={() => {
              onChange(preset.value);
              setDraft(String(preset.value));
            }}
          >
            {preset.label}
          </button>
        ))}

        <div className="segmented-divider" aria-hidden="true" />

        <div
          className={`segmented-custom ${isCustomValue ? 'active' : ''} ${disabled ? 'disabled' : ''}`}
          title={`Eigenen Wert eingeben (${min}–${max}${unit ? ` ${unit}` : ''})`}
        >
          <button
            type="button"
            className="segmented-step-btn"
            disabled={disabled || value <= min}
            onClick={() => handleStep(-step)}
            aria-label={`${ariaLabel} verringern`}
          >
            −
          </button>
          <input
            type="number"
            inputMode={allowFloat ? 'decimal' : 'numeric'}
            min={min}
            max={max}
            step={step}
            disabled={disabled}
            aria-label={ariaLabel}
            placeholder={placeholder ?? String(value)}
            className="segmented-number-input mono"
            value={draft}
            onFocus={(e) => {
              setIsFocused(true);
              e.currentTarget.select();
            }}
            onChange={handleInputChange}
            onBlur={() => {
              setIsFocused(false);
              commitDraft(draft);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.currentTarget.blur();
              }
            }}
          />
          {unit && <span className="segmented-unit">{unit}</span>}
          <button
            type="button"
            className="segmented-step-btn"
            disabled={disabled || value >= max}
            onClick={() => handleStep(step)}
            aria-label={`${ariaLabel} erhöhen`}
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
};

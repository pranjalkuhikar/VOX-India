import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

export type DatePreset = {
  label: string;
  daysOffset: number;
};

type Props = {
  value: string;
  onChange: (nextYmd: string) => void;
  eyebrow?: string;
  title?: string;
  emptyLabel?: string;
  min?: string;
  max?: string;
  allowClear?: boolean;
  disabled?: boolean;
  presets?: DatePreset[];
  ariaLabel?: string;
};

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const dayHeaders = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function toYmd(date: Date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseYmd(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const test = new Date(year, month, day);
  if (test.getFullYear() !== year || test.getMonth() !== month || test.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

function formatYmdLabel(value: string) {
  const parsed = parseYmd(value);
  if (!parsed) return "";
  return new Date(parsed.year, parsed.month, parsed.day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function DatePicker({
  value,
  onChange,
  eyebrow = "Select date",
  title = "Choose a date",
  emptyLabel = "Select date",
  min,
  max,
  allowClear = false,
  disabled = false,
  presets = [],
  ariaLabel,
}: Props) {
  const [open, setOpen] = useState(false);

  const initialParts = useMemo(() => {
    const parsed = parseYmd(value);
    if (parsed) return parsed;
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
  }, [value]);

  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);
  const [selected, setSelected] = useState(initialParts);

  function openPicker() {
    if (disabled) return;
    const parts = parseYmd(value) ?? (() => {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
    })();
    setViewYear(parts.year);
    setViewMonth(parts.month);
    setSelected(parts);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null });
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d });
    return cells;
  }, [viewYear, viewMonth]);

  function stepMonth(delta: number) {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }

  function applyPreset(daysOffset: number) {
    const target = new Date();
    target.setDate(target.getDate() + daysOffset);
    const ymd = toYmd(target);
    if ((min && ymd < min) || (max && ymd > max)) return;
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    setSelected({ year: target.getFullYear(), month: target.getMonth(), day: target.getDate() });
  }

  const selectedYmd = `${selected.year}-${pad2(selected.month + 1)}-${pad2(selected.day)}`;
  const isSelectedOutOfRange = Boolean((min && selectedYmd < min) || (max && selectedYmd > max));
  const today = new Date();
  const displayText = value ? formatYmdLabel(value) || value : emptyLabel;

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        className={`followup-trigger date-picker-field-trigger ${value ? "has-value" : ""}`}
        onClick={openPicker}
        title={disabled ? undefined : title}
      >
        <svg className="followup-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <span className="followup-trigger-text">{displayText}</span>
        {!disabled && <span className="followup-edit-hint">{value ? "Edit" : "Set"}</span>}
      </button>

      {open && createPortal(
        <div
          className="followup-modal-overlay"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section className="followup-picker-dialog" role="dialog" aria-modal="true" aria-label={title}>
            <div className="followup-picker-head">
              <div>
                <p className="eyebrow">{eyebrow}</p>
                <h3>{title}</h3>
              </div>
              <button type="button" className="auth-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>

            {presets.length > 0 && (
              <div className="followup-presets" role="group" aria-label="Quick date presets">
                {presets.map(preset => {
                  const target = new Date();
                  target.setDate(target.getDate() + preset.daysOffset);
                  const presetYmd = toYmd(target);
                  const outOfRange = Boolean((min && presetYmd < min) || (max && presetYmd > max));
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={outOfRange}
                      onClick={() => applyPreset(preset.daysOffset)}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="calendar-box">
              <div className="calendar-nav">
                <button type="button" onClick={() => stepMonth(-1)} aria-label="Previous month">‹</button>
                <strong>{monthNames[viewMonth]} {viewYear}</strong>
                <button type="button" onClick={() => stepMonth(1)} aria-label="Next month">›</button>
              </div>
              <div className="calendar-weekdays">
                {dayHeaders.map(d => <span key={d}>{d}</span>)}
              </div>
              <div className="calendar-days">
                {calendarCells.map((cell, index) => {
                  if (!cell.day) return <span key={`empty-${index}`} className="calendar-empty" />;
                  const cellYmd = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(cell.day)}`;
                  const isDisabled = Boolean((min && cellYmd < min) || (max && cellYmd > max));
                  const isSelected =
                    selected.year === viewYear &&
                    selected.month === viewMonth &&
                    selected.day === cell.day;
                  const isToday =
                    today.getFullYear() === viewYear &&
                    today.getMonth() === viewMonth &&
                    today.getDate() === cell.day;
                  return (
                    <button
                      key={cell.day}
                      type="button"
                      disabled={isDisabled}
                      className={`calendar-day ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`}
                      onClick={() => setSelected({ year: viewYear, month: viewMonth, day: cell.day! })}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="followup-preview">
              <small>Selected</small>
              <strong>{formatYmdLabel(selectedYmd)}</strong>
            </div>

            <div className="followup-actions">
              {allowClear && value && (
                <button
                  type="button"
                  className="followup-clear-btn"
                  onClick={() => {
                    onChange("");
                    setOpen(false);
                  }}
                >
                  Clear
                </button>
              )}
              <button type="button" className="text-button" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={isSelectedOutOfRange}
                onClick={() => {
                  onChange(selectedYmd);
                  setOpen(false);
                }}
              >
                Apply date
              </button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}

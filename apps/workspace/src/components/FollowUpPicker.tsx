import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  value?: string | null;
  disabled?: boolean;
  isDue?: boolean;
  emptyLabel?: string;
  onSave: (isoOrNull: string | null) => void | Promise<void>;
};

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const dayHeaders = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const minuteChoices = ["00", "15", "30", "45"];

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

function defaultDateParts(value?: string | null) {
  const base = value ? new Date(value) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const valid = Number.isNaN(base.getTime()) ? new Date() : base;
  const h24 = value ? valid.getHours() : 11;
  const meridiem: "AM" | "PM" = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const min = value ? valid.getMinutes() : 0;
  return {
    year: valid.getFullYear(),
    month: valid.getMonth(),
    day: valid.getDate(),
    hour12: pad2(h12),
    minute: pad2(min),
    meridiem,
  };
}

export default function FollowUpPicker({ value, disabled = false, isDue = false, emptyLabel = "No follow-up set", onSave }: Props) {
  const [open, setOpen] = useState(false);
  const initial = useMemo(() => defaultDateParts(value), [value]);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [selectedDate, setSelectedDate] = useState({ year: initial.year, month: initial.month, day: initial.day });
  const [hour12, setHour12] = useState(initial.hour12);
  const [minute, setMinute] = useState(initial.minute);
  const [meridiem, setMeridiem] = useState<"AM" | "PM">(initial.meridiem);
  const [saving, setSaving] = useState(false);

  function openPicker() {
    if (disabled) return;
    const parts = defaultDateParts(value);
    setViewYear(parts.year);
    setViewMonth(parts.month);
    setSelectedDate({ year: parts.year, month: parts.month, day: parts.day });
    setHour12(parts.hour12);
    setMinute(parts.minute);
    setMeridiem(parts.meridiem);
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

  function applyQuickPreset(daysAhead: number, presetHour24: number, presetMinute = 0) {
    const target = new Date();
    target.setDate(target.getDate() + daysAhead);
    setViewYear(target.getFullYear());
    setViewMonth(target.getMonth());
    setSelectedDate({ year: target.getFullYear(), month: target.getMonth(), day: target.getDate() });
    const nextMeridiem: "AM" | "PM" = presetHour24 >= 12 ? "PM" : "AM";
    const h12 = presetHour24 % 12 === 0 ? 12 : presetHour24 % 12;
    setHour12(pad2(h12));
    setMinute(pad2(presetMinute));
    setMeridiem(nextMeridiem);
  }

  function buildSelectedDate() {
    let h24 = Number(hour12) % 12;
    if (meridiem === "PM") h24 += 12;
    return new Date(selectedDate.year, selectedDate.month, selectedDate.day, h24, Number(minute), 0, 0);
  }

  async function commit(nextValue: string | null) {
    setSaving(true);
    try {
      await onSave(nextValue);
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  const today = new Date();
  const formattedTrigger = value
    ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
    : emptyLabel;

  const previewDate = buildSelectedDate();

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        className={`followup-trigger ${value ? "has-value" : ""} ${isDue ? "is-due" : ""}`}
        onClick={openPicker}
        title={disabled ? undefined : "Set or edit follow-up date and time"}
      >
        <svg className="followup-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <span className="followup-trigger-text">
          {value ? `Follow-up: ${formattedTrigger}` : emptyLabel}
        </span>
        {isDue && <span className="followup-due-badge">Due</span>}
        {!disabled && <span className="followup-edit-hint">{value ? "Edit" : "Set"}</span>}
      </button>

      {open && createPortal(
        <div
          className="followup-modal-overlay"
          role="presentation"
          onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}
        >
          <section className="followup-picker-dialog" role="dialog" aria-modal="true" aria-label="Schedule follow-up date and time">
            <div className="followup-picker-head">
              <div>
                <p className="eyebrow">Schedule reminder</p>
                <h3>Follow-up date &amp; time</h3>
              </div>
              <button type="button" className="auth-close" onClick={() => setOpen(false)} aria-label="Close">×</button>
            </div>

            <div className="followup-presets" role="group" aria-label="Quick follow-up presets">
              <button type="button" onClick={() => applyQuickPreset(0, 17, 0)}>Today 5:00 PM</button>
              <button type="button" onClick={() => applyQuickPreset(1, 11, 0)}>Tomorrow 11:00 AM</button>
              <button type="button" onClick={() => applyQuickPreset(3, 10, 0)}>+3 Days 10:00 AM</button>
            </div>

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
                  const isSelected =
                    selectedDate.year === viewYear &&
                    selectedDate.month === viewMonth &&
                    selectedDate.day === cell.day;
                  const isToday =
                    today.getFullYear() === viewYear &&
                    today.getMonth() === viewMonth &&
                    today.getDate() === cell.day;
                  return (
                    <button
                      key={cell.day}
                      type="button"
                      className={`calendar-day ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}`}
                      onClick={() => setSelectedDate({ year: viewYear, month: viewMonth, day: cell.day! })}
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="clock-box">
              <div className="clock-box-label">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
                <span>Time</span>
              </div>

              <div className="clock-controls">
                <select aria-label="Hour" value={hour12} onChange={e => setHour12(e.target.value)}>
                  {Array.from({ length: 12 }, (_, i) => pad2(i + 1)).map(h => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <span className="clock-colon">:</span>
                <select aria-label="Minute" value={minute} onChange={e => setMinute(e.target.value)}>
                  {Array.from(new Set([...minuteChoices, minute])).sort().map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                  {Array.from({ length: 12 }, (_, i) => pad2(i * 5))
                    .filter(m => !minuteChoices.includes(m) && m !== minute)
                    .map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                </select>
                <div className="clock-meridiem" role="group" aria-label="AM or PM">
                  <button type="button" className={meridiem === "AM" ? "active" : ""} onClick={() => setMeridiem("AM")}>AM</button>
                  <button type="button" className={meridiem === "PM" ? "active" : ""} onClick={() => setMeridiem("PM")}>PM</button>
                </div>
              </div>
            </div>

            <div className="followup-preview">
              <small>Selected</small>
              <strong>{previewDate.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</strong>
            </div>

            <div className="followup-actions">
              {value && (
                <button type="button" className="followup-clear-btn" disabled={saving} onClick={() => void commit(null)}>
                  Clear
                </button>
              )}
              <button type="button" className="text-button" disabled={saving} onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button type="button" disabled={saving} onClick={() => void commit(previewDate.toISOString())}>
                {saving ? "Saving…" : "Apply follow-up"}
              </button>
            </div>
          </section>
        </div>,
        document.body,
      )}
    </>
  );
}

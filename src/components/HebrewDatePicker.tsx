import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatDisplayDate,
  formatHebrewDate,
  formatHebrewDay,
  formatHebrewYear,
  getDaysInHebrewMonth,
  getHebrewMonthsForYear,
  hebrewPartsToIso,
  isHebrewLeapYear,
  isoToHebrewParts,
  todayIsoDate,
} from '../lib/dateUtils';

interface WheelColumnProps<T extends string | number> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (val: T) => void;
}

const ITEM_HEIGHT = 36;

function WheelColumn<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: WheelColumnProps<T>) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const isProgrammaticRef = useRef(false);

  const selectedIndex = Math.max(
    0,
    options.findIndex((opt) => opt.value === value)
  );

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const targetTop = selectedIndex * ITEM_HEIGHT;
    if (Math.abs(el.scrollTop - targetTop) > 2) {
      isProgrammaticRef.current = true;
      el.scrollTo({ top: targetTop, behavior: 'auto' });
      window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 60);
    }
  }, [selectedIndex, options.length]);

  function handleScroll() {
    if (isProgrammaticRef.current) return;
    const el = listRef.current;
    if (!el) return;
    if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = window.setTimeout(() => {
      const idx = Math.max(
        0,
        Math.min(options.length - 1, Math.round(el.scrollTop / ITEM_HEIGHT))
      );
      const next = options[idx];
      if (next && next.value !== value) {
        onChange(next.value);
      }
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'smooth' });
    }, 90);
  }

  function step(delta: number) {
    const nextIdx = Math.max(0, Math.min(options.length - 1, selectedIndex + delta));
    const next = options[nextIdx];
    if (next) {
      onChange(next.value);
      listRef.current?.scrollTo({ top: nextIdx * ITEM_HEIGHT, behavior: 'smooth' });
    }
  }

  return (
    <div className="flex flex-col items-center">
      <span className="text-[11px] font-medium text-[#5f6368] mb-1">{label}</span>
      <button
        type="button"
        onClick={() => step(-1)}
        disabled={selectedIndex <= 0}
        aria-label={`${label} קודם`}
        className="p-1 text-[#5f6368] hover:text-[#1f1f1f] disabled:opacity-25"
      >
        <ChevronUp className="w-4 h-4" />
      </button>
      <div className="relative w-full h-[144px] overflow-hidden select-none">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 h-9 rounded-lg bg-[#d3e3fd]/60 border border-[#d3e3fd]"
        />
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="relative z-10 h-full overflow-y-auto snap-y snap-mandatory py-[54px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {options.map((opt, idx) => {
            const active = opt.value === value;
            return (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  listRef.current?.scrollTo({
                    top: idx * ITEM_HEIGHT,
                    behavior: 'smooth',
                  });
                }}
                className={`w-full h-9 snap-center flex items-center justify-center text-sm transition-colors px-1 whitespace-nowrap ${
                  active
                    ? 'font-semibold text-[#041e49]'
                    : 'text-[#5f6368] hover:text-[#1f1f1f]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        onClick={() => step(1)}
        disabled={selectedIndex >= options.length - 1}
        aria-label={`${label} הבא`}
        className="p-1 text-[#5f6368] hover:text-[#1f1f1f] disabled:opacity-25"
      >
        <ChevronDown className="w-4 h-4" />
      </button>
    </div>
  );
}

interface HebrewDatePickerProps {
  id?: string;
  value: string;
  onChange: (isoDate: string) => void;
}

export function HebrewDatePicker({ id, value, onChange }: HebrewDatePickerProps) {
  const [open, setOpen] = useState(false);

  const currentParts = useMemo(() => isoToHebrewParts(value), [value]);
  const todayParts = useMemo(() => isoToHebrewParts(todayIsoDate()), []);

  const [draftDay, setDraftDay] = useState(currentParts.day);
  const [draftMonth, setDraftMonth] = useState(currentParts.month);
  const [draftYear, setDraftYear] = useState(currentParts.year);

  useEffect(() => {
    if (open) {
      const p = isoToHebrewParts(value);
      setDraftDay(p.day);
      setDraftMonth(p.month);
      setDraftYear(p.year);
    }
  }, [open, value]);

  const yearOptions = useMemo(() => {
    const start = todayParts.year - 4;
    const end = todayParts.year + 4;
    const list: { value: number; label: string }[] = [];
    for (let y = start; y <= end; y++) {
      list.push({ value: y, label: formatHebrewYear(y) });
    }
    return list;
  }, [todayParts.year]);

  const monthOptions = useMemo(() => {
    return getHebrewMonthsForYear(draftYear).map((m) => ({
      value: m.month,
      label: m.label,
    }));
  }, [draftYear]);

  const maxDays = useMemo(
    () => getDaysInHebrewMonth(draftMonth, draftYear),
    [draftMonth, draftYear]
  );

  const dayOptions = useMemo(() => {
    const list: { value: number; label: string }[] = [];
    for (let d = 1; d <= maxDays; d++) {
      list.push({ value: d, label: formatHebrewDay(d) });
    }
    return list;
  }, [maxDays]);

  function handleYearChange(nextYear: number) {
    let nextMonth = draftMonth;
    if (!isHebrewLeapYear(nextYear) && nextMonth === 13) {
      nextMonth = 12;
    }
    const nextMax = getDaysInHebrewMonth(nextMonth, nextYear);
    const nextDay = Math.min(draftDay, nextMax);
    setDraftYear(nextYear);
    setDraftMonth(nextMonth);
    setDraftDay(nextDay);
  }

  function handleMonthChange(nextMonth: number) {
    const nextMax = getDaysInHebrewMonth(nextMonth, draftYear);
    const nextDay = Math.min(draftDay, nextMax);
    setDraftMonth(nextMonth);
    setDraftDay(nextDay);
  }

  function handleToday() {
    const today = todayIsoDate();
    const p = isoToHebrewParts(today);
    setDraftDay(p.day);
    setDraftMonth(p.month);
    setDraftYear(p.year);
    onChange(today);
    setOpen(false);
  }

  function handleConfirm() {
    const iso = hebrewPartsToIso(draftDay, draftMonth, draftYear);
    onChange(iso);
    setOpen(false);
  }

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={() => setOpen(true)}
        className="px-3 py-1.5 text-sm bg-white border border-[#dadce0] hover:border-[#1a73e8] rounded-lg text-[#1f1f1f] flex items-center justify-between gap-2 transition-colors whitespace-nowrap"
      >
        <span>{formatDisplayDate(value)}</span>
        <Calendar className="w-4 h-4 text-[#5f6368] shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="bg-white border border-[#dadce0] rounded-2xl w-full max-w-xs shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="בחירת תאריך עברי"
          >
            <div className="px-5 py-4 border-b border-[#e8eaed] flex items-center justify-between">
              <div className="text-sm font-semibold text-[#1f1f1f]">
                {formatHebrewDate(draftDay, draftMonth, draftYear)}
              </div>
              <button
                type="button"
                onClick={handleToday}
                className="text-xs font-medium text-[#1a73e8] hover:underline"
              >
                היום
              </button>
            </div>

            <div className="p-4 grid grid-cols-3 gap-2">
              <WheelColumn
                label="יום"
                options={dayOptions}
                value={Math.min(draftDay, maxDays)}
                onChange={setDraftDay}
              />
              <WheelColumn
                label="חודש"
                options={monthOptions}
                value={draftMonth}
                onChange={handleMonthChange}
              />
              <WheelColumn
                label="שנה"
                options={yearOptions}
                value={draftYear}
                onChange={handleYearChange}
              />
            </div>

            <div className="px-5 py-3 border-t border-[#e8eaed] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4] rounded-lg"
              >
                ביטול
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#1a73e8] hover:bg-[#1557b0] rounded-lg"
              >
                אישור
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

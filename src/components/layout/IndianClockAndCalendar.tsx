'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Clock, Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from 'lucide-react';

/**
 * Extracts year, month (0-indexed), and day in Asia/Kolkata timezone.
 */
function getIstDateParts(date: Date = new Date()): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);

  let year = date.getUTCFullYear();
  let month = date.getUTCMonth();
  let day = date.getUTCDate();

  for (const part of parts) {
    if (part.type === 'year') year = parseInt(part.value, 10);
    if (part.type === 'month') month = parseInt(part.value, 10) - 1; // 0-based
    if (part.type === 'day') day = parseInt(part.value, 10);
  }

  return { year, month, day };
}

/**
 * Formats time in IST (12-hour format with AM/PM).
 */
function formatIstTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Formats date in IST (DD MMM YYYY, e.g. "19 Nov 2026").
 */
function formatIstDate(date: Date = new Date()): string {
  const day = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
  }).format(date);

  const month = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
  }).format(date);

  const year = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
  }).format(date);

  return `${day} ${month} ${year}`;
}

export function IndianClockAndCalendar() {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date>(new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Month currently viewed in the popover (initialized to IST current month/year)
  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(10); // 0-based: 10 = Nov

  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Mount effect to prevent Next.js SSR hydration mismatch & start 1-second interval
  useEffect(() => {
    const initialDate = new Date();
    setNow(initialDate);
    const istParts = getIstDateParts(initialDate);
    setViewYear(istParts.year);
    setViewMonth(istParts.month);
    setMounted(true);

    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Handle outside click & escape to close calendar popover
  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setCalendarOpen(false);
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setCalendarOpen(false);
      }
    }

    if (calendarOpen) {
      document.addEventListener('mousedown', handlePointerDown);
      document.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [calendarOpen]);

  // Today in IST
  const todayIst = getIstDateParts(now);

  // Calendar calculations for viewYear & viewMonth
  const monthName = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
  }).format(new Date(Date.UTC(viewYear, viewMonth, 1)));

  // Monday-first week calculations:
  // In UTC, get day of week (0 = Sun, 1 = Mon, ..., 6 = Sat)
  const firstDayUtc = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  // Monday is 0 offset: Sunday (0) becomes 6, Monday (1) becomes 0
  const startOffset = (firstDayUtc + 6) % 7;
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((prev) => prev - 1);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((prev) => prev + 1);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  const handleJumpToToday = () => {
    setViewYear(todayIst.year);
    setViewMonth(todayIst.month);
  };

  const isToday = (day: number) => {
    return (
      viewYear === todayIst.year &&
      viewMonth === todayIst.month &&
      day === todayIst.day
    );
  };

  const isCurrentMonth =
    viewYear === todayIst.year && viewMonth === todayIst.month;

  // Weekday headers with Monday first
  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const timeDisplay = mounted ? formatIstTime(now) : '10:00:00 AM';
  const dateDisplay = mounted ? formatIstDate(now) : '19 Nov 2026';

  return (
    <div className="flex items-center gap-2 sm:gap-2.5 select-none relative">
      {/* Widget 1: Indian Live Clock */}
      <div
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F5F0] border border-[#E7E0D5] text-xs text-[#292524] shadow-2xs"
        title="Indian Standard Time (IST, UTC+05:30)"
      >
        <Clock className="w-3.5 h-3.5 text-[#FF6A00] shrink-0 animate-pulse" />
        <span className="font-mono font-bold text-[#292524] tracking-tight whitespace-nowrap">
          {timeDisplay}
        </span>
        <span className="text-[10px] font-bold text-[#FF6A00] bg-[#FFF1E6] px-1.5 py-0.5 rounded-md border border-[#FFD8BF] uppercase tracking-wider shrink-0">
          IST
        </span>
      </div>

      {/* Widget 2: Indian Date & Calendar Trigger */}
      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          onClick={() => {
            if (!calendarOpen) {
              setViewYear(todayIst.year);
              setViewMonth(todayIst.month);
            }
            setCalendarOpen((prev) => !prev);
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shadow-2xs ${
            calendarOpen
              ? 'bg-white border-[#FF6A00] text-[#FF6A00] ring-1 ring-[#FF6A00]/20'
              : 'bg-[#F7F5F0] border-[#E7E0D5] text-[#292524] hover:bg-[#F0ECE1]'
          }`}
          title="Click to view Indian Calendar (Asia/Kolkata)"
          aria-expanded={calendarOpen}
          aria-haspopup="dialog"
        >
          <CalendarIcon className="w-3.5 h-3.5 text-[#16A34A] shrink-0" />
          <span className="font-medium text-[#292524] whitespace-nowrap">{dateDisplay}</span>
        </button>

        {/* Small Interactive Calendar Popover */}
        {calendarOpen && (
          <div
            ref={popoverRef}
            className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl bg-white border border-[#E7E0D5] shadow-xl p-3.5 animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-label="Indian Standard Calendar"
          >
            {/* Popover Header: Month & Navigation */}
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E7E0D5]">
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-[#292524]">
                  {monthName} {viewYear}
                </span>
                <span className="text-[9px] font-bold text-[#16A34A] bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200">
                  IST
                </span>
              </div>
              <div className="flex items-center gap-1">
                {!isCurrentMonth && (
                  <button
                    type="button"
                    onClick={handleJumpToToday}
                    className="text-[10px] font-bold text-[#FF6A00] hover:underline px-1.5 py-0.5 rounded"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-[#F7F5F0] transition-colors"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-[#F7F5F0] transition-colors"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekdays Row: Monday First */}
            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {weekDays.map((wd) => (
                <div
                  key={wd}
                  className={`text-[10px] font-bold ${
                    wd === 'Sun' ? 'text-rose-500' : 'text-[#78716C]'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {/* Empty leading cells */}
              {Array.from({ length: startOffset }).map((_, i) => (
                <div key={`empty-${i}`} className="h-7 w-7" />
              ))}

              {/* Month days */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const today = isToday(dayNum);
                const colIndex = (startOffset + i) % 7;
                const isSunday = colIndex === 6;

                return (
                  <div
                    key={`day-${dayNum}`}
                    className={`h-7 w-7 mx-auto flex items-center justify-center rounded-lg text-xs font-semibold transition-all ${
                      today
                        ? 'bg-[#FF6A00] text-white shadow-xs font-bold'
                        : isSunday
                        ? 'text-rose-600 hover:bg-[#F7F5F0]'
                        : 'text-[#292524] hover:bg-[#F7F5F0]'
                    }`}
                  >
                    {dayNum}
                  </div>
                );
              })}
            </div>

            {/* Popover Footer info */}
            <div className="mt-3 pt-2 border-t border-[#E7E0D5] flex items-center justify-between text-[10px] text-[#78716C]">
              <span>Timezone: Asia/Kolkata (UTC+05:30)</span>
              <button
                type="button"
                onClick={() => setCalendarOpen(false)}
                className="text-stone-500 hover:text-stone-900 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default IndianClockAndCalendar;

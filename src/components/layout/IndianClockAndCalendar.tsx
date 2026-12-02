'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Clock, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

// Pre-instantiated formatters to avoid expensive Intl object allocations on every tick
const IST_PARTS_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Kolkata',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
});

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

function getIstDateParts(date: Date = new Date()): { year: number; month: number; day: number } {
  const parts = IST_PARTS_FORMATTER.formatToParts(date);

  let year = date.getUTCFullYear();
  let month = date.getUTCMonth();
  let day = date.getUTCDate();

  for (const part of parts) {
    if (part.type === 'year') year = parseInt(part.value, 10);
    if (part.type === 'month') month = parseInt(part.value, 10) - 1;
    if (part.type === 'day') day = parseInt(part.value, 10);
  }

  return { year, month, day };
}

function formatIstTime(date: Date = new Date()): string {
  return IST_TIME_FORMATTER.format(date);
}

function formatIstDate(date: Date = new Date()): string {
  return IST_DATE_FORMATTER.format(date);
}

export function IndianClockAndCalendar() {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState<Date>(new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);

  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(10);

  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const initialDate = new Date();
    setNow(initialDate);
    const istParts = getIstDateParts(initialDate);
    setViewYear(istParts.year);
    setViewMonth(istParts.month);
    setMounted(true);

    let intervalId: ReturnType<typeof setInterval> | null = null;
    const startTicker = () => {
      intervalId = setInterval(() => {
        setNow(new Date());
      }, 1000);
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = (window as any).requestIdleCallback(startTicker, { timeout: 2000 });
      return () => {
        (window as any).cancelIdleCallback(idleId);
        if (intervalId) clearInterval(intervalId);
      };
    } else {
      const timerId = setTimeout(startTicker, 1000);
      return () => {
        clearTimeout(timerId);
        if (intervalId) clearInterval(intervalId);
      };
    }
  }, []);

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

  const todayIst = getIstDateParts(now);

  const monthName = new Intl.DateTimeFormat('en-IN', {
    month: 'long',
  }).format(new Date(Date.UTC(viewYear, viewMonth, 1)));

  const firstDayUtc = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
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

  const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const timeDisplay = mounted ? `${formatIstTime(now)} IST` : '09:00:00 AM IST';
  const dateDisplay = mounted ? formatIstDate(now) : '28 Nov 2026';

  return (
    <div className="flex items-center gap-2 select-none relative">
      {/* Live IST Clock Pill */}
      <div
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F5F1E8] border border-[#E6DFD1] text-xs text-[#17150F]"
        title="Indian Standard Time (IST, UTC+05:30)"
      >
        <Clock className="w-3.5 h-3.5 text-[#E65C00] shrink-0" />
        <span className="font-mono font-medium text-[#17150F] tracking-tight whitespace-nowrap">
          {timeDisplay}
        </span>
      </div>

      {/* Indian Date & Calendar Trigger Pill */}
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
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
            calendarOpen
              ? 'bg-[#17150F] border-[#17150F] text-white'
              : 'bg-[#F5F1E8] hover:bg-[#E6DFD1]/60 border-[#E6DFD1] text-[#17150F]'
          }`}
          title="Click to view Indian Calendar (Asia/Kolkata)"
          aria-expanded={calendarOpen}
          aria-haspopup="dialog"
        >
          <CalendarIcon
            className={`w-3.5 h-3.5 shrink-0 ${calendarOpen ? 'text-[#E65C00]' : 'text-[#6E6556]'}`}
          />
          <span className="whitespace-nowrap">{dateDisplay}</span>
        </button>

        {/* Interactive Calendar Popover */}
        {calendarOpen && (
          <div
            ref={popoverRef}
            className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl bg-[#FFFDF8] border border-[#E6DFD1] shadow-[0_16px_40px_rgba(23,21,15,0.14)] p-4 text-[#17150F]"
            role="dialog"
            aria-label="Indian Standard Calendar"
          >
            {/* Popover Header */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#E6DFD1]">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#17150F]">
                  {monthName} {viewYear}
                </span>
                <span className="text-[10px] font-semibold text-[#C24D00] bg-[#FFF4E8] px-1.5 py-0.5 rounded-md border border-[#FCD9B6]">
                  IST
                </span>
              </div>
              <div className="flex items-center gap-1">
                {!isCurrentMonth && (
                  <button
                    type="button"
                    onClick={handleJumpToToday}
                    className="text-[11px] font-semibold text-[#E65C00] hover:text-[#C24D00] px-1.5 py-0.5 rounded cursor-pointer"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="p-1 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] transition-colors cursor-pointer"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1 rounded-lg text-[#6E6556] hover:text-[#17150F] hover:bg-[#F5F1E8] transition-colors cursor-pointer"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Weekdays Row: Monday First */}
            <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
              {weekDays.map((wd) => (
                <div
                  key={wd}
                  className={`text-[10px] font-semibold ${
                    wd === 'Sun' ? 'text-[#DC2626]' : 'text-[#6E6556]'
                  }`}
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs">
              {Array.from({ length: startOffset }).map((_, i) => (
                <div key={`empty-${i}`} className="h-7 w-7" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const today = isToday(dayNum);
                const colIndex = (startOffset + i) % 7;
                const isSunday = colIndex === 6;

                return (
                  <div
                    key={`day-${dayNum}`}
                    className={`h-7 w-7 mx-auto flex items-center justify-center rounded-lg text-xs font-medium transition-colors ${
                      today
                        ? 'bg-[#E65C00] text-white font-semibold'
                        : isSunday
                        ? 'text-[#DC2626] hover:bg-[#F5F1E8]'
                        : 'text-[#17150F] hover:bg-[#F5F1E8]'
                    }`}
                  >
                    {dayNum}
                  </div>
                );
              })}
            </div>

            {/* Popover Footer */}
            <div className="mt-3 pt-2.5 border-t border-[#E6DFD1] flex items-center justify-between text-[11px] text-[#6E6556]">
              <span>Asia/Kolkata (UTC+5:30)</span>
              <button
                type="button"
                onClick={() => setCalendarOpen(false)}
                className="text-[#6E6556] hover:text-[#17150F] font-semibold cursor-pointer"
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

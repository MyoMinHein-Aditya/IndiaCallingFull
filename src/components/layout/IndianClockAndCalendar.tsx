'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Clock, Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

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
    if (part.type === 'month') month = parseInt(part.value, 10) - 1;
    if (part.type === 'day') day = parseInt(part.value, 10);
  }

  return { year, month, day };
}

function formatIstTime(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(date);
}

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

    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(timer);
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

  const timeDisplay = mounted ? `${formatIstTime(now)} IST` : '9:39:52 AM IST';
  const dateDisplay = mounted ? formatIstDate(now) : '21 Nov 2026';

  return (
    <div className="flex items-center gap-2.5 select-none relative">
      {/* Widget 1: Live IST Clock Pill */}
      <div
        className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-700 shadow-2xs"
        title="Indian Standard Time (IST, UTC+05:30)"
      >
        <Clock className="w-3.5 h-3.5 text-[#FF6A00] shrink-0" />
        <span className="font-mono font-medium text-slate-800 tracking-tight whitespace-nowrap">
          {timeDisplay}
        </span>
      </div>

      {/* Widget 2: Indian Date & Calendar Trigger Pill */}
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
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-medium transition-all shadow-2xs ${
            calendarOpen
              ? 'bg-[#FF6A00] border-[#FF6A00] text-white shadow-sm'
              : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
          }`}
          title="Click to view Indian Calendar (Asia/Kolkata)"
          aria-expanded={calendarOpen}
          aria-haspopup="dialog"
        >
          <CalendarIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="whitespace-nowrap">{dateDisplay}</span>
        </button>

        {/* Small Interactive Calendar Popover */}
        {calendarOpen && (
          <div
            ref={popoverRef}
            className="absolute right-0 top-full mt-2 z-[70] w-72 rounded-3xl bg-white/98 backdrop-blur-2xl border border-slate-200 shadow-2xl p-4 text-slate-900 animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-label="Indian Standard Calendar"
          >
            {/* Popover Header: Month & Navigation */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900">
                  {monthName} {viewYear}
                </span>
                <span className="text-[9px] font-bold text-[#FF6A00] bg-orange-50 px-1.5 py-0.5 rounded-full border border-orange-200">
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
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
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
                    wd === 'Sun' ? 'text-rose-500' : 'text-slate-400'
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
                    className={`h-7 w-7 mx-auto flex items-center justify-center rounded-xl text-xs font-semibold transition-all ${
                      today
                        ? 'bg-[#FF6A00] text-white shadow-sm font-bold'
                        : isSunday
                        ? 'text-rose-500 hover:bg-slate-100'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {dayNum}
                  </div>
                );
              })}
            </div>

            {/* Popover Footer info */}
            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-500">
              <span>Timezone: Asia/Kolkata (IST)</span>
              <button
                type="button"
                onClick={() => setCalendarOpen(false)}
                className="text-neutral-300 hover:text-white font-semibold"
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

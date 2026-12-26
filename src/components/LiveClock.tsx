import { useEffect, useState } from 'react';

interface LiveClockProps {
  tone?: 'dark' | 'light';
}

export function LiveClock({ tone = 'dark' }: LiveClockProps) {
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    const update = () => {
      try {
        const formatted = new Intl.DateTimeFormat('en-KE', {
          timeZone: 'Africa/Nairobi',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }).format(new Date());
        setTimeStr(`${formatted} EAT`);
      } catch {
        setTimeStr(new Date().toTimeString().slice(0, 8));
      }
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span
      className={`font-mono text-xs tabular-nums whitespace-nowrap shrink-0 ${
        tone === 'light' ? 'text-slate-300' : 'text-slate-500'
      }`}
      aria-label="Current East Africa Time"
    >
      {timeStr || '--:--:-- EAT'}
    </span>
  );
}

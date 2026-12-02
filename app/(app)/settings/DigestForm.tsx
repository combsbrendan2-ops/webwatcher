'use client';

import { useMemo, useState, useTransition } from 'react';
import Button from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { CardFooter } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { setDigestSchedule } from './actions';

const COMMON_ZONES = [
  'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu',
  'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'UTC',
];

const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12}:00 ${h < 12 ? 'AM' : 'PM'}`;

export default function DigestForm({ hour, timezone }: { hour: number; timezone: string }) {
  const [h, setH] = useState(hour);
  const [tz, setTz] = useState(timezone);
  const [saved, setSaved] = useState({ hour, timezone });
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const zones = useMemo(() => (COMMON_ZONES.includes(timezone) ? COMMON_ZONES : [timezone, ...COMMON_ZONES]), [timezone]);
  const dirty = h !== saved.hour || tz !== saved.timezone;

  return (
    <>
      <div className="grid gap-4 p-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Send at</span>
          <Select value={h} onChange={(e) => setH(Number(e.target.value))}>
            {Array.from({ length: 24 }, (_, i) => <option key={i} value={i}>{hourLabel(i)}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[13px] font-medium">Time zone</span>
          <Select value={tz} onChange={(e) => setTz(e.target.value)}>
            {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}
          </Select>
        </label>
      </div>
      <CardFooter hint="One email a day with new postings by company, portal changes and failing sources. Skipped when there's nothing new.">
        <Button size="sm" variant="primary" disabled={!dirty} loading={pending} onClick={() => startTransition(async () => {
          try {
            await setDigestSchedule(h, tz);
            setSaved({ hour: h, timezone: tz });
            toast(`Digest set for ${hourLabel(h)} ${tz.replace(/_/g, ' ')}.`);
          } catch (e) {
            toast(`Couldn't save: ${(e as Error).message}`, 'error');
          }
        })}>Save</Button>
      </CardFooter>
    </>
  );
}

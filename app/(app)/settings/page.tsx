import { getServerSupabase } from '@/lib/supabase/server';
import { setDigestHour, setKeywords } from './actions';
import PushToggle from './PushToggle';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const supabase = await getServerSupabase();
  const [{ data: keywords }, { data: settings }] = await Promise.all([
    supabase.from('keywords').select('term').order('term'),
    supabase.from('settings').select('digest_hour').eq('id', 1).single(),
  ]);
  const hour = settings?.digest_hour ?? 8;

  return (
    <div className="flex max-w-xl flex-col gap-8">
      <section className="flex flex-col gap-2">
        <h1 className="text-lg font-semibold">Priority keywords</h1>
        <p className="text-sm text-gray-600">One per line. Matching is case-insensitive and whole-word.</p>
        <form action={async (fd) => {
          'use server';
          await setKeywords(String(fd.get('terms') ?? '').split('\n'));
        }} className="flex flex-col gap-2">
          <textarea name="terms" rows={8} defaultValue={(keywords ?? []).map((k) => k.term).join('\n')} className="border p-2 text-sm" />
          <button type="submit" className="w-fit border px-2 py-1 text-sm">Save keywords</button>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Daily digest</h2>
        <form action={async (fd) => {
          'use server';
          await setDigestHour(Number(fd.get('hour')));
        }} className="flex items-center gap-2 text-sm">
          <label>Send at hour (America/New_York)
            <select name="hour" defaultValue={hour} className="ml-2 border px-2 py-1">
              {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
            </select>
          </label>
          <button type="submit" className="border px-2 py-1">Save</button>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Notifications</h2>
        <PushToggle />
      </section>
    </div>
  );
}

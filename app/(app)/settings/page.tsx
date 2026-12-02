import type { Metadata } from 'next';
import { getServerSupabase } from '@/lib/supabase/server';
import { Card, CardHeader } from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import KeywordsEditor from './KeywordsEditor';
import DigestForm from './DigestForm';
import EmailTest from './EmailTest';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage() {
  const supabase = await getServerSupabase();
  const [{ data: keywords, error }, { data: settings }] = await Promise.all([
    supabase.from('keywords').select('term').order('term'),
    supabase.from('settings').select('digest_hour, timezone').eq('id', 1).single(),
  ]);
  if (error) throw new Error(`Could not load settings: ${error.message}`);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Settings" description="Alerts, keywords and the daily digest." />
      <div className="flex max-w-3xl flex-col gap-6">
        <Card>
          <CardHeader title="Priority keywords" description="A new posting whose title matches one of these alerts you immediately by email. They also flag portal changes." />
          <KeywordsEditor initial={(keywords ?? []).map((k) => k.term)} />
        </Card>
        <Card>
          <CardHeader title="Daily digest" description="When the summary email goes out." />
          <DigestForm hour={settings?.digest_hour ?? 8} timezone={settings?.timezone ?? 'America/New_York'} />
        </Card>
        <Card>
          <CardHeader title="Email alerts" description="Priority matches are emailed as soon as the checker finds them." />
          <EmailTest />
        </Card>
      </div>
    </div>
  );
}

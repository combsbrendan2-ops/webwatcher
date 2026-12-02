import { sendMagicLink } from './actions';

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { sent } = await searchParams;
  return (
    <main className="mx-auto mt-24 max-w-sm px-4">
      <h1 className="mb-4 text-xl font-semibold">Job Tracker</h1>
      {sent ? (
        <p>Check your email for a sign-in link.</p>
      ) : (
        <form action={sendMagicLink} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Email
            <input name="email" type="email" required className="rounded border px-3 py-2" />
          </label>
          <button type="submit" className="rounded bg-black px-3 py-2 text-white">Send magic link</button>
        </form>
      )}
    </main>
  );
}

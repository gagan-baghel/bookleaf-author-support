import { redirect } from 'next/navigation';
import { AuthorShell } from '@/components/AppShell';
import { getSession } from '@/lib/auth';

export default async function AuthorLayout({ children }: LayoutProps<'/author'>) {
  const session = await getSession();
  if (session?.role !== 'author') redirect('/login'); // the proxy already guards this; keep the page safe on its own too
  return <AuthorShell user={session.name}>{children}</AuthorShell>;
}

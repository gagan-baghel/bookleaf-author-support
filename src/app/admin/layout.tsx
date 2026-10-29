import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/AppShell';
import { getSession } from '@/lib/auth';

export default async function AdminLayout({ children }: LayoutProps<'/admin'>) {
  const session = await getSession();
  if (session?.role !== 'admin') redirect('/login');
  return <AdminShell user={session.name}>{children}</AdminShell>;
}

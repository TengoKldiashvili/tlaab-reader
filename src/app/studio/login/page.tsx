import React from 'react';
import { redirect } from 'next/navigation';
import { getStudioAuthContext } from '@/lib/auth';
import { decideStudioNavigation } from '@/lib/studio-auth-state';
import LoginForm from '@/components/login-form';

export default async function StudioLoginPage() {
  const context = await getStudioAuthContext();
  if (context.hasInvalidAuthCookie) {
    redirect('/studio/auth/reset?next=/studio/login');
  }

  const decision = decideStudioNavigation('/studio/login', context.state);
  if (decision.type === 'redirect') redirect(decision.destination);

  return (
    <main className="min-h-screen w-full flex flex-col justify-center items-center px-4 bg-neutral-50 dark:bg-[#080808]">
      <LoginForm />
    </main>
  );
}

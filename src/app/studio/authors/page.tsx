import React from 'react';
import { redirect } from 'next/navigation';
import { checkStudioAuth } from '@/lib/auth';
import { sql, logErrorSafely } from '@/lib/db';
import AdminNavbar from '@/components/admin-navbar';
import AuthorManagement from '@/components/author-management';
import { Author } from '@/lib/types';

export default async function StudioAuthorsPage() {
  const session = await checkStudioAuth();

  // Route security: only admins can access this page
  if (session.role !== 'admin') {
    redirect('/studio');
  }

  // Fetch all author accounts
  let authorsList: Author[] = [];
  try {
    authorsList = await sql`
      SELECT id, name, username, email, role, created_at
      FROM authors
      ORDER BY name ASC
    `;
  } catch (error) {
    logErrorSafely('❌ Failed to fetch authors list:', error);
  }

  // Format list for Client Component
  const formattedAuthors = authorsList.map((author: Author) => ({
    id: author.id,
    name: author.name,
    username: author.username,
    email: author.email,
    role: author.role as 'admin' | 'author',
    created_at: author.created_at ? new Date(author.created_at).toISOString() : null,
  }));

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[#0c0c0d] text-neutral-800 dark:text-neutral-200">
      <AdminNavbar user={{ name: session.name, role: session.role }} />

      <main className="max-w-6xl mx-auto px-6 py-10">
        <AuthorManagement authors={formattedAuthors} currentUserId={session.userId} />
      </main>
    </div>
  );
}

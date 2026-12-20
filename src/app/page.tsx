import NavigationMenu from '@/components/navigation-menu';

export default function HomePage() {
  return (
    <main className="w-full h-screen h-dvh flex items-center justify-center bg-[var(--background)] text-[var(--foreground)] selection:bg-neutral-200 dark:selection:bg-neutral-800">
      <NavigationMenu />
      <h1 className="text-4xl sm:text-6xl font-serif tracking-[0.25em] font-medium text-neutral-800 dark:text-neutral-100 select-none uppercase">
        TLAAB
      </h1>
    </main>
  );
}

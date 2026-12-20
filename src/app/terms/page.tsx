import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata: Metadata = {
  title: 'წესები და კონფიდენციალურობა',
  description: 'tlaab-ის მოკლე წესები და კონფიდენციალურობის ინფორმაცია.',
};

export default function TermsPage() {
  return (
    <main className="min-h-screen min-h-dvh bg-[var(--background)] text-[var(--foreground)] px-5 pt-[calc(1.75rem+env(safe-area-inset-top,0px))] pb-[calc(3rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:pt-[calc(5rem+env(safe-area-inset-top,0px))] sm:pb-[calc(5rem+env(safe-area-inset-bottom,0px))]">
      <article className="w-full max-w-xl mx-auto md:max-w-2xl">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 -ml-2 px-2 mb-7 sm:mb-10 text-xs font-mono text-[var(--muted)] hover:text-[var(--foreground)] transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--foreground)]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          უკან
        </Link>

        <header className="border-b border-[var(--border)] pb-6 sm:pb-8">
          <h1 className="text-[clamp(1.4rem,6vw,2.5rem)] min-[360px]:text-[clamp(1.6rem,7vw,2.5rem)] font-bold font-serif leading-[1.2] tracking-[-0.02em] [text-wrap:balance]">
            წესები და კონფიდენციალურობა
          </h1>
        </header>

        <div className="editorial-text text-max-width text-[clamp(1rem,3.8vw,1.125rem)] leading-[1.8] tracking-[-0.006em] text-[var(--foreground)]/90">
          <div className="divide-y divide-[var(--border)]">
            <p className="py-5 sm:py-6 [text-wrap:pretty]">
              <span lang="en" className="font-sans">tlaab</span> არის საკითხავი ვებსაიტი. მასალა განკუთვნილია საინფორმაციო და სარედაქციო კითხვისთვის.
            </p>
            <p className="py-5 sm:py-6 [text-wrap:pretty]">
              საჯარო რეგისტრაცია და მომხმარებლის მიერ საჯარო მასალის ატვირთვა შეუძლებელია.
            </p>
            <p className="py-5 sm:py-6 [text-wrap:pretty]">
              <span className="whitespace-nowrap" aria-hidden="true">👍/👎</span><span className="sr-only">კარგი ან ცუდი</span>{' '}შეფასებები ანონიმურია და გამოიყენება მხოლოდ მარტივი უკუკავშირისთვის.
            </p>
            <p className="py-5 sm:py-6 [text-wrap:pretty]">
              თემის არჩევისთვის, ანონიმური შეფასებისა და ადმინისტრატორის სესიის უსაფრთხოებისთვის შეიძლება გამოყენებული იყოს აუცილებელი ან საბაზისო <span lang="en" className="font-sans text-[0.95em]">cookies</span>.
            </p>
            <p className="py-5 sm:py-6 [text-wrap:pretty]">
              ვებსაიტის მასალა არ წარმოადგენს პროფესიულ, იურიდიულ, ფინანსურ ან სამედიცინო რჩევას და მისი სრულყოფილების გარანტია არ გაიცემა.
            </p>
            <p className="py-5 sm:py-6 [text-wrap:pretty]">
              აკრძალულია სერვისზე თავდასხმა, ბოროტად გამოყენება და დამაზიანებელი ავტომატური შეგროვება (<span lang="en" className="font-sans text-[0.95em]">scraping</span>).
            </p>
          </div>

          <p className="mt-7 sm:mt-9 text-[0.875rem] leading-6 text-[var(--muted)] [text-wrap:pretty]">
            საკონტაქტო და ადმინისტრატორის ინფორმაცია შეიძლება მოგვიანებით დაემატოს.
          </p>
        </div>
      </article>
    </main>
  );
}

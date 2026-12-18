export function Footer() {
  return (
    <footer className="border-t border-gray-200 py-8 dark:border-gray-800">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-sm text-gray-500 dark:text-gray-400 sm:flex-row">
        <p>© {new Date().getFullYear()} FreshShare AI. Redistributing surplus food, one photo at a time.</p>
        <p>Built for good — not for waste.</p>
      </div>
    </footer>
  );
}

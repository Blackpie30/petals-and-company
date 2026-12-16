interface PetalsLogoProps {
  variant?: "dark" | "inverse";
  brandName?: string;
}

export function PetalsLogo({
  variant = "dark",
  brandName = "Petals & Company",
}: PetalsLogoProps) {
  const colorClass =
    variant === "inverse" ? "text-ink-inverse" : "text-brand-anchor";

  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 sm:gap-2.5 ${colorClass}`}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-6 w-6 shrink-0 sm:h-7 sm:w-7"
      >
        <path
          d="M16 3C18.8 8.2 22.8 11.4 28 14C22.8 16.6 18.8 19.8 16 25C13.2 19.8 9.2 16.6 4 14C9.2 11.4 13.2 8.2 16 3Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M16 8.5C17.4 11.2 19.5 12.9 22.2 14C19.5 15.1 17.4 16.8 16 19.5C14.6 16.8 12.5 15.1 9.8 14C12.5 12.9 14.6 11.2 16 8.5Z"
          fill="currentColor"
        />
        <circle cx="16" cy="28" r="1.5" fill="currentColor" />
      </svg>
      <span className="max-w-28 font-display text-sm leading-tight font-semibold tracking-tight sm:max-w-none sm:text-lg sm:whitespace-nowrap">
        {brandName}
      </span>
    </span>
  );
}

import Link from "next/link";

export function Brand() {
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2.5 rounded-lg focus-visible:outline-offset-4"
    >
      <span
        aria-hidden="true"
        className="flex size-9 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground"
      >
        CP
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-[15px] font-semibold tracking-[-0.01em] text-foreground">
          ConvoPilot
        </span>
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
          AI Chief of Staff
        </span>
      </span>
    </Link>
  );
}

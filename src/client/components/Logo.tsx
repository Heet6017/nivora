import { Link } from 'react-router';

/** Nivora wave mark, in the leaf accent. */
export function LogoMark({ title }: { title?: string }) {
  return (
    <svg
      viewBox="0 0 40 30"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      <path className="logo__wave" d="M3 25 C9 25 11 7 17 7 C23 7 23 22 29 22 C33 22 35 12 37 5" />
    </svg>
  );
}

export function Logo({
  to = '/',
  dark = false,
  draw = false,
  wordmark = true,
}: {
  to?: string;
  dark?: boolean;
  draw?: boolean;
  wordmark?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`logo${dark ? ' logo--dark' : ''}${draw ? ' logo--draw' : ''}`}
      aria-label="Nivora home"
    >
      <LogoMark />
      {wordmark && <span className="logo__word">NIVORA</span>}
    </Link>
  );
}

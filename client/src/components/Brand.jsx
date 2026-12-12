import { Link } from 'react-router-dom';

export function Brand() {
  return (
    <Link
      to="/"
      className="inline-flex items-center gap-2.5 rounded-lg text-xl font-extrabold tracking-[0.09em] max-[375px]:gap-1.5 max-[375px]:text-base"
    >
      <img src="/sumitr.svg" alt="" width="36" height="36" />
      {import.meta.env.VITE_APP_NAME || 'SUMITR'}
    </Link>
  );
}

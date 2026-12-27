import { brand } from '../copy.ts';

const IR = (
  <>
    <path d="M32 100h48v128H32zM104 100h48v128h-48z" />
    <circle className="logo__dot" cx="56" cy="58" r="30" />
    <circle className="logo__dot" cx="194" cy="128" r="30" />
  </>
);

/** Without a label it is decoration. */
export const Mark = ({ label }: { label?: string }) => (
  <svg className="logo" viewBox="26 28 198 200" role={label ? 'img' : 'presentation'} aria-label={label}>
    {IR}
  </svg>
);

export const Brand = () => (
  <span className="brand">
    <svg className="logo" viewBox="26 28 700 202" role="img" aria-label={brand.tool}>
      {IR}
      <path d="M300 56h48v44h24v40h-24v88h-48v-88h-24v-40h24zM678 28h48v200h-48z" />
      <path
        fillRule="evenodd"
        d="M450 98a66 66 0 1 0 .1 0zM450 140a24 24 0 1 1-.1 0zM594 98a66 66 0 1 0 .1 0zM594 140a24 24 0 1 1-.1 0z"
      />
    </svg>
    <img src="/brand/aiesec-logo-blue.svg" alt={brand.aiesec} />
  </span>
);

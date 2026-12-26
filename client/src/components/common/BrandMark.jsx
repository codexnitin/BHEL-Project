export default function BrandMark({ size = 28, inverted = false }) {
  const bg = inverted ? '#F4F4F2' : 'currentColor';
  const fg = inverted ? '#141413' : 'var(--ink-contrast)';
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill={bg} />
      <path d="M9 11.5H23V14.5H9V11.5Z" fill={fg} />
      <path d="M9 16.5H19V19.5H9V16.5Z" fill={fg} fillOpacity="0.72" />
      <rect x="20.5" y="16.5" width="2.5" height="3" fill="#0D9488" />
      <path d="M9 21.5H15V24.5H9V21.5Z" fill={fg} fillOpacity="0.45" />
    </svg>
  );
}

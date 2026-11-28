/**
 * Shimmering placeholder block used while on-chain data is loading.
 * Size it with Tailwind classes, e.g. <Skeleton className="h-6 w-24" />
 */
export default function Skeleton({ className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton rounded-md ${className}`}
    />
  );
}

/** A few stacked shimmer lines, for paragraphs. */
export function SkeletonLines({ lines = 3, className = '' }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          className={`h-3 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`}
        />
      ))}
    </div>
  );
}

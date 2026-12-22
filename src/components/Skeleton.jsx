// Loading wireframes for the whole site.
//
// Every block uses the `.skeleton` class from globals.css: the workspace
// off-white with a soft moving sheen. Use these instead of spinners whenever
// content is loading; keep small spinners only inside buttons for actions
// ("Saving...", "Sending...").

const CARD = 'bg-white border border-gray-200/80 rounded-2xl';

// One shimmering block. Pass size/shape with Tailwind classes, e.g. "h-4 w-1/2".
export function Skeleton({ className = '', dark = false }) {
  const shape = /\brounded/.test(className) ? '' : 'rounded-md';
  return <div aria-hidden="true" className={`${dark ? 'skeleton-dark' : 'skeleton'} ${shape} ${className}`} />;
}

// Accessible wrapper: announces "Loading" once for screen readers.
export function SkeletonRegion({ children, className = '', label = 'Loading' }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

const range = (n) => Array.from({ length: n }, (_, i) => i);

// Short text lines, last one shorter so it reads like a paragraph.
export function SkeletonLines({ lines = 2, className = '' }) {
  const widths = ['w-full', 'w-11/12', 'w-4/5', 'w-2/3'];
  return (
    <div className={`space-y-2 ${className}`}>
      {range(lines).map((i) => (
        <Skeleton key={i} className={`h-3 ${i === lines - 1 && lines > 1 ? 'w-3/5' : widths[i % widths.length]}`} />
      ))}
    </div>
  );
}

export function StatTilesSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {range(count).map((i) => (
        <div key={i} className={`${CARD} p-5 space-y-3`}>
          <div className="flex items-center justify-between">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-4 w-4 rounded-full" />
          </div>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-2.5 w-20" />
        </div>
      ))}
    </div>
  );
}

// Stacked cards: optional avatar + title/meta, a few text lines, footer row.
export function CardListSkeleton({ count = 3, lines = 2, avatar = true, footer = true }) {
  return (
    <div className="space-y-4">
      {range(count).map((i) => (
        <div key={i} className={`${CARD} p-5 space-y-4`}>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {avatar && <Skeleton className="w-10 h-10 rounded-xl shrink-0" />}
              <div className="space-y-2 flex-1 min-w-0">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-2.5 w-1/4" />
              </div>
            </div>
            <Skeleton className="h-6 w-20 rounded-full shrink-0" />
          </div>
          {lines > 0 && <SkeletonLines lines={lines} />}
          {footer && (
            <div className="flex items-center justify-between pt-1">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-9 w-28 rounded-xl" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// Responsive grid of cards (talent, portfolio, project cards).
export function CardGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
      {range(count).map((i) => (
        <div key={i} className={`${CARD} p-5 space-y-4`}>
          <div className="flex items-center gap-3">
            <Skeleton className="w-12 h-12 rounded-full shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-3.5 w-3/5" />
              <Skeleton className="h-2.5 w-2/5" />
            </div>
          </div>
          <SkeletonLines lines={2} />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
          </div>
          <div className="flex items-center justify-between pt-1">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-8 w-24 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Table rows. `bare` drops the outer card when the page already has one.
export function TableSkeleton({ rows = 5, cols = 4, bare = false }) {
  const body = (
    <div className="divide-y divide-gray-100">
      <div className="flex items-center gap-4 pb-3">
        {range(cols).map((c) => (
          <Skeleton key={c} className={`h-2.5 ${c === 0 ? 'flex-[2]' : 'flex-1'}`} />
        ))}
      </div>
      {range(rows).map((r) => (
        <div key={r} className="flex items-center gap-4 py-3.5">
          {range(cols).map((c) => (
            <div key={c} className={c === 0 ? 'flex-[2] flex items-center gap-3' : 'flex-1'}>
              {c === 0 && <Skeleton className="w-8 h-8 rounded-lg shrink-0" />}
              <Skeleton className={`h-3 ${c === 0 ? 'w-3/5' : c === cols - 1 ? 'w-1/2' : 'w-3/4'}`} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
  return bare ? body : <div className={`${CARD} p-5`}>{body}</div>;
}

// Compact rows with avatar (conversation lists, notifications, contacts).
export function ListRowsSkeleton({ count = 5, onTint = false }) {
  return (
    <div className="space-y-2">
      {range(count).map((i) => (
        <div
          key={i}
          className={`flex items-center gap-3 rounded-2xl p-3 ${onTint ? 'bg-white' : ''}`}
        >
          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
          <div className="flex-1 space-y-2 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3 w-2/5" />
              <Skeleton className="h-2.5 w-10" />
            </div>
            <Skeleton className="h-2.5 w-4/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Chat bubbles alternating sides.
export function ChatThreadSkeleton({ count = 6 }) {
  const widths = ['w-2/5', 'w-1/2', 'w-1/3', 'w-3/5', 'w-1/4', 'w-2/5'];
  return (
    <div className="space-y-4 py-2">
      {range(count).map((i) => {
        const mine = i % 2 === 1;
        return (
          <div key={i} className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
            {!mine && <Skeleton className="w-7 h-7 rounded-full shrink-0" />}
            <div className={`${widths[i % widths.length]} space-y-1.5`}>
              <Skeleton className={`h-10 rounded-2xl ${mine ? 'rounded-br-md' : 'rounded-bl-md'}`} />
              <Skeleton className={`h-2 w-10 ${mine ? 'ml-auto' : ''}`} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

// Detail page: back link, header card, main column + side column.
export function DetailSkeleton({ side = true }) {
  return (
    <div className="space-y-5">
      <Skeleton className="h-8 w-32 rounded-full" />
      <div className={`${CARD} p-6 space-y-4`}>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2.5 flex-1">
            <Skeleton className="h-6 w-1/2" />
            <div className="flex gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-24 rounded-full" />
            </div>
          </div>
          <Skeleton className="h-10 w-32 rounded-xl shrink-0" />
        </div>
        <div className="flex gap-6 pt-2 border-t border-gray-100">
          {range(4).map((i) => (
            <div key={i} className="space-y-2 pt-3">
              <Skeleton className="h-2.5 w-16" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
      <div className={`grid grid-cols-1 ${side ? 'lg:grid-cols-12' : ''} gap-5`}>
        <div className={`${side ? 'lg:col-span-8' : ''} space-y-5`}>
          <div className={`${CARD} p-6 space-y-4`}>
            <Skeleton className="h-4 w-40" />
            <SkeletonLines lines={4} />
          </div>
          <div className={`${CARD} p-6 space-y-4`}>
            <Skeleton className="h-4 w-32" />
            {range(3).map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-1/2" />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        {side && (
          <div className="lg:col-span-4 space-y-5">
            <div className={`${CARD} p-5 space-y-4`}>
              <div className="flex items-center gap-3">
                <Skeleton className="w-11 h-11 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-3/5" />
                  <Skeleton className="h-2.5 w-2/5" />
                </div>
              </div>
              <SkeletonLines lines={3} />
              <Skeleton className="h-10 w-full rounded-xl" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Chat workspace: conversation panel beside a details panel.
export function ChatWorkspaceSkeleton({ side = true }) {
  return (
    <div className={`grid grid-cols-1 ${side ? 'lg:grid-cols-12' : ''} gap-5`}>
      <div className={`${side ? 'lg:col-span-8' : ''} ${CARD} overflow-hidden flex flex-col`}>
        <div className="flex items-center gap-3 px-5 py-4 border-b border-gray-100">
          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-2.5 w-24" />
          </div>
        </div>
        <div className="px-5 py-4 bg-[#FAFBFB]">
          <ChatThreadSkeleton count={5} />
        </div>
        <div className="flex items-center gap-3 px-5 py-4 border-t border-gray-100">
          <Skeleton className="h-10 flex-1 rounded-xl" />
          <Skeleton className="w-10 h-10 rounded-full shrink-0" />
        </div>
      </div>
      {side && (
        <div className="lg:col-span-4 space-y-5">
          <div className={`${CARD} p-5 space-y-4`}>
            <Skeleton className="h-4 w-32" />
            <SkeletonLines lines={3} />
            <div className="grid grid-cols-2 gap-3 pt-1">
              <Skeleton className="h-14 rounded-xl" />
              <Skeleton className="h-14 rounded-xl" />
            </div>
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
      )}
    </div>
  );
}

// Profile: identity card then content sections.
export function ProfileSkeleton() {
  return (
    <div className="space-y-5">
      <div className={`${CARD} p-6 flex flex-col sm:flex-row sm:items-center gap-5`}>
        <Skeleton className="w-20 h-20 rounded-full shrink-0" />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3 w-64 max-w-full" />
          <div className="flex gap-2">
            <Skeleton className="h-6 w-20 rounded-full" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-8 ${CARD} p-6 space-y-4`}>
          <Skeleton className="h-4 w-28" />
          <SkeletonLines lines={4} />
          <div className="flex flex-wrap gap-2 pt-2">
            {range(5).map((i) => (
              <Skeleton key={i} className="h-7 w-20 rounded-full" />
            ))}
          </div>
        </div>
        <div className={`lg:col-span-4 ${CARD} p-6 space-y-4`}>
          <Skeleton className="h-4 w-24" />
          {range(4).map((i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Settings / forms: section card with label + input pairs.
export function FormSkeleton({ sections = 2, fields = 3 }) {
  return (
    <div className="space-y-5">
      {range(sections).map((s) => (
        <div key={s} className={`${CARD} p-6 space-y-5`}>
          <div className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-2.5 w-64 max-w-full" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {range(fields).map((f) => (
              <div key={f} className="space-y-2">
                <Skeleton className="h-2.5 w-24" />
                <Skeleton className="h-10 w-full rounded-xl" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="flex justify-end">
        <Skeleton className="h-10 w-32 rounded-xl" />
      </div>
    </div>
  );
}

const CHART_BARS = [45, 70, 35, 85, 55, 65, 40, 75, 50, 90, 60, 30];

// Dashboard: stat tiles, chart card, activity list.
export function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <StatTilesSkeleton />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className={`lg:col-span-8 ${CARD} p-6 space-y-5`}>
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-8 w-40 rounded-full" />
          </div>
          <div className="flex items-end gap-3 h-52">
            {CHART_BARS.map((height, i) => (
              <div key={i} className="flex-1 h-full flex items-end">
                <div className="w-full" style={{ height: `${height}%` }}>
                  <Skeleton className="w-full h-full rounded-t-lg rounded-b-sm" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className={`lg:col-span-4 ${CARD} p-6 space-y-4`}>
          <Skeleton className="h-4 w-32" />
          {range(5).map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-2.5 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Shown by AuthGuard while the session is verified: the workspace frame
// (dark sidebar capsules on desktop, strip on mobile) around a dashboard.
export function WorkspaceShellSkeleton({ withSidebar = true }) {
  if (!withSidebar) {
    return (
      <SkeletonRegion label="Loading workspace" className="min-h-[calc(100dvh-76px)] bg-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 pt-4 pb-10">
          <DetailSkeleton />
        </div>
      </SkeletonRegion>
    );
  }
  return (
    <SkeletonRegion label="Loading workspace" className="min-h-[calc(100dvh-76px)] bg-white lg:pl-[112px]">
      <aside className="hidden lg:flex flex-col justify-between gap-3 w-[90px] fixed top-2.5 bottom-2.5 left-3 z-[55]">
        <div className="bg-[#1C1B20] rounded-[26px] px-2 py-2.5 flex flex-col items-center gap-3">
          <Skeleton dark className="w-7 h-7 rounded-full my-1" />
          {range(6).map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 py-1.5">
              <Skeleton dark className="w-[22px] h-[22px] rounded-lg" />
              <Skeleton dark className="w-10 h-2 rounded-full" />
            </div>
          ))}
        </div>
        <div className="bg-[#1C1B20] rounded-[26px] px-2 py-2.5 flex flex-col items-center gap-3">
          {range(2).map((i) => (
            <div key={i} className="flex flex-col items-center gap-1.5 py-1.5">
              <Skeleton dark className="w-[22px] h-[22px] rounded-full" />
              <Skeleton dark className="w-10 h-2 rounded-full" />
            </div>
          ))}
        </div>
      </aside>
      <div className="mx-auto max-w-[1400px] px-6 pt-2 pb-6">
        <div className="lg:hidden w-full bg-[#1C1B20] rounded-2xl p-2 flex items-center gap-1.5 overflow-hidden mb-5">
          {range(6).map((i) => (
            <div key={i} className="shrink-0 min-w-[62px] flex flex-col items-center gap-1.5 py-1.5">
              <Skeleton dark className="w-5 h-5 rounded-md" />
              <Skeleton dark className="w-9 h-2 rounded-full" />
            </div>
          ))}
        </div>
        <DashboardSkeleton />
      </div>
    </SkeletonRegion>
  );
}

// Freelancer profile: banner + overlapping avatar, black stats card,
// details column and project rows (matches FreelancerProfileView).
export function FreelancerProfileSkeleton() {
  return (
    <div className="pb-10">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
        <div className="relative">
          <Skeleton className="h-[110px] sm:h-[140px] rounded-[20px]" />
          <div className="absolute left-1/2 -translate-x-1/2 sm:translate-x-0 sm:left-8 top-[55px] sm:top-[70px] rounded-full ring-4 ring-white">
            <Skeleton className="w-[110px] h-[110px] sm:w-[150px] sm:h-[150px] rounded-full" />
          </div>
          <div className="pt-[64px] sm:pt-3 sm:pl-[206px] sm:min-h-[84px] flex flex-col md:flex-row md:items-start justify-between gap-4">
            <div className="space-y-2.5 flex flex-col items-center sm:items-start">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-4 w-36" />
            </div>
            <div className="flex justify-center gap-3">
              <Skeleton className="h-[42px] w-32 rounded-md" />
              <Skeleton className="h-[42px] w-28 rounded-md" />
            </div>
          </div>
        </div>
        <div className="bg-black rounded-[20px] p-7 sm:p-8 space-y-3 xl:self-stretch xl:min-h-[260px] flex flex-col">
          <Skeleton dark className="h-5 w-48" />
          <Skeleton dark className="h-3 w-36" />
          <div className="grid grid-cols-2 gap-x-8 gap-y-7 pt-6 xl:mt-auto">
            {range(3).map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton dark className="h-5 w-20" />
                <Skeleton dark className="h-3 w-24" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="border-t border-gray-200 mt-8" />
      <div className="grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)]">
        <div className="lg:border-r border-gray-200 lg:pr-8">
          {range(3).map((s) => (
            <div key={s} className="py-8 border-b border-gray-200 last:border-b-0 space-y-4">
              <Skeleton className="h-4 w-24" />
              {s === 0 ? (
                <div className="flex flex-wrap gap-2.5">
                  {range(4).map((i) => (
                    <Skeleton key={i} className="h-8 w-20 rounded-full" />
                  ))}
                </div>
              ) : (
                <div className="flex gap-4">
                  <Skeleton className="w-3.5 h-3.5 rounded-full mt-1 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="h-3 w-32" />
                    <Skeleton className="h-2.5 w-24" />
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="lg:pl-12 pt-8 space-y-9">
          <div className="flex gap-10 sm:gap-36">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-5 w-28" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10">
            {range(4).map((i) => (
              <div key={i} className="space-y-3">
                <Skeleton className="w-full aspect-[16/10] rounded-lg" />
                <div className="flex items-center justify-between gap-3 pt-1">
                  <Skeleton className="h-6 w-3/5" />
                  <Skeleton className="h-3 w-16" />
                </div>
                <Skeleton className="h-4 w-48" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-14 rounded-full" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                  <Skeleton className="h-5 w-14 rounded-full" />
                </div>
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

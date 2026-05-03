interface TableSkeletonProps {
  rows?: number;
  columns?: number;
}

const TableSkeleton = ({ rows = 5, columns = 4 }: TableSkeletonProps) => {
  const getRandomWidth = () => {
    const widths = ['w-3/4', 'w-5/6', 'w-full', 'w-4/5'];
    return widths[Math.floor(Math.random() * widths.length)];
  };

  return (
    <div className="border border-surface-200 rounded-lg overflow-hidden">
      {/* Header Skeleton */}
      <div className="bg-surface-50 border-b border-surface-200 grid gap-4 p-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {Array.from({ length: columns }).map((_, i) => (
          <div key={i} className="h-4 bg-surface-200 rounded animate-pulse"></div>
        ))}
      </div>

      {/* Row Skeletons */}
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="border-t border-surface-200 grid gap-4 p-4 hover:bg-surface-50 transition-colors"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, colIdx) => (
            <div key={colIdx} className={`h-4 bg-surface-100 rounded animate-pulse ${getRandomWidth()}`}></div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default TableSkeleton;

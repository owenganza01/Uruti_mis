interface StatusBadgeProps {
  variant: 'active' | 'pending' | 'inactive';
  label: string;
  size?: 'sm' | 'md';
}

const StatusBadge = ({ variant, label, size = 'md' }: StatusBadgeProps) => {
  const styles = {
    active: {
      container: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
      dot: 'bg-emerald-600',
    },
    pending: {
      container: 'bg-amber-50 text-amber-700 border border-amber-200',
      dot: 'bg-amber-600',
    },
    inactive: {
      container: 'bg-rose-50 text-rose-700 border border-rose-200',
      dot: 'bg-rose-600',
    },
  };

  const sizes = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
  };

  const style = styles[variant];
  const sizeClass = sizes[size];

  return (
    <div className={`inline-flex items-center gap-2 rounded-full font-medium ${style.container} ${sizeClass}`}>
      <span className={`h-2 w-2 rounded-full ${style.dot}`}></span>
      {label}
    </div>
  );
};

export default StatusBadge;

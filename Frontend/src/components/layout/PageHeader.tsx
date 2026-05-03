interface PageHeaderProps {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}

const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, actions }) => {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 pb-6 border-b border-neutral-border">
      <div>
        <h1 className="text-2xl font-bold text-neutral-primary tracking-tight">{title}</h1>
        <div className="flex items-center gap-2 mt-1">
          <p className="text-[10px] font-bold text-neutral-muted uppercase tracking-[0.15em]">
            {subtitle}
          </p>
        </div>
      </div>
      
      {actions && (
        <div className="flex items-center gap-3">
          {actions}
        </div>
      )}
    </div>
  );
};

export default PageHeader;

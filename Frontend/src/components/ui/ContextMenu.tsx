import { useRef, useState, useCallback, useEffect } from 'react';
import { MoreVertical, Edit2, Trash2, Eye } from 'lucide-react';

interface MenuItem {
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  variant?: 'default' | 'danger';
}

interface ContextMenuProps {
  items: MenuItem[];
}

const ContextMenu = ({ items }: ContextMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleItemClick = useCallback((onClick: () => void) => {
    onClick();
    setIsOpen(false);
  }, []);

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)}
        className="p-1.5 hover:bg-surface-100 rounded-lg transition-colors text-primary-soft hover:text-primary"
        title="Actions"
      >
        <MoreVertical className="h-5 w-5" />
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          className="absolute right-0 mt-2 w-40 bg-white border border-surface-200 rounded-lg shadow-lg z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100"
        >
          {items.map((item, index) => {
            const Icon = item.icon;
            const isDanger = item.variant === 'danger';

            return (
              <div key={index}>
                {index > 0 && <div className="border-t border-surface-100" />}
                <button
                  onClick={() => handleItemClick(item.onClick)}
                  className={`w-full px-4 py-2.5 flex items-center gap-3 text-sm transition-colors ${
                    isDanger
                      ? 'text-rose-600 hover:bg-rose-50'
                      : 'text-primary hover:bg-surface-50'
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 flex-shrink-0" />}
                  {item.label}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ContextMenu;
export { MoreVertical, Edit2, Trash2, Eye };

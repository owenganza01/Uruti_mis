import React, { useRef, useEffect } from 'react';

interface MenuOption {
  id: string;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  visible?: boolean;
  divider?: boolean;
}

interface Props {
  options: MenuOption[];
  isOpen: boolean;
  onClose: () => void;
}

export function PlusMenuDropdown({ options, isOpen, onClose }: Props) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const visibleOptions = options.filter(opt => opt.visible !== false);

  return (
    <div
      ref={menuRef}
      className="absolute top-full right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-50 w-56"
    >
      <div className="py-1">
        {visibleOptions.map((option) => (
          <React.Fragment key={option.id}>
            {option.divider && (
              <div className="my-1 border-t border-gray-200" />
            )}
            <button
              onClick={() => {
                option.onClick();
                onClose();
              }}
              className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-900 transition flex items-center gap-3"
            >
              {option.icon}
              <span>{option.label}</span>
            </button>
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

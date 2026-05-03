import React from 'react';

const Logo: React.FC<{ className?: string }> = ({ className = "" }) => {
  return (
    <div className={`flex items-center gap-1 select-none ${className}`}>
      {/* 'Uruti' Text */}
      <span className="text-2xl font-extrabold text-[#1A1A1A] tracking-tighter">
        Uruti
      </span>

      {/* 'Hub' Container - The Rounded Parallelogram */}
      <div className="relative ml-0.5">
        <div 
          className="bg-black px-3 py-1 rounded-[4px] transform -skew-x-12"
          style={{ borderRadius: '6px 12px 6px 12px' }} // Custom rounding for the skewed look
        >
          {/* 'Hub' Text - Counter-skewed so text remains upright */}
          <span className="block text-white font-bold text-xl transform skew-x-12 tracking-wide">
            Hub
          </span>
        </div>
      </div>
    </div>
  );
};

export default Logo;

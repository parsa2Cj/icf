import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

interface InfoTooltipProps {
  title: string;
  description: string;
  tip?: string;
  children?: React.ReactNode;
  showIcon?: boolean;
  iconClassName?: string;
  wrapperClassName?: string;
  maxWidth?: number;
}

export const InfoTooltip: React.FC<InfoTooltipProps> = ({
  title,
  description,
  tip,
  children,
  showIcon = false,
  iconClassName = '',
  wrapperClassName = 'inline-flex items-center',
  maxWidth = 280,
}) => {
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
  }>({ top: 0, left: 0, placement: 'top' });

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const padding = 12;
    const estimatedHeight = tip ? 135 : 95;

    const spaceAbove = rect.top;
    const placement: 'top' | 'bottom' =
      spaceAbove > estimatedHeight + 16 ? 'top' : 'bottom';

    const centerX = rect.left + rect.width / 2;
    const halfWidth = maxWidth / 2;
    const clampedLeft = Math.max(
      padding + halfWidth,
      Math.min(window.innerWidth - padding - halfWidth, centerX)
    );

    const top =
      placement === 'top' ? rect.top - 10 : rect.bottom + 10;

    setCoords({ top, left: clampedLeft, placement });
  }, [maxWidth, tip]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, updatePosition]);

  return (
    <span
      ref={triggerRef}
      onMouseEnter={() => {
        updatePosition();
        setOpen(true);
      }}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => {
        updatePosition();
        setOpen(true);
      }}
      onBlur={() => setOpen(false)}
      className={wrapperClassName}
    >
      {children}
      {(showIcon || !children) && (
        <span
          role="button"
          tabIndex={0}
          aria-label={`راهنمای ${title}`}
          className={`inline-flex items-center justify-center text-slate-400 hover:text-emerald-500 dark:text-slate-500 dark:hover:text-emerald-400 transition cursor-help ${
            children ? 'mr-1' : ''
          } ${iconClassName}`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
        </span>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: maxWidth,
              transform:
                coords.placement === 'top'
                  ? 'translate(-50%, -100%)'
                  : 'translate(-50%, 0)',
              zIndex: 9999,
            }}
            className="pointer-events-none rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md shadow-2xl shadow-slate-950/30 p-3 text-right space-y-1.5"
          >
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
              {title}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-700 dark:text-slate-200 font-normal">
              {description}
            </p>
            {tip && (
              <div className="pt-1.5 mt-1 border-t border-slate-200/80 dark:border-slate-800 text-[10px] leading-relaxed text-amber-600 dark:text-amber-300 font-medium">
                💡 نکته: {tip}
              </div>
            )}
          </div>,
          document.body
        )}
    </span>
  );
};

import * as React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Bookmark, RotateCw } from 'lucide-react';

const ProductCard = React.forwardRef(
  (
    {
      className,
      imageUrl,
      title,
      category,
      href = '#',
      onSave,
      saved = false,
      badge,
      metaSlot,
      backContent,
      flipped = false,
      onFlip,
      ...props
    },
    ref
  ) => {
    const handleSaveClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (onSave) {
        onSave();
      }
    };

    const handleCardAction = (e) => {
      if (onFlip) {
        e.preventDefault();
        onFlip();
      }
    };

    return (
      <article
        ref={ref}
        className={cn(
          'group relative block overflow-hidden rounded-2xl border border-brand-border bg-card text-card-foreground transition-all duration-300 ease-in-out hover:shadow-lg hover:border-brand-primary/40',
          className
        )}
        {...props}
      >
        {!flipped ? (
          <>
            <a
              href={href}
              aria-label={title}
              onClick={handleCardAction}
              className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary rounded-2xl"
            >
              {/* Image container with aspect ratio */}
              <div className="relative aspect-[16/10] overflow-hidden bg-brand-base">
                <img
                  src={imageUrl}
                  alt={title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 ease-in-out group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent pointer-events-none" />
                {badge && (
                  <div className="absolute top-3 left-3 z-10">
                    {badge}
                  </div>
                )}
                {onFlip && (
                  <span className="absolute bottom-2.5 right-3 z-10 inline-flex items-center gap-1 rounded-full bg-black/55 backdrop-blur-sm px-2.5 py-1 text-[10px] font-semibold text-white">
                    <RotateCw className="h-3 w-3" />
                    Flip Flashcard
                  </span>
                )}
              </div>

              {/* Card content */}
              <div className="p-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-brand-primary truncate">
                  {category}
                </p>
                <h3 className="mt-1 text-sm font-bold leading-snug text-brand-text line-clamp-1 font-jakarta">
                  {title}
                </h3>
                {metaSlot && <div className="mt-3">{metaSlot}</div>}
              </div>
            </a>

            {/* Save / Bookmark button */}
            {onSave && (
              <Button
                variant="secondary"
                size="icon"
                className={cn(
                  'absolute top-3 right-3 z-20 h-8 w-8 rounded-full backdrop-blur-sm transition-all duration-300',
                  saved
                    ? 'opacity-100 bg-brand-primary text-white border-brand-primary'
                    : 'opacity-90 sm:opacity-0 sm:group-hover:opacity-100 bg-white/85 dark:bg-brand-card/85 text-brand-text'
                )}
                onClick={handleSaveClick}
                aria-label={`Bookmark ${title} for spaced revision`}
                title="Bookmark for spaced revision"
              >
                <Bookmark className={cn('h-4 w-4', saved && 'fill-current')} />
              </Button>
            )}
          </>
        ) : (
          <div className="p-4 flex flex-col justify-between min-h-[268px] bg-gradient-to-br from-brand-card via-brand-card to-brand-primary/5">
            <div>
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-brand-border/60">
                <span className="text-[10px] font-bold uppercase tracking-wider text-brand-primary">
                  Flashcard Study Side • {category}
                </span>
                {onFlip && (
                  <button
                    type="button"
                    onClick={onFlip}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-brand-muted hover:text-brand-text hover:bg-brand-base transition-colors cursor-pointer"
                  >
                    <RotateCw className="h-3 w-3" />
                    Front
                  </button>
                )}
              </div>
              <h4 className="mt-2.5 text-sm font-bold text-brand-text font-jakarta">{title}</h4>
              <div className="mt-2">{backContent}</div>
            </div>
            {metaSlot && <div className="mt-3 pt-2.5 border-t border-brand-border/60">{metaSlot}</div>}
          </div>
        )}
      </article>
    );
  }
);

ProductCard.displayName = 'ProductCard';

export { ProductCard };
export default ProductCard;

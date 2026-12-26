import { useRef } from 'react';
import { FaChevronLeft, FaChevronRight } from 'react-icons/fa';

const ARROW = 'flex h-8 w-8 items-center justify-center rounded-full bg-ink-800 text-slate-300 transition hover:bg-ink-700 hover:text-white disabled:opacity-40';

const Shelf = ({ children, itemWidth = 'w-40 sm:w-44' }) => {
  const ref = useRef(null);

  const scroll = direction => {
    const node = ref.current;
    if (!node) return;
    node.scrollBy({ left: direction * node.clientWidth * 0.8, behavior: 'smooth' });
  };

  return (
    <div className="group/shelf relative">
      <div
        ref={ref}
        className="nt-scrollbar -mx-1 flex snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2"
      >
        {Array.isArray(children)
          ? children.map((child, index) => (
            <div key={child?.key ?? index} className={`${itemWidth} shrink-0 snap-start`}>{child}</div>
          ))
          : <div className={`${itemWidth} shrink-0 snap-start`}>{children}</div>}
      </div>
      <div className="mt-2 hidden justify-end gap-2 lg:flex">
        <button type="button" onClick={() => scroll(-1)} aria-label="Scroll left" className={ARROW}>
          <FaChevronLeft size={11} />
        </button>
        <button type="button" onClick={() => scroll(1)} aria-label="Scroll right" className={ARROW}>
          <FaChevronRight size={11} />
        </button>
      </div>
    </div>
  );
};

export default Shelf;

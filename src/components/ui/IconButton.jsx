const IconButton = ({
  label,
  active = false,
  danger = false,
  className = '',
  children,
  ...props
}) => {
  const tone = danger
    ? 'text-rose-300 hover:bg-rose-500/15 hover:text-rose-200'
    : active
      ? 'bg-brand-500/15 text-brand-300'
      : 'text-slate-400 hover:bg-white/10 hover:text-white';

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition duration-150 disabled:pointer-events-none disabled:opacity-40 ${tone} ${className}`}
    >
      {children}
    </button>
  );
};

export default IconButton;

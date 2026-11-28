const IconButton = ({
  label,
  active = false,
  danger = false,
  className = '',
  children,
  ...props
}) => {
  const tone = danger
    ? 'text-slate-300 hover:bg-ink-700 hover:text-white'
    : active
      ? 'bg-ink-700 text-white'
      : 'text-slate-400 hover:bg-ink-800 hover:text-white';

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

import Spinner from './Spinner';

const VARIANTS = {
  primary: 'bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-lg shadow-brand-500/25 hover:brightness-110',
  secondary: 'bg-ink-700 text-slate-200 ring-1 ring-white/10 hover:bg-ink-600',
  outline: 'bg-transparent text-slate-200 ring-1 ring-white/15 hover:bg-white/5',
  ghost: 'bg-transparent text-slate-400 hover:bg-white/5 hover:text-white',
  danger: 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/30 hover:bg-rose-500/25',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-sm',
};

const Button = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  ...props
}) => (
  <button
    type="button"
    {...props}
    disabled={loading || props.disabled}
    className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
  >
    {loading ? <Spinner /> : null}
    {children}
  </button>
);

export default Button;

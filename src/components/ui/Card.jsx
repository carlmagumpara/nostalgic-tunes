const Card = ({ className = '', children, ...props }) => (
  <section
    {...props}
    className={`rounded-2xl border border-white/[0.06] bg-ink-900/70 shadow-2xl shadow-black/20 backdrop-blur-sm ${className}`}
  >
    {children}
  </section>
);

export default Card;

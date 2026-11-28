const Card = ({ className = '', children, ...props }) => (
  <section
    {...props}
    className={`rounded-2xl border border-ink-700 bg-ink-900 ${className}`}
  >
    {children}
  </section>
);

export default Card;

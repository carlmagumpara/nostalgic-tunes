const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-ink-850/40 px-6 py-14 text-center">
    {Icon ? (
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-300 ring-1 ring-brand-500/20">
        <Icon size={24} />
      </div>
    ) : null}
    <h3 className="text-sm font-semibold text-white">{title}</h3>
    {description ? <p className="mt-1 max-w-sm text-sm text-slate-400">{description}</p> : null}
    {action ? <div className="mt-5">{action}</div> : null}
  </div>
);

export default EmptyState;

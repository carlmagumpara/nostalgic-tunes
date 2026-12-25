import { providerName } from 'src/providers/registry';

const ProviderBadge = ({ provider, className = '' }) => {
  if (!provider) return null;

  return (
    <span
      className={`shrink-0 rounded-full bg-ink-800 px-2 py-0.5 text-[10px] font-medium text-slate-300 ring-1 ring-ink-600 ${className}`}
      title={`Stored in ${providerName(provider)}`}
    >
      {providerName(provider)}
    </span>
  );
};

export default ProviderBadge;

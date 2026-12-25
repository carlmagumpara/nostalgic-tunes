import { NavLink } from 'react-router-dom';

const TABS = [
  { to: '/library', label: 'Songs' },
  { to: '/albums', label: 'Albums' },
  { to: '/artists', label: 'Artists' },
  { to: '/genres', label: 'Genres' },
];

const tabClass = ({ isActive }) => `rounded-full px-3 py-1.5 text-xs font-medium transition ${
  isActive ? 'bg-white text-black' : 'bg-ink-800 text-slate-300 ring-1 ring-ink-700 hover:text-white'
}`;

const LibraryTabs = () => (
  <nav aria-label="Library views" className="mb-5 flex flex-wrap gap-2">
    {TABS.map(tab => (
      <NavLink key={tab.to} to={tab.to} className={tabClass}>{tab.label}</NavLink>
    ))}
  </nav>
);

export default LibraryTabs;

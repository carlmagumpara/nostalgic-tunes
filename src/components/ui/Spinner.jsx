import { FaSpinner } from 'react-icons/fa';

const Spinner = ({ className = '' }) => (
  <FaSpinner className={`animate-spin ${className}`} aria-hidden="true" />
);

export default Spinner;

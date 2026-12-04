import { Link } from 'react-router-dom';
import { Button } from '../components/common/Button';

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6 space-y-4">
      <p className="text-xs font-mono-num text-[#0057B8] font-semibold">404</p>
      <h1 className="text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="text-sm text-slate-600 max-w-md">
        The requested route does not exist in this Hyundai Automotive AI workspace.
      </p>
      <Link to="/dashboard">
        <Button variant="primary">Return to Dashboard</Button>
      </Link>
    </div>
  );
}

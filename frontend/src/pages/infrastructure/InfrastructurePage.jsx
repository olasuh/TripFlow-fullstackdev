import { Navigate } from 'react-router';
/** Retired public page; diagnostics are available on the protected Admin dashboard. */
export function InfrastructurePage() { return <Navigate to="/" replace/>; }

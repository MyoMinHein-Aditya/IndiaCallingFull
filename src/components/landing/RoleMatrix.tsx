import React from 'react';
import { Check, Minus } from 'lucide-react';
import { PERMISSIONS, hasPermission, type Permission, type UserRole } from '@/lib/auth/rbac';

/** Role matrix rendered straight from src/lib/auth/rbac.ts, so it can never drift from the code. */
const ROLES: { id: UserRole; label: string }[] = [
  { id: 'ORGANIZATION_OWNER', label: 'Owner' },
  { id: 'ORGANIZATION_ADMIN', label: 'Admin' },
  { id: 'MANAGER', label: 'Manager' },
  { id: 'OPERATOR', label: 'Operator' },
  { id: 'VIEWER', label: 'Viewer' },
];

const ROWS: { label: string; permission: Permission }[] = [
  { label: 'Manage members', permission: PERMISSIONS.ORG_MANAGE_MEMBERS },
  { label: 'Build and edit agents', permission: PERMISSIONS.AGENT_CREATE },
  { label: 'Start campaigns', permission: PERMISSIONS.CAMPAIGN_DISPATCH },
  { label: 'Place calls', permission: PERMISSIONS.CALL_DISPATCH },
  { label: 'Import leads', permission: PERMISSIONS.LEAD_IMPORT },
  { label: 'Download recordings', permission: PERMISSIONS.RECORDING_DOWNLOAD },
  { label: 'View analytics', permission: PERMISSIONS.ANALYTICS_VIEW },
  { label: 'Manage billing', permission: PERMISSIONS.BILLING_MANAGE },
  { label: 'View audit log', permission: PERMISSIONS.AUDIT_VIEW },
];

export function RoleMatrix() {
  return (
    <div className="relative overflow-x-auto rounded-[22px] border border-[#E6DFD1] bg-[#FFFDF8]">
      <table className="w-full min-w-[560px] text-left text-[13px]">
        <caption className="sr-only">What each workspace role can do</caption>
        <thead>
          <tr className="border-b border-[#E6DFD1]">
            <th scope="col" className="px-5 py-4 font-medium text-[#6E6556]">
              Capability
            </th>
            {ROLES.map((r) => (
              <th key={r.id} scope="col" className="px-3 py-4 text-center font-medium text-[#17150F]">
                {r.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E6DFD1]/70">
          {ROWS.map((row) => (
            <tr key={row.label} className="transition-colors duration-150 hover:bg-[#FAF7F0]">
              <th scope="row" className="px-5 py-3 font-normal text-[#3E3830]">
                {row.label}
              </th>
              {ROLES.map((r) => {
                const ok = hasPermission(r.id, row.permission);
                return (
                  <td key={r.id} className="relative px-3 py-3 text-center">
                    {ok ? (
                      <><Check className="mx-auto h-4 w-4 text-[#17150F]" aria-hidden="true" /><span className="sr-only">Yes</span></>
                    ) : (
                      <><Minus className="mx-auto h-4 w-4 text-[#D6CCB9]" aria-hidden="true" /><span className="sr-only">No</span></>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default RoleMatrix;

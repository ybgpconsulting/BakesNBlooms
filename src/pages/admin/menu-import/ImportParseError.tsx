import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Parse error banner. */
export const ImportParseError: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { parseError } = vm;
  if (!(parseError)) return null;
  return (
    <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-800 flex items-start gap-3 animate-in fade-in">
      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
      <div className="space-y-1">
        <p className="font-bold">Error Processing Menu File</p>
        <p>{parseError}</p>
      </div>
    </div>
  );
};

import React from 'react';
import { AlertCircle, CheckCircle2, Clock, FileText, RefreshCw } from 'lucide-react';
import type { MenuImport } from './useMenuImport';

/** Step 3: past imports. */
export const ImportHistoryPanel: React.FC<{ vm: MenuImport }> = ({ vm }) => {
  const { history, loadingHistory, loadHistory } = vm;
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#E7DACB] shadow-sm space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-[#E7DACB]">
        <div className="flex items-center gap-2">
          <Clock className="w-5 h-5 text-[#B83A52]" />
          <h2 className="font-serif text-lg sm:text-xl font-normal text-[#2E1A16]">
            Menu Import Audit History
          </h2>
        </div>
        <button
          type="button"
          onClick={loadHistory}
          disabled={loadingHistory}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-[#E7DACB] text-xs font-medium text-[#2E1A16] hover:bg-[#F8F1E9] transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#B83A52] ${loadingHistory ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {history.length === 0 ? (
        <div className="text-center py-8 text-[#6E5A52] text-xs">
          <FileText className="w-8 h-8 mx-auto text-[#6E5A52]/40 mb-2" />
          <p className="font-medium text-[#2E1A16]">No previous menu imports recorded.</p>
          <p className="text-[11px] text-[#6E5A52] mt-0.5">
            Completed menu imports will appear here with execution timestamps and summaries.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F8F1E9] text-[#6E5A52] font-semibold uppercase tracking-wider text-[10px] border-b border-[#E7DACB]">
                <th className="py-2.5 px-3">Date &amp; Time</th>
                <th className="py-2.5 px-3">File Name</th>
                <th className="py-2.5 px-3">Format</th>
                <th className="py-2.5 px-3 text-emerald-700">Created</th>
                <th className="py-2.5 px-3 text-blue-700">Updated</th>
                <th className="py-2.5 px-3 text-purple-700">Categories</th>
                <th className="py-2.5 px-3 text-[#6E5A52]">Skipped</th>
                <th className="py-2.5 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DACB]/60">
              {history.map((record) => (
                <tr key={record.id} className="hover:bg-[#F8F1E9]/60 transition-colors">
                  <td className="py-3 px-3 whitespace-nowrap text-[#2E1A16] font-medium">
                    {new Date(record.importedAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </td>
                  <td className="py-3 px-3 font-medium text-[#2E1A16] truncate max-w-xs">
                    {record.fileName}
                  </td>
                  <td className="py-3 px-3 uppercase font-mono text-[10px] text-[#6E5A52]">
                    {record.fileFormat}
                  </td>
                  <td className="py-3 px-3 font-semibold text-emerald-700">
                    +{record.createdCount}
                  </td>
                  <td className="py-3 px-3 font-semibold text-blue-700">
                    {record.updatedCount}
                  </td>
                  <td className="py-3 px-3 font-semibold text-purple-700">
                    +{record.categoriesCreatedCount}
                  </td>
                  <td className="py-3 px-3 text-[#6E5A52]">
                    {record.skippedCount}
                  </td>
                  <td className="py-3 px-3">
                    {record.errors && record.errors.length > 0 ? (
                      <span className="inline-flex items-center gap-1 text-rose-700 font-medium text-[11px]">
                        <AlertCircle className="w-3.5 h-3.5" /> Errors
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium text-[11px]">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

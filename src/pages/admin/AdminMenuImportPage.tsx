import React from 'react';
import { SEO } from '../../components/common/SEO';
import { ImportPageHeader } from './menu-import/ImportPageHeader';
import { ImportParseError } from './menu-import/ImportParseError';
import { ImportSuccessCard } from './menu-import/ImportSuccessCard';
import { ImportUploader } from './menu-import/ImportUploader';
import { ImportPreviewSummary } from './menu-import/ImportPreviewSummary';
import { ImportBulkControls } from './menu-import/ImportBulkControls';
import { ImportPreviewTable } from './menu-import/ImportPreviewTable';
import { ImportExecuteBar } from './menu-import/ImportExecuteBar';
import { ImportHistoryPanel } from './menu-import/ImportHistoryPanel';
import { useMenuImport } from './menu-import/useMenuImport';

export const AdminMenuImportPage: React.FC = () => {
  const vm = useMenuImport();
  const { parsedItems } = vm;

  return (
    <div className="space-y-8 max-w-7xl">
      <SEO title="Import Menu (CSV / JSON) | Bakes N Blooms Admin" />

      {/* Header Breadcrumb & Actions */}
      <ImportPageHeader vm={vm} />

      {/* Parse Error Alert */}
      <ImportParseError vm={vm} />

      {/* Success Notification Modal / Card */}
      <ImportSuccessCard vm={vm} />

      {/* STEP 1: Uploader Section (Hidden if items are parsed) */}
      <ImportUploader vm={vm} />

      {/* STEP 2: Complete Interactive Preview Section */}
      {parsedItems.length > 0 && (
        <div className="space-y-6">
          {/* File Header Bar */}
          <ImportPreviewSummary vm={vm} />

          {/* Bulk Controls & Global Duplicate Action Bar */}
          <ImportBulkControls vm={vm} />

          {/* Table Container */}
          <ImportPreviewTable vm={vm} />

          {/* Sticky Execution Bar */}
          <ImportExecuteBar vm={vm} />
        </div>
      )}

      {/* STEP 3: Import History Section */}
      <ImportHistoryPanel vm={vm} />
    </div>
  );
};


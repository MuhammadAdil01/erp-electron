import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import { documentPrintingApi } from '../../../api/financials.api';
import { ClassicWindow, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { DocumentPrintingSelection, type PrintTypeGroup } from './DocumentPrintingSelection';

interface DocumentPrintingSelectionWindowProps {
  onClose: () => void;
  onFocus: () => void;
  windowState: WindowState;
  onUpdateState: (state: Partial<WindowState>) => void;
}

/**
 * SAP's Document Type list. Only the types the backend keeps documents for
 * carry a `key`; the rest are shown, disabled, so the list reads like SAP's.
 */
const TYPE_OPTIONS: PrintTypeGroup[] = [
  {
    group: 'Sales',
    items: [
      { label: 'Sales Quotations' }, { label: 'Sales Orders' }, { label: 'Deliveries' },
      { label: 'Return Request' }, { label: 'Returns' }, { label: 'A/R Down Payment' },
      { label: 'A/R Invoices', key: 'ar_invoice' }, { label: 'A/R Credit Memos' },
    ],
  },
  {
    group: 'Purchase',
    items: [
      { label: 'Purchase Request' }, { label: 'Purchase Quotation' }, { label: 'Purchase Orders' },
      { label: 'Goods Receipt PO' }, { label: 'Goods Return Request' }, { label: 'Goods Return' },
      { label: 'A/P Down Payment' }, { label: 'A/P Invoices', key: 'ap_invoice' }, { label: 'A/P Credit Memos' },
    ],
  },
  {
    group: 'Financials',
    items: [
      { label: 'Budget Scenarios', key: 'budget_scenario' },
      { label: 'Journal Entries', key: 'journal_entry' },
    ],
  },
  {
    group: 'Banking',
    items: [
      { label: 'Incoming Payments', key: 'incoming_payment' }, { label: 'Deposits' },
      { label: 'Outgoing Payments', key: 'outgoing_payment' }, { label: 'Checks for Payment' },
    ],
  },
];

/**
 * Financials → Document Printing — Selection Criteria.
 *
 * Picks the posted documents of one type to print. OK finds them and opens
 * the Document Printing list, where they are previewed, printed or e-mailed.
 * Fields that do not apply to the chosen type are disabled rather than
 * silently ignored.
 */
export const DocumentPrintingSelectionWindow: React.FC<DocumentPrintingSelectionWindowProps> = ({
  onClose,
  onFocus,
  windowState,
  onUpdateState,
}) => {
  const [error, setError] = useState('');

  return (
    <ClassicWindow
      title="Document Printing - Selection Criteria"
      icon={<Printer className="w-3.5 h-3.5 text-gray-600" />}
      windowState={windowState}
      onUpdateState={onUpdateState}
      onFocus={onFocus}
      onClose={onClose}
      minWidth={560}
      minHeight={470}
      footer={
        <>
          <span className="flex items-center">
            <StatusNote error={error} />
          </span>
          <span />
        </>
      }
    >
      <DocumentPrintingSelection
        typeOptions={TYPE_OPTIONS}
        defaultType="outgoing_payment"
        printingApi={documentPrintingApi}
        lookupsKey="document-printing-lookups"
        zOrder={{ anchor: windowState }}
        onClose={onClose}
        onError={setError}
      />
    </ClassicWindow>
  );
};

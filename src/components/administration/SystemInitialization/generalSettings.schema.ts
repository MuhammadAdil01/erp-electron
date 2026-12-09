/**
 * The General Settings window, described rather than drawn.
 *
 * Each control has a key, a type and a default in exactly one place, so
 * binding, loading, validating and saving are written once and no control can
 * be added without also being persisted.
 *
 * Only settings that some code actually reads are shown. A setting whose
 * reader arrives with a later stage carries that stage number and stays hidden
 * until then; the stage that connects it removes the number. A hidden setting
 * keeps whatever value the company saved earlier. Settings that only made sense
 * inside SAP, or that another window now owns, are not listed at all.
 *
 * `group` maps a tab onto a backend settings group. The backend stores settings
 * as (group, key) → JSON and merges on write, so a tab saving its own keys
 * cannot clobber another tab's. The `security` and `server_print` groups have
 * their own windows and the generic settings endpoint refuses to write them.
 */

export type FieldType = 'text' | 'number' | 'checkbox' | 'select' | 'radio' | 'color' | 'password';

export interface FieldSpec {
  key: string;
  label: string;
  type: FieldType;
  /** Value used when the company has never saved this key. */
  default: string | number | boolean;
  options?: { value: string; label: string }[];
  /** Only shown when this other key in the same group is truthy. */
  dependsOn?: string;
  min?: number;
  max?: number;
  placeholder?: string;
  hint?: string;
  /** Renders full-width instead of in the two-column grid. */
  wide?: boolean;
  /** The stage that connects this setting. Hidden until then. */
  stage?: number;
}

export interface SectionSpec {
  title: string;
  fields: FieldSpec[];
}

export interface TabSpec {
  key: string;
  label: string;
  /** Backend settings group this tab reads and writes. */
  group: string;
  sections: SectionSpec[];
}

const yesNo = (key: string, label: string, def = false, extra: Partial<FieldSpec> = {}): FieldSpec => ({
  key, label, type: 'checkbox', default: def, ...extra,
});

const text = (key: string, label: string, def = '', extra: Partial<FieldSpec> = {}): FieldSpec => ({
  key, label, type: 'text', default: def, ...extra,
});

const num = (key: string, label: string, def = 0, extra: Partial<FieldSpec> = {}): FieldSpec => ({
  key, label, type: 'number', default: def, ...extra,
});

const sel = (
  key: string, label: string, def: string, options: { value: string; label: string }[],
  extra: Partial<FieldSpec> = {},
): FieldSpec => ({ key, label, type: 'select', default: def, options, ...extra });

/** Tags every field of a section with the stage that connects it. */
const atStage = (stage: number, fields: FieldSpec[]): FieldSpec[] => fields.map((f) => ({ ...f, stage }));

/** Shared with User Defaults, which lets a group of users override the company format. */
export const DATE_FORMAT_OPTIONS: { value: string; label: string }[] = [
  { value: 'dd/MM/yyyy', label: 'DD/MM/YYYY (e.g. 14/10/2026)' },
  { value: 'MM/dd/yyyy', label: 'MM/DD/YYYY (e.g. 10/14/2026)' },
  { value: 'yyyy-MM-dd', label: 'YYYY-MM-DD (e.g. 2026-10-14)' },
  { value: 'dd.MM.yyyy', label: 'DD.MM.YYYY (e.g. 14.10.2026)' },
  { value: 'dd-MM-yyyy', label: 'DD-MM-YYYY (e.g. 14-10-2026)' },
  { value: 'yyyy/MM/dd', label: 'YYYY/MM/DD (e.g. 2026/10/14)' },
  { value: 'dd-MMM-yyyy', label: 'DD-MMM-YYYY (e.g. 14-Oct-2026)' },
  { value: 'MMMM dd, yyyy', label: 'Month DD, YYYY (e.g. October 14, 2026)' },
  { value: 'dd.MM.yy', label: 'DD.MM.YY (e.g. 14.10.26)' },
  { value: 'dd/MM/yy', label: 'DD/MM/YY (e.g. 14/10/26)' },
  { value: 'MM/dd/yy', label: 'MM/DD/YY (e.g. 10/14/26)' },
];

export const GENERAL_SETTINGS_TABS: TabSpec[] = [
  // ── BP ─────────────────────────────────────────────────────────────────────
  {
    key: 'BP',
    label: 'BP',
    group: 'bp',
    sections: [
      {
        title: 'Customer Activity Restrictions',
        fields: atStage(6, [
          yesNo('creditLimitCheck', 'Credit Limit', true),
          yesNo('commitmentLimitCheck', 'Commitment Limit'),
          yesNo('considerDeliveriesBalance', 'Consider Deliveries Balance'),
          yesNo('restrictArInvoice', 'A/R Invoice'),
          yesNo('restrictDelivery', 'Delivery'),
          yesNo('restrictSalesOrder', 'Sales Order'),
          yesNo('restrictPickList', 'Pick List'),
        ]),
      },
      {
        title: 'Set Commission By',
        fields: atStage(6, [
          yesNo('commissionBySalesEmployees', 'Sales Employees'),
          yesNo('commissionByItems', 'Items'),
          yesNo('commissionByCustomers', 'Customers'),
        ]),
      },
      {
        title: 'Approval Process',
        fields: atStage(5, [
          yesNo('enableApprovalProcess', 'Enable Approval Process', true),
          yesNo('enableUpdatingGeneratedDocument', 'Enable Updating the Document Generated', true, { dependsOn: 'enableApprovalProcess' }),
          yesNo('enableOriginatorUpdateDraft', 'Enable Originator to Update the Draft', false, { dependsOn: 'enableApprovalProcess' }),
          yesNo('enableAuthorizerUpdateDocument', 'Enable Authorizer to Update Document', false, { dependsOn: 'enableApprovalProcess' }),
        ]),
      },
      {
        title: 'Payment Defaults',
        fields: [
          ...atStage(3, [
            text('defaultPaymentMethodCustomer', 'Default Payment Method for Customer'),
            text('defaultPaymentMethodVendor', 'Default Payment Method for Vendor'),
          ]),
          sel('submitCreditVouchers', 'Submit Credit Vouchers', 'automatically', [
            { value: 'automatically', label: 'Automatically' },
            { value: 'manually', label: 'Manually' },
          ], { stage: 8 }),
          ...atStage(3, [
            text('defaultDunningTermCustomer', 'Default Dunning Term for Customer'),
            text('defaultPaymentTermCustomer', 'Default Payment Term for Customer', 'Cash Basis'),
            text('defaultPaymentTermVendor', 'Default Payment Term for Vendor', 'Cash Basis'),
            yesNo('applyBpFieldChangesToNew', 'Apply Changes in BP Fields to New'),
          ]),
        ],
      },
      {
        title: 'Display',
        fields: [
          yesNo('useShippedGoodsAccount', 'Use Shipped Goods Account for Customer', false, { stage: 6 }),
          yesNo('displayInactiveBpInReports', 'Display Inactive Business Partners in Reports', true, { stage: 3 }),
          yesNo('displayInactiveBpInDocuments', 'Display Inactive Business Partners in Marketing Documents', true, { stage: 5 }),
          yesNo('displayInactiveContactsInBpMaster', 'Display Inactive Contact Persons in Business Partner Master Data', true, { stage: 3 }),
          yesNo('allowUpdatingAddressId', 'Allow Updating Address ID', true, { stage: 3 }),
          yesNo('setDefaultPriceListInGeneralSettings', 'Set Default Price List in General Settings Instead of BP', false, { stage: 4 }),
        ],
      },
    ],
  },

  // ── Budget ─────────────────────────────────────────────────────────────────
  {
    key: 'Budget',
    label: 'Budget',
    group: 'budget',
    sections: [
      {
        title: 'Budget Initialization',
        fields: [
          yesNo('budgetInitialization', 'Budget Initialization'),
          sel('blockDeviationFromBudget', 'For a Document that Deviates from the Budget', 'warning', [
            { value: 'block', label: 'Block Deviation from Budget' },
            { value: 'warning', label: 'Warning' },
            { value: 'off', label: 'Without Warning' },
          ], { dependsOn: 'budgetInitialization' }),
          sel('calculateBudgetOn', 'Calculate Budget On', 'annual', [
            { value: 'annual', label: 'For Annual Budget' },
            { value: 'monthly', label: 'For Monthly Budget' },
          ], { dependsOn: 'budgetInitialization', stage: 2 }),
          num('budgetPercentageDeviation', 'Permitted Deviation (%)', 0, { min: 0, max: 100, stage: 2 }),
        ],
      },
      {
        title: 'Budget Applies To',
        fields: [
          ...atStage(5, [
            yesNo('budgetOnPurchaseRequest', 'Purchase Request'),
            yesNo('budgetOnPurchaseOrders', 'Purchase Orders'),
            yesNo('budgetOnGoodsReceiptPo', 'Goods Receipt POs'),
          ]),
          yesNo('budgetOnAccounting', 'Accounting', false, { stage: 2 }),
        ],
      },
    ],
  },

  // ── Services ───────────────────────────────────────────────────────────────
  {
    key: 'Services',
    label: 'Services',
    group: 'services',
    sections: [
      {
        title: 'At the Beginning of Each Session',
        fields: [
          yesNo('openExchangeRatesTable', 'Open Exchange Rates Table', true, { stage: 2 }),
          yesNo('displayRecurringPostings', 'Display Recurring Postings on Execution', true, { stage: 2 }),
          yesNo('displayRecurringTransactions', 'Display Recurring Transactions on Execution', false, { stage: 5 }),
          yesNo('alertActivitiesToday', 'Send Alert for Activities Scheduled for Today', true, { stage: 7 }),
          ...atStage(8, [
            yesNo('openCreditVoucherRefUpdate', 'Open Window for Credit Voucher Ref. Update'),
            yesNo('openPostdatedChecksWindow', 'Open Postdated Checks Window'),
            yesNo('openPostdatedCreditVouchers', 'Open Postdated Credit Vouchers Window'),
          ]),
        ],
      },
    ],
  },

  // ── Display ────────────────────────────────────────────────────────────────
  {
    key: 'Display',
    label: 'Display',
    group: 'display',
    sections: [
      {
        title: 'Regional',
        fields: [
          ...atStage(4, [
            text('defaultLengthUom', 'Default Length UoM'),
            text('defaultWeightUom', 'Default Weight UoM'),
          ]),
          sel('timeFormat', 'Time Format', '24H', [
            { value: '24H', label: '24 Hour' },
            { value: '12H', label: '12 Hour (AM/PM)' },
          ], { stage: 2 }),
          sel('dateFormat', 'Date Format', 'dd/MM/yyyy', DATE_FORMAT_OPTIONS),
          ...atStage(3, [
            num('rowsInChooseFromList', 'No. of Rows in Choose From List', 20, { min: 1, max: 200 }),
            yesNo('enableSuggest', 'Enable Suggest'),
            yesNo('enableCaseSensitiveSearch', 'Enable Case Sensitive Search'),
          ]),
        ],
      },
      {
        title: 'Decimal Places (0..6)',
        fields: atStage(2, [
          num('decimalsAmounts', 'Amounts', 2, { min: 0, max: 6 }),
          num('decimalsPrices', 'Prices', 2, { min: 0, max: 6 }),
          num('decimalsRates', 'Rates', 6, { min: 0, max: 6 }),
          num('decimalsQuantities', 'Quantities', 3, { min: 0, max: 6 }),
          num('decimalsPercent', 'Percent', 2, { min: 0, max: 6 }),
          num('decimalsUnits', 'Units', 3, { min: 0, max: 6 }),
        ]),
      },
      {
        title: 'Separators & Currency',
        fields: [
          ...atStage(2, [
            text('decimalSeparator', 'Decimal Separator', '.'),
            text('thousandsSeparator', 'Thousands Sep.', ','),
            yesNo('displayCurrencySymbol', 'Display Currency Symbol', true),
            yesNo('displayCurrencyOnRight', 'Display Currency on the Right'),
            sel('exchangeRatePosting', 'Exchange Rate Posting', 'direct', [
              { value: 'direct', label: 'Direct' },
              { value: 'indirect', label: 'Indirect' },
            ]),
          ]),
          ...atStage(5, [
            yesNo('showDiscountColumn', 'Show Discount Column', true),
            yesNo('hidePriceZero', 'Hide Zero Prices'),
          ]),
        ],
      },
    ],
  },

  // ── Path ───────────────────────────────────────────────────────────────────
  {
    key: 'Path',
    label: 'Path',
    group: 'path',
    sections: [
      {
        title: 'Attachments',
        fields: [
          yesNo('blockExecutableAttachments', 'Block Executable Attachments', true, {
            stage: 5,
            hint: 'Rejects .exe/.bat/.scr uploads. Leaving this off lets a user attach a runnable file that another user may open.',
          }),
        ],
      },
    ],
  },

  // ── Inventory ──────────────────────────────────────────────────────────────
  {
    key: 'Inventory',
    label: 'Inventory',
    group: 'inventory',
    sections: [
      {
        title: 'Items',
        fields: atStage(4, [
          text('defaultWarehouse', 'Default Warehouse'),
          sel('setGlAccountsBy', 'Set G/L Accounts By', 'warehouse', [
            { value: 'warehouse', label: 'Warehouse' },
            { value: 'itemGroup', label: 'Item Group' },
            { value: 'itemLevel', label: 'Item Level' },
          ]),
          sel('manageItemsBy', 'Manage Items By', 'warehouse', [
            { value: 'warehouse', label: 'Warehouse' },
            { value: 'company', label: 'Company' },
          ]),
          yesNo('allowNegativeStock', 'Allow Negative Stock', false, {
            hint: 'Allowing negative stock lets a release post against inventory that is not there; the shortfall surfaces later as an unexplained valuation gap.',
          }),
          yesNo('autoAddAllWarehouses', 'Auto. Add All Warehouses to New and Existing Items', true),
          yesNo('autoAddAllUomGroups', 'Auto. Add All UoM Group Definitions to Items'),
          yesNo('autoAddAllPackageDefs', 'Auto. Add All Package Definitions to Items'),
          yesNo('duplicateBarCodes', 'Duplicate Bar Codes While Duplicating Items'),
          yesNo('displayInactiveItemsInReports', 'Display Inactive Items In Reports', true),
          yesNo('displayInactiveItemsInDocuments', 'Display Inactive Items In Marketing Documents'),
        ]),
      },
      {
        title: 'Serial and Batches',
        fields: [
          ...atStage(4, [
            sel('serialManagementMethod', 'Management Method', 'onRelease', [
              { value: 'onRelease', label: 'On Every Transaction' },
              { value: 'onEveryTransaction', label: 'On Release Only' },
            ]),
            sel('uniqueSerialNumbersBy', 'Unique Serial Numbers By', 'serialNumber', [
              { value: 'serialNumber', label: 'Serial Number' },
              { value: 'mfrSerialNumber', label: 'Mfr. Serial Number' },
              { value: 'lotNumber', label: 'Lot Number' },
            ]),
            sel('displayBatchQuantitiesBy', 'Display Batch Quantities By', 'all', [
              { value: 'all', label: 'All Warehouses' },
              { value: 'selected', label: 'Selected Warehouse' },
            ]),
            sel('documentRowUom', 'Document Row UoM', 'inventory', [
              { value: 'inventory', label: 'Inventory UoM' },
              { value: 'sales', label: 'Sales UoM' },
            ]),
          ]),
          yesNo('autoCreateEquipmentCard', 'Auto. Create Equipment Card', false, { stage: 12 }),
          ...atStage(4, [
            text('basicBatchStatus', 'Basic Setting for Batch Status', 'Released'),
            yesNo('blockMultipleReceiptsSameBatch', 'Block Multiple Receipts for Same Batch'),
          ]),
        ],
      },
      {
        title: 'Planning & Reports',
        fields: [
          ...atStage(11, [
            sel('consumptionMethod', 'Consumption Method', 'backward', [
              { value: 'backward', label: 'Backward' },
              { value: 'forward', label: 'Forward' },
            ]),
            num('consumeDaysBackward', 'Days Backward', 0, { min: 0, max: 999 }),
            num('consumeDaysForward', 'Days Forward', 0, { min: 0, max: 999 }),
          ]),
          sel('valuationReportStyle', 'Valuation Report', 'enhanced', [
            { value: 'classic', label: 'Classic, Excluding Item Master Valuation' },
            { value: 'enhanced', label: 'Enhanced, Including All Valuation Methods' },
          ], { stage: 4 }),
        ],
      },
    ],
  },

  // ── Cash Flow ──────────────────────────────────────────────────────────────
  {
    key: 'Cash Flow',
    label: 'Cash Flow',
    group: 'cash_flow',
    sections: [
      {
        title: 'Cash Flow',
        fields: atStage(2, [
          yesNo('enableCashFlow', 'Enable Cash Flow'),
          sel('cashFlowRelevancy', 'Cash Flow Line Item Assignment', 'optional', [
            { value: 'mandatory', label: 'Mandatory' },
            { value: 'optional', label: 'Optional' },
          ], { dependsOn: 'enableCashFlow' }),
          text('defaultCashFlowIncoming', 'Default Line Item — Incoming Payment'),
          text('defaultCashFlowOutgoing', 'Default Line Item — Outgoing Payment'),
          sel('cashFlowMissingItemBehaviour', 'When a Line Item Is Missing', 'warning', [
            { value: 'ignore', label: 'Ignore Without Warning' },
            { value: 'warning', label: 'Warning Only' },
            { value: 'block', label: 'Block the Posting' },
          ]),
        ]),
      },
    ],
  },

  // ── Cockpit ────────────────────────────────────────────────────────────────
  {
    key: 'Cockpit',
    label: 'Cockpit',
    group: 'cockpit',
    sections: [
      {
        title: 'Cockpit',
        fields: [
          num('kpiRefreshSeconds', 'Refresh KPIs and Dashboards (Seconds)', 300, { min: 30, max: 86400 }),
        ],
      },
    ],
  },

  // ── Cost Accounting ────────────────────────────────────────────────────────
  {
    key: 'Cost Accounting',
    label: 'Cost Accounting',
    group: 'cost_accounting',
    sections: [
      {
        title: 'Dimensions',
        fields: atStage(2, [
          yesNo('useMultidimensions', 'Use Multidimensions'),
          sel('displayDistributionRules', 'Display Distribution Rules', 'unified', [
            { value: 'unified', label: 'In a Unified Column' },
            { value: 'separate', label: 'In Separate Columns' },
          ], { dependsOn: 'useMultidimensions' }),
          sel('missingRuleBehaviour', 'Line Without a Distribution Rule or Project', 'warning', [
            { value: 'ignore', label: 'Post Without Warning' },
            { value: 'warning', label: 'Warn and Allow' },
            { value: 'block', label: 'Block the Posting' },
          ], {
            wide: true,
            hint: 'Applies when the G/L account is set up for cost accounting.',
          }),
        ]),
      },
      {
        title: 'Cost Accounting Adjustment',
        fields: atStage(2, [
          text('adjustmentDefaultSeries', 'Default Series'),
          text('adjustmentDefaultAccount', 'Default G/L Account'),
        ]),
      },
    ],
  },

  // ── Pricing ────────────────────────────────────────────────────────────────
  {
    key: 'Pricing',
    label: 'Pricing',
    group: 'pricing',
    sections: [
      {
        title: 'Pricing',
        fields: [
          ...atStage(4, [
            text('baseCurrencyForPriceLists', 'Base Currency for Price Lists', 'USD'),
            yesNo('updatePricesGlobally', 'Update Prices Globally'),
            yesNo('displayZeroPriceInactiveList', 'Display Zero Price if Source Is an Inactive Price List'),
          ]),
          ...atStage(5, [
            yesNo('allowManualPriceOverride', 'Allow Manual Price Override', true),
            num('maxDiscountPercent', 'Maximum Discount (%)', 100, { min: 0, max: 100 }),
          ]),
        ],
      },
    ],
  },

  // ── QR Codes ───────────────────────────────────────────────────────────────
  {
    key: 'QR Codes',
    label: 'QR Codes',
    group: 'qr_codes',
    sections: [
      {
        title: 'QR Codes',
        fields: atStage(5, [
          yesNo('enableQrCodes', 'Enable QR Codes on Documents'),
          sel('qrCodeContent', 'QR Code Content', 'documentNumber', [
            { value: 'documentNumber', label: 'Document Number' },
            { value: 'documentUrl', label: 'Document URL' },
            { value: 'custom', label: 'Custom Expression' },
          ], { dependsOn: 'enableQrCodes' }),
          text('qrCodeCustomExpression', 'Custom Expression', '', {
            wide: true, dependsOn: 'enableQrCodes',
          }),
          num('qrCodeSizePx', 'QR Code Size (px)', 120, { min: 40, max: 600 }),
        ]),
      },
    ],
  },
];

/**
 * The tabs as the window shows them: later-stage settings left out, and any
 * section or tab left empty by that dropped.
 */
export function visibleTabs(tabs: TabSpec[] = GENERAL_SETTINGS_TABS): TabSpec[] {
  return tabs
    .map((tab) => ({
      ...tab,
      sections: tab.sections
        .map((section) => ({ ...section, fields: section.fields.filter((f) => f.stage === undefined) }))
        .filter((section) => section.fields.length > 0),
    }))
    .filter((tab) => tab.sections.length > 0);
}

/** Every default for a tab's group, used to seed the form before load. */
export function defaultsFor(tab: TabSpec): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const section of tab.sections) {
    for (const field of section.fields) out[field.key] = field.default;
  }
  return out;
}

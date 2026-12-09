import api from '../lib/axios';
import { createCrudApi, type Auditable, type CodedRef, type ListParams } from './crud';

// ─── ENUMS (mirror the Prisma enums) ──────────────────────────────────────────
export type AccountType = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE';
export type AccountSubtype =
  | 'CASH' | 'BANK' | 'ACCOUNTS_RECEIVABLE' | 'ACCOUNTS_PAYABLE' | 'INVENTORY'
  | 'FIXED_ASSET' | 'CURRENT_LIABILITY' | 'LONG_TERM_LIABILITY' | 'TAX_PAYABLE'
  | 'TAX_RECOVERABLE' | 'SHARE_CAPITAL' | 'RETAINED_EARNINGS' | 'REVENUE'
  | 'COST_OF_GOODS_SOLD' | 'OPERATING_EXPENSE' | 'OTHER_INCOME' | 'OTHER_EXPENSE';
export type PeriodStatus = 'OPEN' | 'CLOSING' | 'CLOSED' | 'LOCKED';
export type SubPeriodType = 'YEAR' | 'MONTHS' | 'QUARTERS' | 'DAYS';
export type JournalStatus = 'DRAFT' | 'POSTED' | 'REVERSED';
export type PostingArea = 'general' | 'sales' | 'purchasing' | 'inventory';
export type TaxCodeType = 'SALES' | 'PURCHASE' | 'WITHHOLDING';
export type DepreciationMethod =
  | 'STRAIGHT_LINE' | 'DECLINING_BALANCE' | 'SUM_OF_YEARS' | 'IMMEDIATE' | 'NONE';

// ─── CHART OF ACCOUNTS ────────────────────────────────────────────────────────
export interface Account extends Auditable {
  code: string;
  name: string;
  type: AccountType;
  subtype?: AccountSubtype | null;
  parentId?: string | null;
  parent?: { id: string; code: string; name: string } | null;
  currency: string;
  isTitle: boolean;
  isControl: boolean;
  isActive: boolean;
  level: number;
  description?: string | null;
  cashFlowLineItemId?: string | null;
  _count?: { children: number; lines: number };
}

export interface AccountNode {
  id: string;
  code: string;
  name: string;
  type: AccountType;
  isTitle: boolean;
  isControl: boolean;
  isActive: boolean;
  level: number;
  children: AccountNode[];
}

export interface AccountBalance {
  accountId: string;
  debit: string;
  credit: string;
  balance: string;
}

const accountsBase = createCrudApi<Account>('/financials/accounts');
export const accountsApi = {
  ...accountsBase,
  tree: (params?: { type?: AccountType; includeInactive?: boolean }) =>
    api.get<AccountNode[]>('/financials/accounts/tree', { params }).then((r) => r.data),
  balances: (params?: { from?: string; to?: string; includeUnposted?: boolean }) =>
    api.get<AccountBalance[]>('/financials/accounts/balances', { params }).then((r) => r.data),
  getNextCode: (params?: { parentId?: string; type?: AccountType }) =>
    api.get<{ code: string; level: number; parentCode?: string; parentName?: string }>(
      '/financials/accounts/next-code',
      { params },
    ).then((r) => r.data),
};

export interface CoaDrawerConfig {
  type: AccountType;
  code: string;
  label: string;
  visible: boolean;
  order: number;
}

export const coaDrawersApi = {
  get: () => api.get<CoaDrawerConfig[]>('/financials/coa-drawers').then((r) => r.data),
  set: (drawers: CoaDrawerConfig[]) =>
    api.put<CoaDrawerConfig[]>('/financials/coa-drawers', { drawers }).then((r) => r.data),
};

// ─── POSTING PERIODS ──────────────────────────────────────────────────────────
export interface PostingPeriod extends Auditable {
  name: string;
  displayName?: string | null;
  parentId?: string | null;
  fiscalYear?: number | null;
  subPeriodType: SubPeriodType;
  startDate: string;
  endDate: string;
  activeFrom?: string | null;
  activeTo?: string | null;
  dueDateFrom?: string | null;
  dueDateTo?: string | null;
  status: PeriodStatus;
  salesStatus: PeriodStatus;
  purchasingStatus: PeriodStatus;
  generalStatus: PeriodStatus;
  inventoryStatus: PeriodStatus;
  closedAt?: string | null;
  children?: PostingPeriod[];
  _count?: { children: number; journals: number };
}

const periodsBase = createCrudApi<PostingPeriod>('/financials/posting-periods');
export const postingPeriodsApi = {
  ...periodsBase,
  generate: (payload: {
    fiscalYear: number;
    subPeriodType: SubPeriodType;
    startMonth?: number;
    displayName?: string;
  }) => api.post<PostingPeriod>('/financials/posting-periods/generate', payload).then((r) => r.data),

  resolve: (date: string, area: PostingArea = 'general') =>
    api.get<PostingPeriod>('/financials/posting-periods/resolve', { params: { date, area } })
      .then((r) => r.data),

  setStatus: (id: string, status: PeriodStatus, area?: PostingArea) =>
    api.put<PostingPeriod>(`/financials/posting-periods/${id}/status`, { status, area })
      .then((r) => r.data),
};

// ─── JOURNAL ENTRIES ──────────────────────────────────────────────────────────
export interface JournalLine {
  id?: string;
  accountId: string;
  account?: { id: string; code: string; name: string; type: AccountType };
  debit: number | string;
  credit: number | string;
  description?: string | null;
  bpId?: string | null;
  bp?: { id: string; cardCode: string; cardName: string } | null;
  costCenterId?: string | null;
  distributionRuleId?: string | null;
  projectId?: string | null;
  taxCodeId?: string | null;
  taxAmount?: number | string | null;
  dueDate?: string | null;
  ref1?: string | null;
  ref2?: string | null;
  ref3?: string | null;
  ordering?: number;
}

export interface JournalEntry extends Auditable {
  number: string;
  periodId: string;
  period?: { id: string; name: string; status: PeriodStatus };
  date: string;
  docDate?: string | null;
  dueDate?: string | null;
  description?: string | null;
  reference?: string | null;
  status: JournalStatus;
  currency: string;
  totalDebit: string;
  totalCredit: string;
  source?: string | null;
  seriesId?: string | null;
  transactionCodeId?: string | null;
  projectId?: string | null;
  indicator?: string | null;
  ref1?: string | null;
  ref2?: string | null;
  ref3?: string | null;
  isAdjustment: boolean;
  templateId?: string | null;
  template?: { id: string; code: string; description: string } | null;
  postedAt?: string | null;
  reversalOf?: { id: string; number: string } | null;
  reversal?: { id: string; number: string } | null;
  lines: JournalLine[];
}

export interface CreateJournalEntryPayload {
  date: string;
  docDate?: string;
  dueDate?: string;
  seriesId?: string;
  description?: string;
  reference?: string;
  currency?: string;
  transactionCodeId?: string;
  projectId?: string;
  templateId?: string;
  indicator?: string;
  ref1?: string;
  ref2?: string;
  ref3?: string;
  isAdjustment?: boolean;
  autoReverseDate?: string;
  lines: Omit<JournalLine, 'id' | 'account' | 'bp'>[];
  /** Post immediately rather than saving a draft. */
  post?: boolean;
}

export interface JournalListParams extends ListParams {
  status?: JournalStatus;
  periodId?: string;
  source?: string;
  from?: string;
  to?: string;
  minAmount?: number;
  maxAmount?: number;
}

export const journalEntriesApi = {
  getAll: (params?: JournalListParams) =>
    api.get<JournalEntry[]>('/financials/journal-entries', { params }).then((r) => r.data),
  getOne: (id: string) =>
    api.get<JournalEntry>(`/financials/journal-entries/${id}`).then((r) => r.data),
  create: (payload: CreateJournalEntryPayload) =>
    api.post<JournalEntry>('/financials/journal-entries', payload).then((r) => r.data),
  update: (id: string, payload: Partial<CreateJournalEntryPayload>) =>
    api.put<JournalEntry>(`/financials/journal-entries/${id}`, payload).then((r) => r.data),
  post: (id: string) =>
    api.post<JournalEntry>(`/financials/journal-entries/${id}/post`).then((r) => r.data),
  reverse: (id: string, payload: { date?: string; reason?: string } = {}) =>
    api.post<JournalEntry>(`/financials/journal-entries/${id}/reverse`, payload).then((r) => r.data),
  remove: (id: string) =>
    api.delete<{ id: string; message: string }>(`/financials/journal-entries/${id}`)
      .then((r) => r.data),
};

// ─── SETUP CATALOGS ───────────────────────────────────────────────────────────
export interface Currency extends Auditable {
  code: string; name: string; intlDescription?: string | null;
  hundredthName?: string | null; decimals: number; rounding?: string | null; isActive: boolean;
}
/** The company's base currency: whether it is in the master, and whether it may still change. */
export interface BaseCurrency { code: string | null; inMaster: boolean; postedEntries: number; canChange: boolean }

const currenciesBase = createCrudApi<Currency>('/financials/currencies');
export const currenciesApi = {
  ...currenciesBase,
  base: () => api.get<BaseCurrency>('/financials/currencies/base').then((r) => r.data),
  /** Refused (409) once the company has posted anything. */
  makeBase: (id: string) => api.post<BaseCurrency>(`/financials/currencies/${id}/make-base`, {}).then((r) => r.data),
};

export interface ExchangeRate extends Auditable {
  baseCurrency: string; targetCurrency: string; rate: string; date: string; source?: string | null;
}
const ratesBase = createCrudApi<ExchangeRate>('/financials/exchange-rates');
export const exchangeRatesApi = {
  ...ratesBase,
  resolve: (target: string, date?: string, base = 'USD') =>
    api.get<{ base: string; target: string; date: string | null; rate: string }>(
      '/financials/exchange-rates/resolve', { params: { target, date, base } },
    ).then((r) => r.data),
  bulk: (rates: { baseCurrency?: string; targetCurrency: string; rate: number; date: string; source?: string }[]) =>
    api.post<{ upserted: number; rates: ExchangeRate[] }>(
      '/financials/exchange-rates/bulk', { rates },
    ).then((r) => r.data),

  /** One month shaped as the Exchange Rates grid draws it: a row per day. */
  grid: (year: number, month: number, base = 'USD') =>
    api.get<ExchangeRateGrid>('/financials/exchange-rates/grid', {
      params: { year, month, base },
    }).then((r) => r.data),

  /** Clears one quote — "no rate today" is not the same as a rate of zero. */
  clearCell: (target: string, date: string, base = 'USD') =>
    api.delete<{ removed: number; targetCurrency: string; date: string }>(
      '/financials/exchange-rates/cell', { params: { target, date, base } },
    ).then((r) => r.data),
};

export interface ExchangeRateGridCell {
  id: string;
  rate: string;
  source: string | null;
}

export interface ExchangeRateGrid {
  year: number;
  month: number;
  baseCurrency: string;
  currencies: { code: string; name: string; decimals: number }[];
  days: {
    day: number;
    date: string;
    cells: Record<string, ExchangeRateGridCell | null>;
  }[];
}

export interface PaymentTerms extends Auditable {
  code: string; name: string; netDays: number;
  discountDays?: number | null; discountPercent?: string | null; isActive: boolean;
}
export const paymentTermsApi = createCrudApi<PaymentTerms>('/financials/payment-terms');

export interface FinanceProject extends Auditable {
  code: string; name: string; validFrom?: string | null; validTo?: string | null; isActive: boolean;
}
export const financeProjectsApi = createCrudApi<FinanceProject>('/financials/projects');

export interface TransactionCode extends Auditable {
  code: string; description: string; isActive: boolean;
}
export const transactionCodesApi = createCrudApi<TransactionCode>('/financials/transaction-codes');

export interface TaxCode extends Auditable {
  code: string; name: string; type: TaxCodeType; rate: string;
  accountId?: string | null; account?: CodedRef | null; isActive: boolean;
}
export const taxCodesApi = createCrudApi<TaxCode>('/financials/tax-codes');

export interface CashFlowLineItem extends Auditable {
  code: string; name: string; parentId?: string | null; section?: string | null; isActive: boolean;
}
export const cashFlowLineItemsApi = createCrudApi<CashFlowLineItem>('/financials/cash-flow-line-items');

export interface Bank extends Auditable {
  code: string; name: string; swift?: string | null; country?: string | null; isActive: boolean;
}
export const banksApi = createCrudApi<Bank>('/financials/banks');

export interface HouseBankAccount extends Auditable {
  bankId: string; bank?: CodedRef; accountNo: string; accountName?: string | null;
  branch?: string | null; iban?: string | null; currency: string;
  glAccountId?: string | null; glAccount?: CodedRef | null; isDefault: boolean; isActive: boolean;
}
export const houseBankAccountsApi = createCrudApi<HouseBankAccount>('/financials/house-bank-accounts');

export interface PaymentMethod extends Auditable {
  code: string; description: string; direction: 'INCOMING' | 'OUTGOING';
  paymentMeans?: string | null; houseBankAccountId?: string | null; isActive: boolean;
}
export const paymentMethodsApi = createCrudApi<PaymentMethod>('/financials/payment-methods');

export interface DunningTerm extends Auditable {
  code: string; name: string; levels: unknown[]; isActive: boolean;
}
export const dunningTermsApi = createCrudApi<DunningTerm>('/financials/dunning-terms');

// ─── COST ACCOUNTING ──────────────────────────────────────────────────────────
export interface Dimension extends Auditable {
  dimensionNo: number; name: string; description?: string | null; isActive: boolean;
}
export const dimensionsApi = createCrudApi<Dimension>('/financials/dimensions');

export interface CostCenter extends Auditable {
  dimensionId: string; dimension?: { id: string; dimensionNo: number; name: string };
  code: string; name: string; parentId?: string | null; parent?: CodedRef | null;
  effectiveFrom?: string | null; effectiveTo?: string | null; isActive: boolean;
}
export interface CostCenterNode {
  id: string; code: string; name: string; isActive: boolean; children: CostCenterNode[];
}
const costCentersBase = createCrudApi<CostCenter>('/financials/cost-centers');
export const costCentersApi = {
  ...costCentersBase,
  hierarchy: (dimensionId?: string) =>
    api.get<CostCenterNode[]>('/financials/cost-centers/hierarchy', { params: { dimensionId } })
      .then((r) => r.data),
};

export interface DistributionRuleLine {
  id?: string; costCenterId: string; costCenter?: CodedRef; ratio: string | number;
}
export interface DistributionRule extends Auditable {
  dimensionId: string; code: string; name: string; totalRatio: string;
  effectiveFrom?: string | null; effectiveTo?: string | null; isActive: boolean;
  lines: DistributionRuleLine[];
}
const rulesBase = createCrudApi<DistributionRule>('/financials/distribution-rules');
export const distributionRulesApi = {
  ...rulesBase,
  split: (id: string, amount: number) =>
    api.get<{ costCenterId: string; amount: string }[]>(
      `/financials/distribution-rules/${id}/split`, { params: { amount } },
    ).then((r) => r.data),
};

// ─── POSTING & RECURRING ──────────────────────────────────────────────────────
export interface PostingTemplateLine {
  id?: string; accountId: string; account?: CodedRef;
  description?: string | null; percentage: number | string; side: 'debit' | 'credit'; ordering?: number;
}
export interface PostingTemplate extends Auditable {
  code: string; description: string; isActive: boolean; lines: PostingTemplateLine[];
}
export interface PostingTemplatePayload {
  code: string; description: string; isActive?: boolean;
  lines: { accountId: string; description?: string; percentage: number; side: 'debit' | 'credit'; ordering?: number }[];
}
/** A template spread over one amount: journal-entry lines to review before posting. */
export interface AppliedPostingTemplate {
  templateId: string; code: string; description: string; amount: string;
  lines: {
    accountId: string; account?: CodedRef; description?: string | null;
    percentage: string; side: 'debit' | 'credit'; debit: string; credit: string;
  }[];
}
const postingTemplatesBase = createCrudApi<PostingTemplate, PostingTemplatePayload>('/financials/posting-templates');
export const postingTemplatesApi = {
  ...postingTemplatesBase,
  apply: (id: string, amount: number) =>
    api.get<AppliedPostingTemplate>(`/financials/posting-templates/${id}/apply`, { params: { amount } })
      .then((r) => r.data),
};

export interface RecurringPostingLine {
  id?: string; accountId: string; account?: CodedRef;
  debit: number | string; credit: number | string; description?: string | null; ordering?: number;
}
export interface RecurringPosting extends Auditable {
  code: string; description: string;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'SEMIANNUALLY' | 'ANNUALLY' | 'ONE_TIME';
  nextExecution: string; validUntil?: string | null; executionCount: number;
  maxExecutions?: number | null; currency: string; isActive: boolean;
  lastExecutedAt?: string | null;
  lines: RecurringPostingLine[];
}
export interface RecurringPostingPayload {
  code: string; description: string; frequency: RecurringPosting['frequency'];
  nextExecution: string; validUntil?: string | null; maxExecutions?: number | null;
  isActive?: boolean;
  lines: { accountId: string; debit?: number; credit?: number; description?: string; ordering?: number }[];
}
/** One executed instance: the journal entry it posted and the advanced schedule. */
export interface RecurringExecution {
  instance: number;
  journalEntry: { id: string; number: string; date: string; totalDebit: string };
  recurringPosting: RecurringPosting;
}
export interface RecurringPostedEntry {
  id: string; number: string; date: string; status: JournalEntry['status'];
  reference?: string | null; totalDebit: string;
  reversal?: { id: string; number: string } | null;
}
const recurringBase = createCrudApi<RecurringPosting, RecurringPostingPayload>('/financials/recurring-postings');
export const recurringPostingsApi = {
  ...recurringBase,
  due: (asOf?: string) =>
    api.get<RecurringPosting[]>('/financials/recurring-postings/due', { params: { asOf } })
      .then((r) => r.data),
  /** Posts the next instance as a journal entry and advances the schedule, atomically. */
  execute: (id: string, postingDate?: string) =>
    api.post<RecurringExecution>(`/financials/recurring-postings/${id}/execute`, { postingDate })
      .then((r) => r.data),
  /** Skips the next instance without posting it. */
  advance: (id: string) =>
    api.post<RecurringPosting>(`/financials/recurring-postings/${id}/advance`).then((r) => r.data),
  entries: (id: string) =>
    api.get<RecurringPostedEntry[]>(`/financials/recurring-postings/${id}/entries`).then((r) => r.data),
};

// ─── BUDGETS ──────────────────────────────────────────────────────────────────
export interface BudgetScenario extends Auditable {
  code: string; name: string; fiscalYear: number;
  basedOnScenarioId?: string | null; basedOn?: CodedRef | null;
  initialRatio: string; isActive: boolean;
}
const budgetScenariosBase = createCrudApi<BudgetScenario>('/financials/budget-scenarios');
export const budgetScenariosApi = {
  ...budgetScenariosBase,
  copy: (payload: { sourceScenarioId: string; code: string; name: string; fiscalYear: number; initialRatio?: number }) =>
    api.post<BudgetScenario>('/financials/budget-scenarios/copy', payload).then((r) => r.data),
};

export interface BudgetDistributionMethod extends Auditable {
  code: string; name: string; monthlyRatios: number[]; isActive: boolean;
}
export const budgetDistributionMethodsApi =
  createCrudApi<BudgetDistributionMethod>('/financials/budget-distribution-methods');

export interface BudgetLine extends Auditable {
  scenarioId: string; accountId: string; account?: CodedRef & { type?: string };
  costCenterId?: string | null; periodId?: string | null; distributionMethodId?: string | null;
  distributionMethod?: BudgetDistributionMethod | null;
  annualDebit: string; annualCredit: string;
  breakdown?: { month: number; ratio: number; debit: string; credit: string }[] | null;
}
const budgetLinesBase = createCrudApi<BudgetLine>('/financials/budget-lines');
export const budgetLinesApi = {
  ...budgetLinesBase,
  byScenario: (scenarioId: string) =>
    api.get<BudgetLine[]>(`/financials/budget-lines/by-scenario/${scenarioId}`).then((r) => r.data),
  bulkSave: (payload: {
    scenarioId: string;
    lines: Array<{
      accountId: string;
      annualDebit?: number;
      annualCredit?: number;
      distributionMethodId?: string;
      costCenterId?: string;
    }>;
  }) => api.post<BudgetLine[]>('/financials/budget-lines/bulk', payload).then((r) => r.data),
  versusActual: (scenarioId: string) =>
    api.get<{
      scenario: { id: string; code: string; name: string; fiscalYear: number };
      rows: {
        account: CodedRef; budget: string; actual: string;
        variance: string; variancePercent: string | null;
      }[];
    }>(`/financials/budget-lines/versus-actual/${scenarioId}`).then((r) => r.data),
};

// ─── G/L ACCOUNT DETERMINATION ────────────────────────────────────────────────
export type DeterminationArea = 'SALES' | 'PURCHASING' | 'GENERAL' | 'INVENTORY' | 'PAYROLL' | 'PRODUCTION' | 'PROJECTS' | 'SERVICE';
export interface AccountDetermination {
  id: string; area: DeterminationArea; key: string;
  accountId: string; account?: CodedRef & { type: AccountType };
}
export const accountDeterminationApi = {
  list: (area?: DeterminationArea) =>
    api.get<AccountDetermination[]>('/financials/account-determination', { params: { area } })
      .then((r) => r.data),
  set: (payload: { area: DeterminationArea; key: string; accountId: string }) =>
    api.post<AccountDetermination>('/financials/account-determination', payload).then((r) => r.data),
  remove: (id: string) =>
    api.delete<{ id: string; message: string }>(`/financials/account-determination/${id}`)
      .then((r) => r.data),
};

// Fixed assets (Asset Master Data, Capitalization, setup) live in fixed-assets.api.ts.

// ─── REPORTS ──────────────────────────────────────────────────────────────────
export interface ReportRangeParams {
  from?: string;
  to?: string;
  includeUnposted?: boolean;
  includeZeroBalances?: boolean;
}

export interface TrialBalanceRow {
  accountId: string; code: string; name: string; type: AccountType;
  opening: string; debit: string; credit: string; closing: string;
}

export interface ReportNode {
  id: string; code: string; name: string; type: AccountType;
  isTitle: boolean; level: number; amount: string; children: ReportNode[];
}

export const financialReportsApi = {
  trialBalance: (params?: ReportRangeParams) =>
    api.get<{
      range: { from: string | null; to: string | null; includeUnposted: boolean };
      rows: TrialBalanceRow[];
      totals: { debit: string; credit: string; difference: string; balanced: boolean };
    }>('/financials/reports/trial-balance', { params }).then((r) => r.data),

  profitAndLoss: (params?: ReportRangeParams) =>
    api.get<{
      range: { from: string | null; to: string | null };
      income: { sections: ReportNode[]; total: string };
      expenses: { sections: ReportNode[]; total: string };
      grossProfit: string; netProfit: string; netProfitIsLoss: boolean;
    }>('/financials/reports/profit-and-loss', { params }).then((r) => r.data),

  balanceSheet: (params?: { asOf?: string; includeUnposted?: boolean }) =>
    api.get<{
      asOf: string;
      assets: { sections: ReportNode[]; total: string };
      liabilities: { sections: ReportNode[]; total: string };
      equity: { sections: ReportNode[]; currentYearResult: string; total: string };
      totals: { assets: string; liabilitiesAndEquity: string; difference: string; balanced: boolean };
    }>('/financials/reports/balance-sheet', { params }).then((r) => r.data),

  generalLedger: (params?: ReportRangeParams & { accountIds?: string; bpId?: string }) =>
    api.get<{
      range: { from: string | null; to: string | null };
      accounts: {
        account: { id: string; code: string; name: string; type: AccountType };
        opening: string; debit: string; credit: string; closing: string;
        rows: {
          lineId: string; entryId: string; number: string; date: string; status: JournalStatus;
          description: string | null; reference: string | null;
          businessPartner: { id: string; cardCode: string; cardName: string } | null;
          debit: string; credit: string; runningBalance: string;
        }[];
      }[];
    }>('/financials/reports/general-ledger', { params }).then((r) => r.data),

  aging: (kind: 'receivables' | 'payables', asOf?: string) =>
    api.get<{
      kind: string; asOf: string; bucketLabels: string[];
      rows: {
        partner: { id: string; cardCode: string; cardName: string };
        buckets: Record<string, string>; total: string;
      }[];
      totals: Record<string, string>;
    }>(`/financials/reports/aging/${kind}`, { params: { asOf } }).then((r) => r.data),

  documentJournal: (params?: ReportRangeParams) =>
    api.get<{
      range: { from: string | null; to: string | null };
      count: number;
      entries: {
        id: string; number: string; date: string; period: string; status: JournalStatus;
        source: string | null; description: string | null; reference: string | null;
        totalDebit: string; totalCredit: string;
        lines: {
          accountCode: string; accountName: string; description: string | null;
          debit: string; credit: string;
        }[];
      }[];
    }>('/financials/reports/document-journal', { params }).then((r) => r.data),
};

// ─── DOCUMENT PRINTING ────────────────────────────────────────────────────────
// Financials → Document Printing: find posted documents by the Selection
// Criteria window, load them for printing, and record the Printed / E-Mailed
// flags once output is confirmed.
export type PrintDocumentType =
  | 'journal_entry' | 'ar_invoice' | 'incoming_payment' | 'ap_invoice' | 'outgoing_payment' | 'budget_scenario';
export type PrintPropertyMode = 'ignore' | 'and' | 'or';

export interface DocumentPrintingLookups {
  companyName: string;
  documentTypes: { key: PrintDocumentType; label: string; allowed: boolean }[];
  series: { id: string; name: string; isDefault: boolean }[];
  customerGroups: { id: string; code: string; name: string }[];
  vendorGroups: { id: string; code: string; name: string }[];
  printPreferences: Record<string, unknown>;
  emailConfigured: boolean;
}

export interface DocumentPrintingCriteria {
  documentType: PrintDocumentType;
  postingDateFrom?: string;
  postingDateTo?: string;
  seriesId?: string;
  accountFrom?: string;
  accountTo?: string;
  bpCodeFrom?: string;
  bpCodeTo?: string;
  customerGroupId?: string;
  vendorGroupId?: string;
  properties?: number[];
  propertiesMode?: PrintPropertyMode;
  onlyNotPrinted?: boolean;
  onlyNotEmailed?: boolean;
  internalNumberFrom?: number;
  internalNumberTo?: number;
}

export interface PrintListRow {
  id: string;
  number: string;
  internalNumber: number | null;
  postingDate: string;
  bpCode: string | null;
  bpName: string | null;
  total: string;
  currency: string;
  status: string;
  isCancelled: boolean;
  printed: boolean;
  printCount: number;
  lastPrintedAt: string | null;
  emailed: boolean;
  emailCount: number;
  lastEmailedAt: string | null;
}

export interface PrintableDocument {
  id: string;
  documentType: PrintDocumentType;
  title: string;
  number: string;
  postingDate: string;
  dueDate: string | null;
  reference: string | null;
  remarks: string | null;
  currency: string;
  status: string;
  isDraft: boolean;
  isCancelled: boolean;
  printCount: number;
  partner: {
    code: string; name: string; email: string | null; phone: string | null;
    taxId: string | null; address: string | null;
  } | null;
  columns: string[];
  lines: string[][];
  totals: { label: string; value: string }[];
}

export interface EmailDocumentsResult {
  sent: number;
  failed: number;
  results: { id: string; number: string | null; ok: boolean; to?: string; error?: string }[];
}

export const documentPrintingApi = {
  lookups: () =>
    api.get<DocumentPrintingLookups>('/financials/document-printing/lookups').then((r) => r.data),
  search: (criteria: DocumentPrintingCriteria) =>
    api.post<{ rows: PrintListRow[]; truncated: boolean }>('/financials/document-printing/search', criteria)
      .then((r) => r.data),
  documents: (documentType: PrintDocumentType, ids: string[]) =>
    api.post<PrintableDocument[]>('/financials/document-printing/documents', { documentType, ids })
      .then((r) => r.data),
  mark: (documentType: PrintDocumentType, ids: string[], output: 'print' | 'email') =>
    api.post<{ marked: number }>('/financials/document-printing/mark', { documentType, ids, output })
      .then((r) => r.data),
  /** The server lays each document out with the chosen layout (else the user's, then the company's default). */
  email: (documentType: PrintDocumentType, ids: string[], layoutId?: string) =>
    api.post<EmailDocumentsResult>('/financials/document-printing/email', {
      documentType, documents: ids.map((id) => ({ id })), ...(layoutId ? { layoutId } : {}),
    }).then((r) => r.data),
  outputOptions: (documentType: PrintDocumentType) =>
    api.get<PrintOutputOptions>('/financials/document-printing/output-options', { params: { documentType } })
      .then((r) => r.data),
  render: (documentType: PrintDocumentType, ids: string[], layoutId: string, copies: number) =>
    api.post<RenderedDocuments>('/financials/document-printing/render', { documentType, ids, layoutId, copies })
      .then((r) => r.data),
  exportDocuments: (documentType: PrintDocumentType, ids: string[], formatId: string) =>
    api.post<ExportedFile>('/financials/document-printing/export', { documentType, ids, formatId })
      .then((r) => r.data),
};

export interface PrintOutputOptions {
  layouts: { id: string; name: string; isDefault: boolean }[];
  myDefaultId: string | null;
  companyDefaultId: string | null;
  exportFormats: { id: string; code: string; name: string; fileType: 'CSV' | 'XML' | 'JSON' }[];
}

export interface RenderedDocuments {
  layoutId: string | null;
  /** The whole job as one page set, copies included. */
  html: string;
  documents: { id: string; number: string; html: string }[];
}

export interface ExportedFile {
  fileName: string;
  mimeType: string;
  content: string;
}

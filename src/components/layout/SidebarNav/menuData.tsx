import React from 'react';
import {
  Settings, TrendingUp, User, Package, Users, DollarSign,
  Activity, Folder, Home, ShoppingCart, Files, Zap, FileText, BarChart3, Box, FileCheck, Gauge, Wrench,
} from 'lucide-react';
import { buildMenu, type MenuItemDef } from './menuVisibility';

export type { MenuSubItem } from './menuVisibility';

// ─── Shared icon helpers ──────────────────────────────────────────────────────
const docIcon = (
  <div className="w-3 h-2.5 border border-[#3b82f6] rounded-[1px] relative bg-white shrink-0 overflow-hidden shadow-sm">
    <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#3b82f6]/40" />
  </div>
);

const folderIcon = <Folder className="w-3.5 h-3.5 text-blue-500" />;
const fileIcon   = <FileText className="w-3.5 h-3.5 text-blue-500" />;
const subFileIcon = <FileText className="w-3 h-3 text-blue-500" />;
const subFolderIcon = <Folder className="w-3 h-3 text-blue-500" />;
const reportFolderIcon = <Folder className="w-3 h-3 text-blue-500 fill-blue-500/20" />;
const checkedDocIcon = <FileCheck className="w-3 h-3 text-blue-500" />;
const questionDocIcon = (
  <div className="w-3.5 h-3.5 flex items-center justify-center shrink-0 border border-blue-500 rounded-[1px] bg-white relative">
    <span className="text-[9px] font-bold text-blue-600 leading-none">?</span>
  </div>
);
const cockpitDocIcon = <FileText className="w-3 h-3 text-slate-500" />;

// An item opens its window only when it has one, the module is enabled for the
// company and the user holds the permission. Items marked `mock` still show
// fixed sample data and stay hidden until their stage connects them; items with
// no window are later-stage screens that do not exist yet.

const modules: MenuItemDef[] = [
  {
    name: 'Administration',
    module: 'administration',
    permission: 'administration.view',
    icon: <Settings className="w-3.5 h-3.5 text-orange-600" />,
    subItems: [
      { name: 'Choose Company', icon: fileIcon, window: 'chooseCompany' },
      {
        name: 'Exchange Rates & Indexes', icon: fileIcon, window: 'exchangeRates',
        module: 'financials', permission: 'financials.exchange_rate.view',
      },
      {
        name: 'System Initialization', icon: folderIcon,
        subItems: [
          { name: 'Company Details', icon: subFileIcon, window: 'companyDetails' },
          { name: 'General Settings', icon: subFileIcon, window: 'generalSettings' },
          {
            name: 'Posting Periods', icon: subFileIcon, window: 'postingPeriods',
            module: 'financials', permission: 'financials.period.view',
          },
          {
            name: 'Authorizations', icon: subFolderIcon,
            subItems: [
              { name: 'Company Admin', icon: subFileIcon, window: 'companyAdmin' },
              {
                name: 'General Authorizations', icon: docIcon, window: 'generalAuthorizations',
                permission: 'administration.authorization.view',
              },
              {
                name: 'Additional Authorization Creator', icon: docIcon, window: 'additionalAuthorizationCreator',
                permission: 'administration.authorization.view',
              },
            ],
          },
          {
            name: 'Document Numbering', icon: subFileIcon, window: 'documentNumbering',
            permission: 'administration.numbering.view',
          },
          { name: 'Document Settings', icon: subFileIcon, window: 'documentSettings' },
          { name: 'Print Preferences', icon: subFileIcon, window: 'printPreferences' },
          {
            name: 'Menu Structure', icon: subFileIcon, window: 'menuStructure',
            module: null, permission: null,
          },
          { name: 'Opening Balances', icon: subFolderIcon },
          { name: 'Tooltip Preview', icon: subFileIcon, window: 'tooltipPreview' },
        ],
      },
      {
        name: 'Setup', icon: folderIcon,
        subItems: [
          {
            name: 'General', icon: subFolderIcon,
            subItems: [
              { name: 'Users', icon: subFileIcon, window: 'companyAdmin' },
              {
                name: 'User Groups', icon: subFileIcon, window: 'userGroups',
                permission: 'administration.user_group.view',
              },
              {
                name: 'User Defaults', icon: subFileIcon, window: 'userDefaults',
                permission: 'administration.user_defaults.view',
              },
              {
                name: 'Sales Employees/Buyers', icon: subFileIcon, window: 'salesEmployeesSetup',
                module: 'crm', permission: 'crm.sales_employee.view',
              },
              {
                name: 'Territories', icon: subFileIcon, window: 'territoriesSetup',
                module: 'crm', permission: 'crm.territory.view',
              },
              {
                name: 'Commission Groups', icon: subFileIcon, window: 'commissionGroupsSetup',
                module: 'crm', permission: 'crm.commission_group.view',
              },
              {
                name: 'Predefined Text', icon: subFileIcon, window: 'predefinedTextSetup',
                permission: 'administration.predefined_text.view',
              },
              {
                name: 'Reference Field Links', icon: subFileIcon, window: 'referenceFieldLinksSetup',
                permission: 'administration.reference_field_link.view',
              },
              {
                name: 'Freight', icon: subFileIcon, window: 'freightSetup',
                permission: 'administration.freight.view',
              },
              {
                name: 'Message Preferences', icon: subFileIcon, window: 'messagePreferencesSetup',
                module: null, permission: null,
              },
              {
                name: 'Report and Layout Manager', icon: subFileIcon, window: 'reportLayoutManager',
                permission: 'administration.print_layout.view',
              },
              {
                name: 'Server Print Configuration', icon: subFileIcon, window: 'serverPrintConfig',
                permission: 'administration.server_print.view',
              },
              {
                name: 'Dashboard Manager', icon: subFileIcon, window: 'dashboardManager',
                module: 'financials', permission: 'financials.report.view',
              },
              { name: 'Dashboard Parameters', icon: subFileIcon, window: 'dashboardParametersSetup' },
              {
                name: 'Electronic File Manager', icon: subFileIcon, window: 'electronicFileManagerSetup',
                permission: 'administration.export_format.view',
              },
              {
                name: 'Process Checklist Template', icon: subFileIcon, window: 'processChecklistTemplate',
                permission: 'administration.checklist_template.view',
              },
              {
                name: 'Security', icon: subFolderIcon,
                subItems: [
                  {
                    name: 'Password Administration', icon: docIcon, window: 'passwordAdministration',
                    permission: 'administration.security.view',
                  },
                  {
                    name: 'Change Password', icon: docIcon, window: 'changePassword',
                    module: null, permission: null,
                  },
                  { name: 'Site User', icon: docIcon, window: 'siteUser', superAdminOnly: true },
                ],
              },
            ],
          },
          {
            name: 'Financials', icon: subFolderIcon, module: 'financials',
            subItems: [
              {
                name: 'Edit Chart of Accounts', icon: subFileIcon, window: 'editChartOfAccounts',
                permission: 'financials.account.view',
              },
              {
                name: 'G/L Account Determination', icon: subFileIcon, window: 'glAccountDetermination',
                permission: 'financials.account_determination.view',
              },
              {
                name: 'Currencies', icon: subFileIcon, window: 'currenciesSetup',
                permission: 'financials.currency.view',
              },
              { name: 'Transaction Codes', icon: subFileIcon },
              { name: 'Projects', icon: subFileIcon },
              { name: 'Cash Flow Line Items', icon: subFileIcon },
              { name: 'Tax', icon: subFolderIcon },
              {
                name: 'Fixed Assets', icon: subFolderIcon,
                subItems: [
                  {
                    name: 'Asset Classes', icon: subFileIcon, window: 'assetClassesSetup',
                    permission: 'financials.asset_class.view',
                  },
                  {
                    name: 'Depreciation Areas', icon: subFileIcon, window: 'depreciationAreasSetup',
                    permission: 'financials.depreciation_area.view',
                  },
                ],
              },
            ],
          },
          {
            name: 'Opportunities', icon: subFolderIcon,
            subItems: [
              { name: 'Opportunity Stages', icon: subFileIcon }, { name: 'Partners', icon: subFileIcon },
              { name: 'Competitors', icon: subFileIcon }, { name: 'Relationships', icon: subFileIcon },
            ],
          },
          { name: 'Sales', icon: subFolderIcon, subItems: [{ name: 'ATP Checking Rule List', icon: subFileIcon }] },
          {
            name: 'Purchasing', icon: subFolderIcon,
            subItems: [{ name: 'Landed Costs', icon: subFileIcon, window: 'landedCosts', mock: true }],
          },
          {
            name: 'Business Partners', icon: subFolderIcon,
            subItems: [
              { name: 'Countries/Regions', icon: subFileIcon }, { name: 'Address Formats', icon: subFileIcon },
              { name: 'Customer Groups', icon: subFileIcon }, { name: 'Vendor Groups', icon: subFileIcon },
              { name: 'Business Partner Properties', icon: subFileIcon }, { name: 'Business Partner Priorities', icon: subFileIcon },
              { name: 'Dunning Terms', icon: subFileIcon }, { name: 'Payment Terms', icon: subFileIcon },
              { name: 'Payment Blocks', icon: subFileIcon }, { name: 'Target Group', icon: subFileIcon },
              { name: 'E-Mail Group', icon: subFileIcon },
            ],
          },
          {
            name: 'Banking', icon: subFolderIcon, module: 'financials',
            subItems: [
              { name: 'Banks', icon: subFileIcon, window: 'banksSetup', permission: 'financials.bank.view' },
              {
                name: 'House Bank Accounts', icon: subFileIcon, window: 'houseBankAccountsSetup',
                permission: 'financials.house_bank_account.view',
              },
              {
                name: 'Payment Methods', icon: subFileIcon, window: 'paymentMethodsSetup',
                permission: 'financials.payment_method.view',
              },
            ],
          },
          {
            name: 'Inventory', icon: subFolderIcon,
            subItems: [
              { name: 'Item Groups', icon: subFileIcon }, { name: 'Item Properties', icon: subFileIcon },
              { name: 'Warehouses', icon: subFileIcon }, { name: 'Units of Measure', icon: subFileIcon },
              { name: 'Unit of Measure Groups', icon: subFileIcon }, { name: 'Length and Width', icon: subFileIcon },
              { name: 'Weight', icon: subFileIcon }, { name: 'Customs Groups', icon: subFileIcon },
              { name: 'Manufacturers', icon: subFileIcon },
              { name: 'Shipping Types', icon: subFileIcon, window: 'shippingSetup', mock: true },
              { name: 'Locations', icon: subFileIcon }, { name: 'Inventory Cycles', icon: subFileIcon },
              { name: 'Cycle Count Determination', icon: subFileIcon }, { name: 'Package Types', icon: subFileIcon },
            ],
          },
          { name: 'Service', icon: subFolderIcon, subItems: [{ name: 'Contract Templates', icon: subFileIcon }, { name: 'Queues', icon: subFileIcon }] },
          { name: 'Human Resources', icon: subFolderIcon, subItems: [{ name: 'Time Sheet', icon: subFolderIcon }] },
        ],
      },
      {
        name: 'Utilities', icon: folderIcon, permission: 'administration.utilities.view',
        subItems: [
          { name: 'Period-End Closing', icon: subFileIcon, window: 'periodEndClosing' },
          {
            name: 'Check Document Numbering', icon: subFileIcon, window: 'checkDocumentNumbering',
            permission: 'administration.numbering.view',
          },
          {
            name: 'Duplicate Layout Template', icon: subFileIcon, window: 'duplicateLayoutTemplate',
            permission: 'administration.print_layout.view',
          },
          { name: 'Master Data Cleanup Wizard', icon: subFileIcon, window: 'masterDataCleanupWizard' },
          {
            name: 'Manual Master Data Series Converter', icon: subFileIcon,
            window: 'manualMasterDataSeriesConverter', mock: true,
          },
          {
            name: 'UI Configuration Template', icon: subFileIcon, window: 'uiConfigurationTemplate',
            permission: 'administration.ui_template.view',
          },
          { name: 'Connected Clients', icon: subFileIcon, window: 'connectedClients' },
          { name: 'Change Logs Cleanup', icon: subFileIcon, window: 'changeLogsCleanup' },
        ],
      },
      {
        name: 'Approval Process', icon: folderIcon, permission: 'administration.approval.view',
        subItems: [
          { name: 'Approval Stages', icon: subFileIcon, window: 'approvalStages' },
          { name: 'Approval Templates', icon: subFileIcon, window: 'approvalTemplates' },
          { name: 'Approval Status Report', icon: subFileIcon, window: 'approvalStatusReport' },
          { name: 'Approval Decision Report', icon: subFileIcon, window: 'approvalDecisionReport' },
          { name: 'Substitute Authorizer for Approval Templates', icon: subFileIcon, window: 'substituteAuthorizer' },
        ],
      },
      {
        name: 'License', icon: folderIcon, permission: 'administration.license.view',
        subItems: [
          { name: 'License Administration', icon: subFileIcon, window: 'licenseAdministration' },
          { name: 'Support User Log', icon: subFileIcon, window: 'supportUserLog' },
          { name: 'License Information', icon: subFileIcon, window: 'licenseInformation' },
        ],
      },
      {
        name: 'Alerts Management', icon: fileIcon, window: 'alertsManagement',
        permission: 'administration.alert.view',
      },
    ],
  },
  {
    name: 'Financials',
    module: 'financials',
    icon: <TrendingUp className="w-3.5 h-3.5 text-yellow-500" />,
    subItems: [
      { name: 'Chart of Accounts', icon: docIcon, window: 'chartOfAccounts', permission: 'financials.account.view' },
      { name: 'Edit Chart of Accounts', icon: docIcon, window: 'editChartOfAccounts', permission: 'financials.account.view' },
      { name: 'Journal Entry', icon: docIcon, window: 'journalEntry', permission: 'financials.journal.view' },
      { name: 'Posting Templates', icon: docIcon, window: 'postingTemplates', permission: 'financials.posting_template.view' },
      { name: 'Recurring Postings', icon: docIcon, window: 'recurringPostings', permission: 'financials.recurring_posting.view' },
      { name: 'Document Printing', icon: docIcon, window: 'documentPrintingSelection', permission: 'financials.journal.view' },
      {
        name: 'Fixed Assets', icon: reportFolderIcon,
        subItems: [
          { name: 'Asset Master Data', window: 'assetMasterData', permission: 'financials.fixed_asset.view' },
          { name: 'Capitalization', window: 'capitalization', permission: 'financials.fixed_asset_document.view' },
          {
            name: 'Capitalization Credit Memo', window: 'capitalizationCreditMemo',
            permission: 'financials.fixed_asset_document.view',
          },
          { name: 'Retirement', window: 'retirement', mock: true },
          { name: 'Transfer', window: 'transfer', mock: true },
          { name: 'Manual Depreciation', window: 'manualDepreciation', mock: true },
          { name: 'Depreciation Run', window: 'depreciationRun', mock: true },
          { name: 'Asset Revaluation', window: 'assetRevaluation', mock: true },
          { name: 'Fiscal Year Change', window: 'fiscalYearChange', mock: true },
          {
            name: 'Fixed Asset Reports', icon: reportFolderIcon,
            subItems: [
              { name: 'Asset Depreciation Forecast Report', icon: docIcon, window: 'assetDepreciationForecast', mock: true },
              { name: 'Asset History Sheet', icon: docIcon, window: 'assetHistorySheet', mock: true },
              { name: 'Asset Status Report', icon: docIcon, window: 'assetStatusReport', mock: true },
              { name: 'Asset Transaction Report', icon: docIcon, window: 'assetTransactionReport', mock: true },
            ],
          },
        ],
      },
      {
        name: 'Internal Reconciliations', icon: reportFolderIcon,
        subItems: [
          { name: 'Reconciliation', icon: docIcon, window: 'reconciliation', mock: true },
          { name: 'Manage Previous Reconciliations', icon: docIcon, window: 'managePreviousReconciliations', mock: true },
        ],
      },
      {
        name: 'Budget Setup', icon: reportFolderIcon, permission: 'financials.budget.view',
        subItems: [
          { name: 'Budget Scenarios', icon: docIcon, window: 'budgetScenarios' },
          { name: 'Budget Distribution Methods', icon: docIcon, window: 'budgetDistributionMethods' },
          { name: 'Budget', icon: docIcon, window: 'budget' },
        ],
      },
      {
        name: 'Cost Accounting', icon: reportFolderIcon,
        subItems: [
          { name: 'Dimensions', icon: docIcon, window: 'dimensions', mock: true },
          { name: 'Cost Centers', icon: docIcon, window: 'costCenters', mock: true },
          { name: 'Distribution Rules', icon: docIcon, window: 'distributionRules', mock: true },
          { name: 'Table of Cost Centers and Distribution Rules', icon: docIcon, window: 'costCenterTable', mock: true },
          { name: 'Cost Center Hierarchy', icon: docIcon, window: 'costCenterHierarchy', mock: true },
          { name: 'Cost Center Report', icon: docIcon, window: 'costCenterReport', mock: true },
          { name: 'Distribution Report', icon: docIcon, window: 'distributionReport', mock: true },
          { name: 'Cost Accounting Summary Report', icon: docIcon, window: 'costAccountingSummary', mock: true },
          { name: 'Budget Versus Cost Accounting', icon: docIcon, window: 'budgetVersusCostAccounting', mock: true },
          { name: 'Accrual Type', icon: docIcon, window: 'accrualTypes', mock: true },
          { name: 'Cost Accounting Reconciliation Report', icon: docIcon, window: 'costAccountingReconciliation', mock: true },
          { name: 'Journal Entry for Cost Accounting Adjustment', icon: docIcon, window: 'costAccountingAdjustment', mock: true },
          { name: 'Cost Elements', icon: docIcon, window: 'costElements', mock: true },
        ],
      },
      { name: 'PMS Surcharge Rate', icon: docIcon, window: 'pmsSurchargeRate', mock: true },
      {
        name: 'Financial Reports', icon: reportFolderIcon,
        subItems: [
          {
            name: 'Electronic Reports', icon: reportFolderIcon,
            subItems: [
              { name: 'Real Estate - Summary of Receivable (Sectors)', icon: checkedDocIcon, window: 'electronicReport_RESector', mock: true },
              { name: 'Real Estate - Summary of Receivable (Real Estate Type)', icon: checkedDocIcon, window: 'electronicReport_RERealEstateType', mock: true },
              { name: 'Customer Receivable & Collection - Schedule', icon: checkedDocIcon, window: 'electronicReport_CRC_Schedule', mock: true },
              { name: 'Customer Receivable & Collection - General', icon: checkedDocIcon, window: 'electronicReport_CRC_General', mock: true },
              { name: 'Comprehensive Challan Report', icon: checkedDocIcon, window: 'electronicReport_Challan', mock: true },
              { name: 'Month Wise Period Receivable Report', icon: checkedDocIcon, window: 'electronicReport_MonthWise', mock: true },
              { name: 'Year Wise Period Receivable Report', icon: checkedDocIcon, window: 'electronicReport_YearWise', mock: true },
              { name: 'DHAB Pay Slip', icon: checkedDocIcon, window: 'electronicReport_DHAB', mock: true },
              { name: 'Fix Asset Report', icon: checkedDocIcon, window: 'electronicReport_FixAsset', mock: true },
              { name: 'Report - Surcharge Calculation', icon: checkedDocIcon, window: 'electronicReport_Surcharge', mock: true },
              { name: 'Report - Surcharge Calculation 2', icon: checkedDocIcon, window: 'electronicReport_Surcharge2', mock: true },
            ],
          },
          {
            name: 'Accounting', icon: reportFolderIcon,
            subItems: [
              { name: 'G/L Accounts and Business Partners', icon: subFileIcon, window: 'glAccountsAndBP', mock: true },
              { name: 'General Ledger', icon: subFileIcon, window: 'generalLedger', mock: true },
              {
                name: 'Aging', icon: reportFolderIcon,
                subItems: [
                  { name: 'Customer Receivables Aging', icon: subFileIcon, window: 'customerReceivablesAging', mock: true },
                  { name: 'Vendor Liabilities Aging', icon: subFileIcon, window: 'vendorLiabilitiesAging', mock: true },
                ],
              },
              { name: 'Transaction Journal Report', icon: subFileIcon, window: 'transactionJournalReport', mock: true },
              { name: 'Transaction Report by Projects', icon: subFileIcon, window: 'transactionReportByProjects', mock: true },
              { name: 'Locate Journal Transaction by Amount Range', icon: subFileIcon },
              { name: 'Locate Journal Transaction by FC Amount Range', icon: subFileIcon },
              { name: 'Document Journal', icon: subFileIcon, window: 'documentJournal', mock: true },
              {
                name: 'Tax', icon: reportFolderIcon,
                subItems: [
                  { name: 'Tax Report', icon: subFileIcon, window: 'taxReport', mock: true },
                  { name: 'Withholding Tax Report', icon: subFileIcon, window: 'withholdingTaxReport', mock: true },
                ],
              },
            ],
          },
          {
            name: 'Financial', icon: reportFolderIcon,
            subItems: [
              { name: 'Balance Sheet', icon: subFileIcon, window: 'balanceSheet', mock: true },
              { name: 'Trial Balance', icon: subFileIcon, window: 'trialBalance', mock: true },
              { name: 'Profit and Loss Statement', icon: subFileIcon, window: 'profitAndLossStatement', mock: true },
              { name: 'Cash Flow', icon: subFileIcon, window: 'cashFlow', mock: true },
              { name: 'Statement of Cash Flows', icon: subFileIcon, window: 'statementOfCashFlows', mock: true },
              { name: 'Cash Flow Forecast', icon: subFileIcon, window: 'cashFlowForecast', mock: true },
            ],
          },
          {
            name: 'Comparison', icon: reportFolderIcon,
            subItems: [
              { name: 'Balance Sheet Comparison', icon: subFileIcon, window: 'balanceSheetComparison', mock: true },
              { name: 'Trial Balance Comparison', icon: subFileIcon, window: 'trialBalanceComparison', mock: true },
              { name: 'Profit and Loss Statement Comparison', icon: subFileIcon, window: 'profitLossComparison', mock: true },
            ],
          },
          {
            name: 'Budget Reports', icon: reportFolderIcon, permission: 'financials.budget.view',
            subItems: [
              { name: 'Budget Report', icon: subFileIcon, window: 'budgetReport' },
              { name: 'Balance Sheet Budget Report', icon: subFileIcon, window: 'balanceSheetBudget' },
              { name: 'Trial Balance Budget Report', icon: subFileIcon, window: 'trialBalanceBudget' },
              { name: 'Profit and Loss Statement Budget Report', icon: subFileIcon, window: 'profitLossBudget' },
              { name: 'Budget Report Categorized', icon: checkedDocIcon, window: 'budgetReportCategorized' },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'CRM',
    module: 'crm',
    icon: <User className="w-3.5 h-3.5 text-blue-500" />,
    subItems: [
      { name: 'Business Partner Master Data', window: 'bpMaster', permission: 'crm.business_partner.view' },
      { name: 'Activity', window: 'activity', mock: true },
      { name: 'Opportunity', window: 'opportunity', mock: true },
      { name: 'Sales Order', window: 'salesOrder', mock: true },
      { name: 'Customer 360', window: 'customer360', permission: 'crm.business_partner.view' },
      {
        name: 'CRM Report',
        subItems: [
          { name: 'My Activities', window: 'activitiesOverview', mock: true },
          { name: 'Activities Overview', window: 'activitiesOverview', mock: true },
          { name: 'Inactive Customers', window: 'inactiveCustomers', mock: true },
          { name: 'Campaigns List', window: 'campaignsList', mock: true },
          {
            name: 'Opportunities Reports',
            subItems: [
              { name: 'Opportunities Forecast Report', window: 'oppStatistics', mock: true },
              { name: 'Opportunities Forecast Over Time Report', window: 'oppStatistics', mock: true },
              { name: 'Opportunities Statistics Report', window: 'oppStatistics', mock: true },
              { name: 'Opportunities Report', window: 'oppStatistics', mock: true },
              { name: 'Stage Analysis', window: 'oppStatistics', mock: true },
              { name: 'Information Source Distribution Over Time Report', window: 'oppStatistics', mock: true },
              { name: 'Won Opportunities Report', window: 'wonOppReport', mock: true },
              { name: 'Lost Opportunities Report', window: 'wonOppReport', mock: true },
              { name: 'My Open Opportunities Report', window: 'oppStatistics', mock: true },
              { name: 'My Closed Opportunities Report', window: 'oppStatistics', mock: true },
              { name: 'Opportunities Pipeline', window: 'oppStatistics', mock: true },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Sales - A/R',
    module: 'crm',
    icon: <TrendingUp className="w-3.5 h-3.5 text-blue-700" />,
    subItems: [
      { name: 'Sales Order', icon: subFileIcon, window: 'salesOrder', mock: true },
      { name: 'Delivery', icon: subFileIcon, window: 'delivery', mock: true },
      { name: 'Return Request', icon: subFileIcon },
      { name: 'Return', icon: subFileIcon, window: 'salesReturn', mock: true },
      { name: 'A/R Down Payment Request', icon: subFileIcon, window: 'arDownPaymentRequest', mock: true },
      { name: 'A/R Down Payment Invoice', icon: subFileIcon, window: 'arDownPaymentInvoice', mock: true },
      { name: 'A/R Invoice', icon: subFileIcon, window: 'arInvoice', mock: true },
      { name: 'A/R Invoice + Payment', icon: subFileIcon, window: 'arInvoicePayment', mock: true },
      { name: 'A/R Credit Memo', icon: subFileIcon, window: 'arCreditMemo', mock: true },
      { name: 'A/R Reserve Invoice', icon: subFileIcon, window: 'arReserveInvoice', mock: true },
      { name: 'Recurring Transactions', icon: subFileIcon, window: 'recurringTransactions', mock: true },
      { name: 'Recurring Transaction Templates', icon: subFileIcon, window: 'recurringTransactionTemplates', mock: true },
      {
        name: 'Document Printing', icon: subFileIcon, window: 'documentPrintingSelection',
        module: 'financials', permission: 'financials.ar.view',
      },
      {
        name: 'Sales Reports', icon: subFolderIcon,
        subItems: [
          { name: 'Open Items List', icon: subFileIcon, window: 'openItemsList', mock: true },
          { name: 'Document Drafts Report', icon: subFileIcon, window: 'documentDraftsReport', mock: true },
          { name: 'Sales Analysis', icon: subFileIcon, window: 'salesAnalysisReport', mock: true },
          { name: 'Backorder', icon: subFileIcon, window: 'backorderReport', mock: true },
          { name: 'Locate Exceptional Discount in Invoice', icon: questionDocIcon },
          { name: 'SP Commission by Invoices in Posting Date Cross-Section', icon: questionDocIcon },
          { name: 'Blanket Agreement Fulfillment Report', icon: subFileIcon, window: 'blanketAgreementFulfillmentReport', mock: true },
        ],
      },
    ],
  },
  {
    name: 'Business Partners',
    module: 'crm',
    icon: <Users className="w-3.5 h-3.5 text-amber-800" />,
    subItems: [
      { name: 'Business Partner Master Data', icon: docIcon, window: 'bpMaster', permission: 'crm.business_partner.view' },
      { name: 'Activity', icon: docIcon, window: 'activity', mock: true },
      {
        name: 'Internal Reconciliations', icon: folderIcon,
        subItems: [
          { name: 'Reconciliation', icon: docIcon, window: 'reconciliation', mock: true },
          { name: 'Manage Previous Reconciliations', icon: docIcon, window: 'managePreviousReconciliations', mock: true },
        ],
      },
      {
        name: 'Business Partner Reports', icon: folderIcon,
        subItems: [
          { name: 'My Activities', icon: docIcon, window: 'activitiesOverview', mock: true },
          { name: 'Activities Overview', icon: docIcon, window: 'activitiesOverview', mock: true },
          { name: 'Inactive Customers', icon: docIcon, window: 'inactiveCustomers', mock: true },
          { name: 'Dunning History Report', icon: docIcon, window: 'dunningHistoryReport', mock: true },
          { name: 'Customer Receivables by Customer Cross-Section', icon: questionDocIcon, window: 'dataNotProvided', mock: true },
          { name: 'Customers Credit Limit Deviation', icon: questionDocIcon, window: 'customersCreditLimitDeviation', mock: true },
          {
            name: 'Internal Reconciliation', icon: subFolderIcon,
            subItems: [
              { name: 'Internal Reconciliation by Due Date', icon: questionDocIcon, window: 'reconByDueDate', mock: true },
              { name: 'Internal Reconciliation by Exact Amount', icon: questionDocIcon, window: 'reconByExactAmount', mock: true },
              { name: 'Internal Reconciliation by Trans. Number', icon: questionDocIcon, window: 'reconByTransNumber', mock: true },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Banking',
    module: 'banking',
    icon: <DollarSign className="w-3.5 h-3.5 text-green-700" />,
    subItems: [
      {
        name: 'Incoming Payments', icon: subFolderIcon,
        subItems: [
          { name: 'Incoming Payments', icon: docIcon, window: 'incomingPayments', mock: true },
          { name: 'Check Register', icon: docIcon, window: 'checkRegister', mock: true },
          { name: 'Credit Card Management', icon: docIcon, window: 'creditCardManagement', mock: true },
          { name: 'Credit Card Summary', icon: docIcon, window: 'creditCardSummary', mock: true },
        ],
      },
      {
        name: 'Outgoing Payments', icon: subFolderIcon,
        subItems: [
          { name: 'Outgoing Payments', icon: docIcon, window: 'outgoingPayments', mock: true },
          { name: 'Checks for Payment', icon: docIcon, window: 'checksForPayment', mock: true },
          { name: 'Void Checks for Payment', icon: docIcon, window: 'voidChecksForPayment', mock: true },
          { name: 'Checks for Payment Drafts Report', icon: docIcon, window: 'checksForPaymentDraftsReport', mock: true },
        ],
      },
      {
        name: 'Banking Reports', icon: subFolderIcon,
        subItems: [
          { name: 'Payment Drafts Report', icon: docIcon, window: 'paymentDraftsReport', mock: true },
          { name: 'Checks for Payment in Date Cross Section Report', icon: questionDocIcon, window: 'checksForPaymentDateCrossSection', mock: true },
          { name: 'BP Bank Accounts Query', icon: questionDocIcon, window: 'bpBankAccountsQuery', mock: true },
          { name: 'House Bank Accounts Query', icon: questionDocIcon, window: 'houseBankAccountsQuery', mock: true },
        ],
      },
      {
        name: 'External Reconciliation', icon: subFolderIcon,
        subItems: [
          { name: 'Locate Reconciliation in Bank Statement by Row Number', icon: docIcon, window: 'reconLocateByRowNumber', mock: true },
          { name: 'Locate Reconciliation Row in Bank Statements by Exact Amount', icon: docIcon, window: 'reconByExactAmount', mock: true },
          { name: 'External Reconciliation by Due Date', icon: docIcon, window: 'reconByDueDate', mock: true },
          { name: 'External Reconciliation by Exact Sum', icon: docIcon, window: 'reconByExactSum', mock: true },
          { name: 'External Reconciliation by Sum (FC)', icon: docIcon, window: 'reconBySumFC', mock: true },
          { name: 'External Reconciliation by Trans. Number', icon: docIcon, window: 'reconByTransNumber', mock: true },
        ],
      },
    ],
  },
  { name: 'Inventory', module: 'inventory', icon: <Package className="w-3.5 h-3.5 text-orange-500" /> },
  { name: 'MRP', icon: <Activity className="w-3.5 h-3.5 text-red-500" /> },
  {
    name: 'HR Payroll',
    module: 'hr-payroll',
    permission: 'hr.payroll.view',
    icon: (
      <div className="relative w-3.5 h-3.5 flex items-center justify-center shrink-0">
        <div className="absolute inset-0 bg-red-600 [clip-path:polygon(0%_0%,100%_50%,0%_100%,25%_50%)]" />
      </div>
    ),
    subItems: [
      {
        name: 'Masters',
        icon: <Folder className="w-3.5 h-3.5 text-[#3b82f6] fill-[#3b82f6]/20" />,
        subItems: [
          { name: 'Employee Current Information', icon: docIcon, window: 'employeeCurrentInfo', permission: 'hr.view' },
          { name: 'Pay Period Master', icon: docIcon, window: 'payPeriod' },
          { name: 'Grade Master', icon: docIcon, window: 'gradeMaster' },
          { name: 'Loan Master', icon: docIcon, window: 'loanMaster' },
          { name: 'Leave Master', icon: docIcon, window: 'leaveMaster', permission: 'hr.view' },
          { name: 'Employee Category Master', icon: docIcon, window: 'employeeCategoryMaster' },
          { name: 'Shift Master', icon: docIcon, window: 'shiftMaster', permission: 'hr.view' },
          { name: 'TaxFormulaMaster', icon: docIcon, window: 'taxFormula' },
          { name: 'Grade Pay Scale', icon: docIcon, window: 'gradePayScale' },
        ],
      },
      {
        name: 'Transaction',
        icon: <Folder className="w-3.5 h-3.5 text-[#3b82f6] fill-[#3b82f6]/20" />,
        subItems: [
          { name: 'Monthly Attendance Sheet', icon: docIcon, window: 'monthlyAttendance' },
          { name: 'Payroll Process', icon: docIcon, window: 'payrollProcess' },
          { name: 'Loan Application', icon: docIcon, window: 'loanApplication' },
          { name: 'Leave Application', icon: docIcon, window: 'leaveApplication', permission: 'hr.leave.manage_all' },
          { name: 'Payroll Monthly Adjustments', icon: docIcon, window: 'payrollAdjustments' },
        ],
      },
    ],
  },
  { name: 'Service', module: 'service', icon: <Wrench className="w-3.5 h-3.5 text-cyan-600" /> },
  {
    name: 'Human Resources',
    module: 'hr',
    permission: 'hr.view',
    icon: <Users className="w-3.5 h-3.5 text-green-600" />,
    subItems: [
      { name: 'Employee Current Information', window: 'employeeCurrentInfo' },
      { name: 'Time Sheet', window: 'timesheet', mock: true },
      { name: 'Family Detail', window: 'family', mock: true },
      { name: 'Next of Kin', window: 'kin', mock: true },
      { name: 'Final Settlement', window: 'settlement', mock: true },
      { name: 'TA/DA', window: 'tada', mock: true },
    ],
  },
];

// The Home, Sales, Service, Finance and Purchasing cockpits arrive with their
// stages; until then their entries open nothing and stay hidden.
const cockpits: MenuItemDef[] = [
  { name: 'Home', icon: <Home className="w-3.5 h-3.5 text-slate-600" /> },
  { name: 'Sales', icon: <Users className="w-3.5 h-3.5 text-green-600" /> },
  { name: 'Service', icon: <Wrench className="w-3.5 h-3.5 text-blue-600" /> },
  { name: 'Finance', icon: <TrendingUp className="w-3.5 h-3.5 text-yellow-600" /> },
  {
    name: 'Purchasing (Current)',
    module: 'purchasing',
    icon: <ShoppingCart className="w-3.5 h-3.5 text-blue-700" />,
    isHighlighted: true,
    subItems: [
      { name: 'Purchase Request', icon: cockpitDocIcon, window: 'purchaseRequest', mock: true },
      { name: 'Purchase Quotation', icon: cockpitDocIcon, window: 'purchaseQuotation', mock: true },
      { name: 'Purchase Order', icon: cockpitDocIcon, window: 'purchaseOrder', mock: true },
      { name: 'Goods Receipt PO', icon: cockpitDocIcon, window: 'goodsReceiptPO', mock: true },
      { name: 'Goods Return Request', icon: cockpitDocIcon, window: 'goodsReturnRequest', mock: true },
      { name: 'Goods Return', icon: cockpitDocIcon, window: 'goodsReturn', mock: true },
      { name: 'A/P Down Payment Request', icon: cockpitDocIcon, window: 'apDownPaymentRequest', mock: true },
      { name: 'A/P Down Payment Invoice', icon: cockpitDocIcon, window: 'apDownPaymentInvoice', mock: true },
      { name: 'A/P Invoice', icon: cockpitDocIcon, window: 'apInvoice', mock: true },
      { name: 'A/P Credit Memo', icon: cockpitDocIcon, window: 'apCreditMemo', mock: true },
      { name: 'A/P Reserve Invoice', icon: cockpitDocIcon, window: 'apReserveInvoice', mock: true },
      { name: 'Recurring Transactions', icon: cockpitDocIcon, window: 'recurringTransactions', mock: true },
      { name: 'Recurring Transaction Templates', icon: cockpitDocIcon, window: 'recurringTransactionTemplates', mock: true },
      { name: 'Landed Costs', icon: cockpitDocIcon, window: 'landedCosts', mock: true },
      { name: 'Document Printing', icon: cockpitDocIcon, window: 'documentPrinting', mock: true },
      {
        name: 'Purchasing Reports', icon: <Folder className="w-3 h-3 text-blue-500" />,
        subItems: [
          { name: 'Open Items List', icon: cockpitDocIcon, window: 'openItemsList', mock: true },
          { name: 'Purchase Analysis', icon: cockpitDocIcon, window: 'purchaseAnalysis', mock: true },
          { name: 'Purchase Request Report', icon: cockpitDocIcon, window: 'purchaseRequestReport', mock: true },
          { name: 'Purchase Quotation Comparison Report', icon: cockpitDocIcon, window: 'purchaseQuotationComparison', mock: true },
        ],
      },
    ],
  },
];

export const modulesData = buildMenu(modules);
export const cockpitData = buildMenu(cockpits, { id: 'cockpit', permission: null, module: null });

// ─── Widget Gallery ───────────────────────────────────────────────────────────
export type WidgetKind = 'commonFunctions' | 'openDocuments' | 'messagesAndAlerts' | 'kpi' | 'dashboard';

export interface WidgetDef {
  kind: WidgetKind;
  name: string;
  icon: React.ReactNode;
}

export const widgetGallery: WidgetDef[] = [
  { kind: 'commonFunctions', name: 'Common Functions', icon: <FileText className="w-3 h-3 text-slate-500" /> },
  { kind: 'openDocuments', name: 'Open Documents', icon: <Files className="w-3 h-3 text-green-600" /> },
  { kind: 'messagesAndAlerts', name: 'Messages and Alerts', icon: <Zap className="w-3 h-3 text-red-600" /> },
  { kind: 'kpi', name: 'KPI Widget', icon: <BarChart3 className="w-3 h-3 text-blue-600" /> },
  { kind: 'dashboard', name: 'Dashboard Widget', icon: <Gauge className="w-3 h-3 text-orange-500" /> },
];

export const cockpitHeaderIcon = <Box className="w-3.5 h-3.5 text-slate-600" />;
export const galleryHeaderIcon = <Settings className="w-3.5 h-3.5 text-slate-600" />;

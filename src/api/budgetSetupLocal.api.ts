import type { CrudApi, ListParams } from './crud';
import { useAuthStore } from '../store/authStore';

/**
 * Budget Heads, Department Budget Proposals and the Annual Budget have no
 * backend routes yet. Until they do, these windows keep their records in
 * localStorage, per company, behind the same CrudApi interface the rest of
 * the app uses. When the routes exist, replace each `localCrudApi(...)` below
 * with `createCrudApi(...)` and the windows keep working unchanged.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type BudgetHeadType = 'EXPENSE' | 'CAPEX' | 'REVENUE';

export interface BudgetHead {
  id: string;
  code: string;
  name: string;
  headType: BudgetHeadType;
  departmentId?: string | null;
  costCenterId?: string | null;
  description?: string | null;
  isActive: boolean;
  createdAt: string;
}
export type BudgetHeadPayload = Omit<BudgetHead, 'id' | 'createdAt'>;

export type ProposalStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'RETURNED' | 'REJECTED';

export interface ProposalLine {
  budgetHeadId: string;
  proposedAmount: number;
  justification?: string;
}

export interface DepartmentBudgetProposal {
  id: string;
  docNo: number;
  departmentId: string;
  scenarioId: string;
  fiscalYear: number;
  status: ProposalStatus;
  remarks?: string | null;
  /** Why the approver returned or rejected it. */
  decisionNote?: string | null;
  lines: ProposalLine[];
  totalAmount: number;
  submittedAt?: string | null;
  decidedAt?: string | null;
  createdAt: string;
}
export type ProposalPayload = Partial<Omit<DepartmentBudgetProposal, 'id' | 'docNo' | 'createdAt' | 'totalAmount'>>;

export type AnnualBudgetStatus = 'DRAFT' | 'APPROVED' | 'ACTIVE';

/** One row per budget scenario; `id` is the scenario id. */
export interface AnnualBudget {
  id: string;
  status: AnnualBudgetStatus;
  approvedTotal: number;
  approvedAt?: string | null;
  activatedAt?: string | null;
  createdAt: string;
}
export type AnnualBudgetPayload = Partial<Omit<AnnualBudget, 'createdAt'>>;

// ─── Local store ──────────────────────────────────────────────────────────────

function companyId(): string {
  const { user, activeCompanyId } = useAuthStore.getState();
  return user?.companyId ?? activeCompanyId ?? 'none';
}

function storageKey(entity: string) {
  return `erp.budgetSetup.${entity}.${companyId()}`;
}

function readAll<T>(entity: string): T[] {
  try {
    const raw = localStorage.getItem(storageKey(entity));
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeAll<T>(entity: string, rows: T[]) {
  localStorage.setItem(storageKey(entity), JSON.stringify(rows));
}

function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface LocalOptions<T> {
  /** Throw an Error to reject the write, the same way the server would. */
  validate?: (row: T, all: T[]) => void;
  /** Fill derived fields before the row is stored. */
  prepare?: (row: T, all: T[]) => T;
  /** Use the payload's own id instead of generating one. */
  keepId?: boolean;
}

function localCrudApi<T extends { id: string }, TCreate, TUpdate = Partial<TCreate>>(
  entity: string,
  opts: LocalOptions<T> = {},
): CrudApi<T, TCreate, TUpdate> {
  const finish = (row: T, all: T[]) => {
    const prepared = opts.prepare ? opts.prepare(row, all) : row;
    opts.validate?.(prepared, all);
    return prepared;
  };

  return {
    path: `local:${entity}`,
    getAll: async (params?: ListParams) => {
      const rows = readAll<T>(entity);
      const search = typeof params?.search === 'string' ? params.search.toLowerCase() : '';
      return search
        ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(search))
        : rows;
    },
    count: async () => readAll<T>(entity).length,
    getOne: async (id) => {
      const row = readAll<T>(entity).find((r) => r.id === id);
      if (!row) throw new Error('Record not found.');
      return row;
    },
    create: async (payload) => {
      const all = readAll<T>(entity);
      const p = payload as unknown as Partial<T>;
      const base = {
        ...p,
        id: opts.keepId && p.id ? p.id : newId(),
        createdAt: new Date().toISOString(),
      } as unknown as T;
      if (all.some((r) => r.id === base.id)) throw new Error('This record already exists.');
      const row = finish(base, all);
      writeAll(entity, [...all, row]);
      return row;
    },
    update: async (id, payload) => {
      const all = readAll<T>(entity);
      const idx = all.findIndex((r) => r.id === id);
      if (idx < 0) throw new Error('Record not found.');
      const others = all.filter((r) => r.id !== id);
      const row = finish({ ...all[idx], ...(payload as unknown as Partial<T>), id } as T, others);
      const next = [...all];
      next[idx] = row;
      writeAll(entity, next);
      return row;
    },
    remove: async (id) => {
      writeAll(entity, readAll<T>(entity).filter((r) => r.id !== id));
      return { id, message: 'Deleted.' };
    },
  };
}

// ─── Resources ────────────────────────────────────────────────────────────────

export const budgetHeadsApi = localCrudApi<BudgetHead, BudgetHeadPayload>('budgetHeads', {
  prepare: (row) => ({ ...row, code: row.code.trim().toUpperCase(), name: row.name.trim() }),
  validate: (row, others) => {
    if (others.some((h) => h.code === row.code)) {
      throw new Error(`Budget head code "${row.code}" already exists.`);
    }
  },
});

export const proposalsApi = localCrudApi<DepartmentBudgetProposal, ProposalPayload>('proposals', {
  prepare: (row, others) => ({
    ...row,
    docNo: row.docNo ?? others.reduce((m, p) => Math.max(m, p.docNo ?? 0), 0) + 1,
    status: row.status ?? 'DRAFT',
    lines: row.lines ?? [],
    totalAmount: (row.lines ?? []).reduce((s, l) => s + (Number(l.proposedAmount) || 0), 0),
  }),
  validate: (row, others) => {
    const dup = others.find(
      (p) => p.departmentId === row.departmentId && p.scenarioId === row.scenarioId && p.status !== 'REJECTED',
    );
    if (dup) {
      throw new Error(`This department already has proposal #${dup.docNo} for the selected budget scenario.`);
    }
  },
});

export const annualBudgetsApi = localCrudApi<AnnualBudget, AnnualBudgetPayload>('annualBudgets', {
  keepId: true,
});

export const PROPOSAL_STATUS_LABEL: Record<ProposalStatus, string> = {
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending Approval',
  APPROVED: 'Approved',
  RETURNED: 'Returned',
  REJECTED: 'Rejected',
};

export const HEAD_TYPE_LABEL: Record<BudgetHeadType, string> = {
  EXPENSE: 'Operating Expense',
  CAPEX: 'Capital Expenditure',
  REVENUE: 'Revenue',
};

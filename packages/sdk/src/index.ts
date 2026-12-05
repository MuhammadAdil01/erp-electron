import {
  AcceptedSchema,
  ACCESS_VERSION_HEADER,
  AnnualBudgetSchema,
  AnnualBudgetsSchema,
  BudgetHeadSchema,
  BudgetHeadsSchema,
  BudgetProposalSchema,
  BudgetProposalsSchema,
  BudgetScenarioSchema,
  BudgetScenariosSchema,
  CostCentreSchema,
  CostCentresSchema,
  DepartmentSchema,
  DepartmentsSchema,
  DistributionMethodSchema,
  DistributionMethodsSchema,
  MemberChoicesSchema,
  ApprovalsSchema,
  AuditPageSchema,
  CatalogueModulesSchema,
  ChangeResultSchema,
  ConsoleSearchSchema,
  CountryPackDetailSchema,
  CountryPacksSchema,
  DoneSchema,
  HealthResponseSchema,
  LoginResponseSchema,
  MeAccessSchema,
  MembershipsSchema,
  MeSchema,
  PartyActivitySchema,
  PartyDetailSchema,
  PartyDuplicatesSchema,
  PartyMembersSchema,
  PartyPageSchema,
  PlanSchema,
  PlansSchema,
  ProblemDetailsSchema,
  RecoveryCodesSchema,
  SessionsSchema,
  SignedInSchema,
  StaffAccessSchema,
  StaffEnrolledSchema,
  StaffListSchema,
  StaffMemberSchema,
  StaffMeSchema,
  StaffSetupInfoSchema,
  TemplateDetailSchema,
  TemplateDiffSchema,
  TemplatesSchema,
  TotpEnrolmentSchema,
  type AnnualBudgetCreate,
  type Approval,
  type BudgetHeadInput,
  type BudgetProposalInput,
  type BudgetProposalListQuery,
  type BudgetScenarioCopy,
  type BudgetScenarioInput,
  type BudgetScenarioLinesInput,
  type BudgetScenarioListQuery,
  type CostCentreInput,
  type DepartmentInput,
  type DistributionMethodInput,
  type CountryPackDraftUpdateSchema,
  type FeatureDisplayPatchSchema,
  type ModuleDisplayPatchSchema,
  type PartyDuplicateQuery,
  type PartyInput,
  type PartyKind,
  type PartyRole,
  type PartyStatus,
  type PlanUpsertSchema,
  type PricesSchema,
  type ProblemDetails,
  type StaffRoleKey,
  type TemplateDraftUpdateSchema,
} from '@erp/contracts';
import type { z } from 'zod';

// The typed API client (Part 10 §10.3, Part 11 §11.10), built on the shared contracts: every
// response is checked against its schema, every error arrives as an ApiError carrying the
// RFC 9457 problem. Used by the web app, the Platform Console and the desktop main process.

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly problem: ProblemDetails | null,
  ) {
    super(problem?.detail ?? problem?.title ?? `API returned ${status}`);
    this.name = 'ApiError';
  }

  get code(): string | undefined {
    return this.problem?.code;
  }
}

export type SdkOptions = {
  /** The API origin, for example http://localhost:3000. */
  baseUrl: string;
  /** `desktop` makes the API return the refresh token in the body (main process only). */
  client?: 'web' | 'desktop';
  /**
   * Whether calls carry cookies. The desktop app's window sends a bearer token only (the API
   * lets it in without credentials); a browser sends the refresh cookie. Default: omit for the
   * desktop client, include otherwise.
   */
  credentials?: 'omit' | 'include';
  fetch?: typeof fetch;
  /** The current access token, for routes that need one. */
  getAccessToken?: () => Promise<string | null>;
  /** Called once when an authorized call answers 401; true means "retry with a new token". */
  onUnauthorized?: () => Promise<boolean>;
  /** The X-Access-Version of a company response, so the client can tell when access changed. */
  onAccessVersion?: (version: number) => void;
};

type Call = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  query?: Record<string, string | undefined>;
  headers?: Record<string, string>;
};

/** GET /parties filters (Part 11 §11.9); archived: true lists only archived parties. */
export type PartyListParams = {
  q?: string;
  role?: PartyRole;
  kind?: PartyKind;
  status?: PartyStatus;
  archived?: boolean;
  tag?: string;
  limit?: number;
  cursor?: string;
};

/** Filters of a master list (departments, cost centres, budget heads); archived lists only those. */
export type MasterListParams = { q?: string; archived?: boolean };

function listQuery(params: MasterListParams = {}): Record<string, string | undefined> {
  return { q: params.q?.trim() || undefined, archived: params.archived ? 'true' : undefined };
}

function proposalQuery(params: BudgetProposalListQuery = {}): Record<string, string | undefined> {
  return {
    fiscal_year: params.fiscal_year === undefined ? undefined : String(params.fiscal_year),
    department_id: params.department_id,
    status: params.status,
  };
}

function partyQuery(params: PartyListParams): Record<string, string | undefined> {
  return {
    q: params.q?.trim() || undefined,
    role: params.role,
    kind: params.kind,
    status: params.status,
    archived: params.archived ? 'true' : undefined,
    tag: params.tag,
    limit: params.limit === undefined ? undefined : String(params.limit),
    cursor: params.cursor,
  };
}

export function createSdk(options: SdkOptions) {
  const doFetch: typeof fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));

  async function call<S extends z.ZodType>(
    path: string,
    schema: S,
    c: Call = {},
  ): Promise<z.infer<S>> {
    return (await exchange(path, c, (text) => schema.parse(text ? JSON.parse(text) : undefined)))
      .body;
  }

  /** A call that also returns the ETag, for records edited with If-Match. */
  async function callWithEtag<S extends z.ZodType>(path: string, schema: S, c: Call = {}) {
    const { body, response } = await exchange(path, c, (text) => schema.parse(JSON.parse(text)));
    return { body: body as z.infer<S>, etag: response.headers.get('etag') ?? '' };
  }

  async function exchange<T>(path: string, c: Call, parse: (text: string) => T) {
    const send = async () => {
      const headers: Record<string, string> = { accept: 'application/json', ...c.headers };
      if (c.body !== undefined) headers['content-type'] = 'application/json';
      if (options.client === 'desktop') headers['x-erp-client'] = 'desktop';
      if (c.auth) {
        const token = await options.getAccessToken?.();
        if (token) headers.authorization = `Bearer ${token}`;
      }
      const url = new URL(path, options.baseUrl);
      for (const [k, v] of Object.entries(c.query ?? {}))
        if (v !== undefined) url.searchParams.set(k, v);
      return doFetch(url, {
        method: c.method ?? (c.body !== undefined ? 'POST' : 'GET'),
        headers,
        body: c.body !== undefined ? JSON.stringify(c.body) : undefined,
        // The web app's refresh cookie travels with the auth routes (httpOnly, SameSite=Strict).
        credentials: options.credentials ?? (options.client === 'desktop' ? 'omit' : 'include'),
      });
    };
    let response = await send();
    if (response.status === 401 && c.auth && (await options.onUnauthorized?.())) {
      response = await send();
    }
    const version = response.headers.get(ACCESS_VERSION_HEADER);
    if (version !== null && Number.isInteger(Number(version))) {
      options.onAccessVersion?.(Number(version));
    }
    const text = await response.text();
    if (!response.ok) {
      let json: unknown;
      try {
        json = text ? JSON.parse(text) : undefined;
      } catch {
        json = undefined;
      }
      const problem = ProblemDetailsSchema.safeParse(json);
      throw new ApiError(response.status, problem.success ? problem.data : null);
    }
    return { body: parse(text), response };
  }

  const app = '/api/v1';
  const platform = '/api/platform/v1';
  const at = (base: string, id: string, action = '') =>
    `${base}/${encodeURIComponent(id)}${action ? `/${action}` : ''}`;
  const withVersion = (ifMatch: string) => ({ 'if-match': ifMatch });

  /** List, create, save (If-Match), archive and restore for a master record with a code. */
  function masterCalls<L extends z.ZodType, R extends z.ZodType, I>(
    base: string,
    listSchema: L,
    recordSchema: R,
  ) {
    return {
      list: (params: MasterListParams = {}) =>
        call(base, listSchema, { query: listQuery(params), auth: true }),
      create: (body: I) => callWithEtag(base, recordSchema, { body, auth: true }),
      update: (id: string, body: I, ifMatch: string) =>
        callWithEtag(at(base, id), recordSchema, {
          method: 'PUT',
          body,
          auth: true,
          headers: withVersion(ifMatch),
        }),
      archive: (id: string, ifMatch: string) =>
        callWithEtag(at(base, id, 'archive'), recordSchema, {
          body: {},
          auth: true,
          headers: withVersion(ifMatch),
        }),
      restore: (id: string, ifMatch: string) =>
        callWithEtag(at(base, id, 'restore'), recordSchema, {
          body: {},
          auth: true,
          headers: withVersion(ifMatch),
        }),
    };
  }

  /** A workflow step on a record: POST {base}/{id}/{action} with If-Match. */
  const step =
    <R extends z.ZodType>(base: string, schema: R, action: string) =>
    (id: string, ifMatch: string, remark?: string) =>
      callWithEtag(at(base, id, action), schema, {
        body: remark === undefined ? {} : { remark: remark.trim() || null },
        auth: true,
        headers: withVersion(ifMatch),
      });

  const proposals = `${app}/finance/budget-proposals`;
  const annual = `${app}/finance/annual-budgets`;
  const scenarios = `${app}/finance/budget-scenarios`;
  const tokenBody = (refreshToken?: string) =>
    refreshToken ? { refresh_token: refreshToken } : {};

  return {
    health: () => call(`${app}/health`, HealthResponseSchema),

    auth: {
      login: (body: { email: string; password: string; device_id?: string }) =>
        call(`${app}/auth/login`, LoginResponseSchema, { body }),
      verifyMfa: (body: { challenge: string; code?: string; recovery_code?: string }) =>
        call(`${app}/auth/mfa/verify`, SignedInSchema, { body }),
      refresh: (refreshToken?: string) =>
        call(`${app}/auth/refresh`, SignedInSchema, { body: tokenBody(refreshToken) }),
      logout: (refreshToken?: string) =>
        call(`${app}/auth/logout`, DoneSchema, { body: tokenBody(refreshToken), auth: true }),
      logoutAll: () => call(`${app}/auth/logout-all`, DoneSchema, { body: {}, auth: true }),
      switchCompany: (membershipId: string) =>
        call(`${app}/auth/switch`, SignedInSchema, {
          body: { membership_id: membershipId },
          auth: true,
        }),
      stepUp: (body: { code?: string; recovery_code?: string }) =>
        call(`${app}/auth/step-up`, DoneSchema, { body, auth: true }),
      forgotPassword: (email: string) =>
        call(`${app}/auth/password/forgot`, AcceptedSchema, { body: { email } }),
      resetPassword: (token: string, password: string) =>
        call(`${app}/auth/password/reset`, DoneSchema, { body: { token, password } }),
      confirmEmail: (token: string) =>
        call(`${app}/auth/email/confirm`, DoneSchema, { body: { token } }),
    },

    me: {
      get: () => call(`${app}/me`, MeSchema, { auth: true }),
      /** Features, permissions with scopes, menu and version in the current company. */
      access: () => call(`${app}/me/access`, MeAccessSchema, { auth: true }),
      memberships: () => call(`${app}/me/memberships`, MembershipsSchema, { auth: true }),
      sessions: () => call(`${app}/me/sessions`, SessionsSchema, { auth: true }),
      revokeSession: (id: string) =>
        call(`${app}/me/sessions/${encodeURIComponent(id)}`, DoneSchema, {
          method: 'DELETE',
          auth: true,
        }),
      changePassword: (current: string, next: string) =>
        call(`${app}/me/password`, DoneSchema, {
          body: { current_password: current, new_password: next },
          auth: true,
        }),
      startTotp: () => call(`${app}/me/mfa/totp`, TotpEnrolmentSchema, { body: {}, auth: true }),
      confirmTotp: (code: string) =>
        call(`${app}/me/mfa/totp/confirm`, RecoveryCodesSchema, { body: { code }, auth: true }),
      disableMfa: () => call(`${app}/me/mfa`, DoneSchema, { method: 'DELETE', auth: true }),
      newRecoveryCodes: () =>
        call(`${app}/me/mfa/recovery-codes`, RecoveryCodesSchema, { body: {}, auth: true }),
      changeEmail: (newEmail: string, password: string) =>
        call(`${app}/me/email`, AcceptedSchema, {
          body: { new_email: newEmail, password },
          auth: true,
        }),
    },

    /** Parties (Part 06 §6.2.1): the persons and organizations the company deals with. */
    parties: {
      list: (params: PartyListParams = {}) =>
        call(`${app}/parties`, PartyPageSchema, { query: partyQuery(params), auth: true }),
      get: (id: string) =>
        callWithEtag(`${app}/parties/${encodeURIComponent(id)}`, PartyDetailSchema, {
          auth: true,
        }),
      create: (body: PartyInput) =>
        callWithEtag(`${app}/parties`, PartyDetailSchema, { body, auth: true }),
      /** Saves the whole record; `ifMatch` is the ETag of the version that was read. */
      update: (id: string, body: PartyInput, ifMatch: string) =>
        callWithEtag(`${app}/parties/${encodeURIComponent(id)}`, PartyDetailSchema, {
          method: 'PUT',
          body,
          auth: true,
          headers: { 'if-match': ifMatch },
        }),
      archive: (id: string, ifMatch: string, reason?: string) =>
        callWithEtag(`${app}/parties/${encodeURIComponent(id)}/archive`, PartyDetailSchema, {
          body: { reason: reason ?? null },
          auth: true,
          headers: { 'if-match': ifMatch },
        }),
      restore: (id: string, ifMatch: string) =>
        callWithEtag(`${app}/parties/${encodeURIComponent(id)}/restore`, PartyDetailSchema, {
          body: {},
          auth: true,
          headers: { 'if-match': ifMatch },
        }),
      activity: (id: string) =>
        call(`${app}/parties/${encodeURIComponent(id)}/activity`, PartyActivitySchema, {
          auth: true,
        }),
      duplicates: (body: PartyDuplicateQuery) =>
        call(`${app}/parties/duplicates`, PartyDuplicatesSchema, { body, auth: true }),
      accountManagers: () =>
        call(`${app}/parties/account-managers`, PartyMembersSchema, { auth: true }),
      /** The filtered list as CSV text, sensitive values masked as on screen. */
      exportCsv: async (params: PartyListParams = {}) =>
        (
          await exchange(
            `${app}/parties/export`,
            { query: partyQuery(params), auth: true, headers: { accept: 'text/csv' } },
            (text) => text,
          )
        ).body,
    },

    /** Departments with their head, and cost centres (Part 04 §4.7, core.org). */
    org: {
      departments: masterCalls<typeof DepartmentsSchema, typeof DepartmentSchema, DepartmentInput>(
        `${app}/admin/departments`,
        DepartmentsSchema,
        DepartmentSchema,
      ),
      /** Active members who can head a department. */
      members: () => call(`${app}/admin/departments/members`, MemberChoicesSchema, { auth: true }),
      costCentres: masterCalls<typeof CostCentresSchema, typeof CostCentreSchema, CostCentreInput>(
        `${app}/admin/cost-centres`,
        CostCentresSchema,
        CostCentreSchema,
      ),
    },

    /** Budget setup (finance.budgets): heads, department proposals and the annual budget. */
    budgets: {
      heads: masterCalls<typeof BudgetHeadsSchema, typeof BudgetHeadSchema, BudgetHeadInput>(
        `${app}/finance/budget-heads`,
        BudgetHeadsSchema,
        BudgetHeadSchema,
      ),
      proposals: {
        list: (params: BudgetProposalListQuery = {}) =>
          call(proposals, BudgetProposalsSchema, { query: proposalQuery(params), auth: true }),
        get: (id: string) => callWithEtag(at(proposals, id), BudgetProposalSchema, { auth: true }),
        create: (body: BudgetProposalInput) =>
          callWithEtag(proposals, BudgetProposalSchema, { body, auth: true }),
        update: (id: string, body: BudgetProposalInput, ifMatch: string) =>
          callWithEtag(at(proposals, id), BudgetProposalSchema, {
            method: 'PUT',
            body,
            auth: true,
            headers: withVersion(ifMatch),
          }),
        remove: async (id: string, ifMatch: string) => {
          await exchange(
            at(proposals, id),
            { method: 'DELETE', auth: true, headers: withVersion(ifMatch) },
            () => undefined,
          );
        },
        /** Sent by the department's head. */
        submit: (id: string, ifMatch: string) =>
          step(proposals, BudgetProposalSchema, 'submit')(id, ifMatch),
        approve: step(proposals, BudgetProposalSchema, 'approve'),
        /** Back to the department; the remark (the reason) is required. */
        return: step(proposals, BudgetProposalSchema, 'return'),
      },
      annual: {
        list: () => call(annual, AnnualBudgetsSchema, { auth: true }),
        get: (id: string) => callWithEtag(at(annual, id), AnnualBudgetSchema, { auth: true }),
        create: (body: AnnualBudgetCreate) =>
          callWithEtag(annual, AnnualBudgetSchema, { body, auth: true }),
        submit: (id: string, ifMatch: string) =>
          step(annual, AnnualBudgetSchema, 'submit')(id, ifMatch),
        approve: step(annual, AnnualBudgetSchema, 'approve'),
        return: step(annual, AnnualBudgetSchema, 'return'),
      },
      /** Twelve monthly percentages (July first) that spread a yearly amount. */
      methods: masterCalls<
        typeof DistributionMethodsSchema,
        typeof DistributionMethodSchema,
        DistributionMethodInput
      >(
        `${app}/finance/budget-distribution-methods`,
        DistributionMethodsSchema,
        DistributionMethodSchema,
      ),
      /** Versions of a fiscal year's budget, each with its budget lines spread over the months. */
      scenarios: {
        list: (params: BudgetScenarioListQuery = {}) =>
          call(scenarios, BudgetScenariosSchema, {
            query: {
              fiscal_year:
                params.fiscal_year === undefined ? undefined : String(params.fiscal_year),
              archived: params.archived === 'true' ? 'true' : undefined,
            },
            auth: true,
          }),
        get: (id: string) => callWithEtag(at(scenarios, id), BudgetScenarioSchema, { auth: true }),
        create: (body: BudgetScenarioInput) =>
          callWithEtag(scenarios, BudgetScenarioSchema, { body, auth: true }),
        update: (id: string, body: BudgetScenarioInput, ifMatch: string) =>
          callWithEtag(at(scenarios, id), BudgetScenarioSchema, {
            method: 'PUT',
            body,
            auth: true,
            headers: withVersion(ifMatch),
          }),
        /** Saves the whole budget of the scenario; each line is spread over the months. */
        saveLines: (id: string, body: BudgetScenarioLinesInput, ifMatch: string) =>
          callWithEtag(at(scenarios, id, 'lines'), BudgetScenarioSchema, {
            method: 'PUT',
            body,
            auth: true,
            headers: withVersion(ifMatch),
          }),
        loadAnnualBudget: (id: string, ifMatch: string, distributionMethodId: string | null) =>
          callWithEtag(at(scenarios, id, 'load-annual-budget'), BudgetScenarioSchema, {
            body: { distribution_method_id: distributionMethodId },
            auth: true,
            headers: withVersion(ifMatch),
          }),
        copy: (id: string, body: BudgetScenarioCopy) =>
          callWithEtag(at(scenarios, id, 'copy'), BudgetScenarioSchema, { body, auth: true }),
        makeMain: (id: string, ifMatch: string) =>
          callWithEtag(at(scenarios, id, 'main'), BudgetScenarioSchema, {
            body: {},
            auth: true,
            headers: withVersion(ifMatch),
          }),
        archive: (id: string, ifMatch: string) =>
          callWithEtag(at(scenarios, id, 'archive'), BudgetScenarioSchema, {
            body: {},
            auth: true,
            headers: withVersion(ifMatch),
          }),
        restore: (id: string, ifMatch: string) =>
          callWithEtag(at(scenarios, id, 'restore'), BudgetScenarioSchema, {
            body: {},
            auth: true,
            headers: withVersion(ifMatch),
          }),
      },
    },

    staff: {
      login: (body: { email: string; password: string; device_id?: string }) =>
        call(`${platform}/auth/login`, LoginResponseSchema, { body }),
      verifyMfa: (body: { challenge: string; code?: string; recovery_code?: string }) =>
        call(`${platform}/auth/mfa/verify`, SignedInSchema, { body }),
      enrol: (challenge: string, code: string) =>
        call(`${platform}/auth/mfa/enrol`, StaffEnrolledSchema, { body: { challenge, code } }),
      refresh: (refreshToken?: string) =>
        call(`${platform}/auth/refresh`, SignedInSchema, { body: tokenBody(refreshToken) }),
      logout: (refreshToken?: string) =>
        call(`${platform}/auth/logout`, DoneSchema, { body: tokenBody(refreshToken), auth: true }),
      setupInfo: (token: string) =>
        call(`${platform}/auth/setup`, StaffSetupInfoSchema, { query: { token } }),
      setup: (token: string, password: string) =>
        call(`${platform}/auth/setup`, DoneSchema, { body: { token, password } }),
      me: () => call(`${platform}/me`, StaffMeSchema, { auth: true }),
    },

    /** Platform Console (Part 11 §11.10.3); every call needs a staff token. */
    console: {
      access: () => call(`${platform}/me/access`, StaffAccessSchema, { auth: true }),
      stepUp: (body: { code?: string; recovery_code?: string }) =>
        call(`${platform}/me/step-up`, DoneSchema, { body, auth: true }),
      search: (q: string) =>
        call(`${platform}/search`, ConsoleSearchSchema, { query: { q }, auth: true }),
      staff: {
        list: () => call(`${platform}/staff`, StaffListSchema, { auth: true }),
        invite: (body: { email: string; name: string; roles: StaffRoleKey[]; reason: string }) =>
          call(`${platform}/staff`, StaffMemberSchema, { body, auth: true }),
        roles: (id: string, roles: StaffRoleKey[], reason: string) =>
          call(`${platform}/staff/${encodeURIComponent(id)}/roles`, StaffMemberSchema, {
            method: 'PUT',
            body: { roles, reason },
            auth: true,
          }),
        deactivate: (id: string, reason: string) =>
          call(`${platform}/staff/${encodeURIComponent(id)}/deactivate`, StaffMemberSchema, {
            body: { reason },
            auth: true,
          }),
        setupLink: (id: string, reason: string) =>
          call(`${platform}/staff/${encodeURIComponent(id)}/setup-link`, DoneSchema, {
            body: { reason },
            auth: true,
          }),
      },
      catalogue: {
        modules: () =>
          call(`${platform}/catalogue/modules`, CatalogueModulesSchema, { auth: true }),
        patchModule: (key: string, body: z.input<typeof ModuleDisplayPatchSchema>) =>
          call(`${platform}/catalogue/modules/${encodeURIComponent(key)}`, DoneSchema, {
            method: 'PATCH',
            body,
            auth: true,
          }),
        patchFeature: (key: string, body: z.input<typeof FeatureDisplayPatchSchema>) =>
          call(`${platform}/catalogue/features/${encodeURIComponent(key)}`, DoneSchema, {
            method: 'PATCH',
            body,
            auth: true,
          }),
        plans: () => call(`${platform}/catalogue/plans`, PlansSchema, { auth: true }),
        upsertPlan: (body: z.input<typeof PlanUpsertSchema>, ifMatch?: string) =>
          call(`${platform}/catalogue/plans`, PlanSchema, {
            method: 'PUT',
            body,
            auth: true,
            headers: ifMatch ? { 'if-match': ifMatch } : undefined,
          }),
        prices: (
          kind: 'plans' | 'addons',
          key: string,
          prices: z.input<typeof PricesSchema>,
          reason: string,
        ) =>
          call(
            `${platform}/catalogue/${kind}/${encodeURIComponent(key)}/prices`,
            ChangeResultSchema,
            {
              body: { prices, reason },
              auth: true,
            },
          ),
        archive: (kind: 'plans' | 'addons', key: string, reason: string) =>
          call(`${platform}/catalogue/${kind}/${encodeURIComponent(key)}/archive`, DoneSchema, {
            body: { reason },
            auth: true,
          }),
      },
      templates: {
        list: () => call(`${platform}/catalogue/templates`, TemplatesSchema, { auth: true }),
        get: (key: string, version: string) =>
          callWithEtag(
            `${platform}/catalogue/templates/${encodeURIComponent(key)}/${version}`,
            TemplateDetailSchema,
            { auth: true },
          ),
        createDraft: (
          key: string,
          body: { version: string; from_version: string; reason: string },
        ) =>
          call(
            `${platform}/catalogue/templates/${encodeURIComponent(key)}/drafts`,
            TemplateDetailSchema,
            { body, auth: true },
          ),
        update: (
          key: string,
          version: string,
          body: z.input<typeof TemplateDraftUpdateSchema>,
          ifMatch: string,
        ) =>
          callWithEtag(
            `${platform}/catalogue/templates/${encodeURIComponent(key)}/${version}`,
            TemplateDetailSchema,
            {
              method: 'PUT',
              body,
              auth: true,
              headers: { 'if-match': ifMatch },
            },
          ),
        publish: (key: string, version: string, reason: string) =>
          call(
            `${platform}/catalogue/templates/${encodeURIComponent(key)}/${version}/publish`,
            ChangeResultSchema,
            {
              body: { reason },
              auth: true,
            },
          ),
        deprecate: (key: string, version: string, reason: string) =>
          call(
            `${platform}/catalogue/templates/${encodeURIComponent(key)}/${version}/deprecate`,
            DoneSchema,
            {
              body: { reason },
              auth: true,
            },
          ),
        diff: (key: string, from: string, to: string) =>
          call(
            `${platform}/catalogue/templates/${encodeURIComponent(key)}/diff`,
            TemplateDiffSchema,
            {
              query: { from, to },
              auth: true,
            },
          ),
      },
      countryPacks: {
        list: () => call(`${platform}/catalogue/country-packs`, CountryPacksSchema, { auth: true }),
        get: (country: string, version: string) =>
          callWithEtag(
            `${platform}/catalogue/country-packs/${encodeURIComponent(country)}/${version}`,
            CountryPackDetailSchema,
            { auth: true },
          ),
        createDraft: (
          country: string,
          body: { version: string; from_version: string; reason: string },
        ) =>
          call(
            `${platform}/catalogue/country-packs/${encodeURIComponent(country)}/drafts`,
            CountryPackDetailSchema,
            { body, auth: true },
          ),
        update: (
          country: string,
          version: string,
          body: z.input<typeof CountryPackDraftUpdateSchema>,
          ifMatch: string,
        ) =>
          callWithEtag(
            `${platform}/catalogue/country-packs/${encodeURIComponent(country)}/${version}`,
            CountryPackDetailSchema,
            {
              method: 'PUT',
              body,
              auth: true,
              headers: { 'if-match': ifMatch },
            },
          ),
        publish: (country: string, version: string, reason: string) =>
          call(
            `${platform}/catalogue/country-packs/${encodeURIComponent(country)}/${version}/publish`,
            ChangeResultSchema,
            {
              body: { reason },
              auth: true,
            },
          ),
      },
      approvals: {
        list: (status?: Approval['status']) =>
          call(`${platform}/approvals`, ApprovalsSchema, { query: { status }, auth: true }),
        approve: (id: string, note?: string) =>
          call(`${platform}/approvals/${encodeURIComponent(id)}/approve`, DoneSchema, {
            body: { note },
            auth: true,
          }),
        reject: (id: string, note: string) =>
          call(`${platform}/approvals/${encodeURIComponent(id)}/reject`, DoneSchema, {
            body: { note },
            auth: true,
          }),
        cancel: (id: string) =>
          call(`${platform}/approvals/${encodeURIComponent(id)}/cancel`, DoneSchema, {
            body: {},
            auth: true,
          }),
      },
      audit: {
        list: (query: AuditFilter = {}) =>
          call(`${platform}/audit`, AuditPageSchema, { query, auth: true }),
        /** The CSV export (Owner and Auditor), as text. */
        exportCsv: async (query: AuditFilter = {}) =>
          (
            await exchange(
              `${platform}/audit/export`,
              { query, auth: true, headers: { accept: 'text/csv' } },
              (t) => t,
            )
          ).body,
      },
    },
  };
}

/** Filters of the platform audit log (all optional). */
export type AuditFilter = {
  limit?: string;
  cursor?: string;
  actor?: string;
  action?: string;
  target_type?: string;
  target_id?: string;
  from?: string;
  to?: string;
};

export type Sdk = ReturnType<typeof createSdk>;

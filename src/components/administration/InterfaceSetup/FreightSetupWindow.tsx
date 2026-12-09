import React, { useEffect, useState } from 'react';
import { Truck } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useLookup, firstError } from '../../../hooks/useLookup';
import { useUiConfig } from '../../../hooks/useUiConfig';
import {
  freightApi, type FreightCharge, type FreightChargePayload, type FreightDistributionMethod,
} from '../../../api/setup.api';
import { accountsApi, taxCodesApi, type Account, type TaxCode } from '../../../api/financials.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const DISTRIBUTION: { value: FreightDistributionMethod; label: string }[] = [
  { value: 'NONE', label: 'Not distributed' },
  { value: 'EQUALLY', label: 'Equally across lines' },
  { value: 'QUANTITY', label: 'By quantity' },
  { value: 'VOLUME', label: 'By volume' },
  { value: 'WEIGHT', label: 'By weight' },
  { value: 'ROW_TOTAL', label: 'By line total' },
];

const distributionLabel = (m: FreightDistributionMethod) => DISTRIBUTION.find((d) => d.value === m)?.label ?? m;

const emptyForm = {
  code: '', name: '', revenueAccountId: '', expenseAccountId: '', taxCodeId: '',
  distributionMethod: 'NONE' as FreightDistributionMethod, defaultAmount: '0', isActive: true,
};

type Coded = { id: string; code: string; name: string } | null | undefined;
const coded = (r: Coded) => (r ? `${r.code} — ${r.name}` : '');

export const FreightSetupWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const ui = useUiConfig('administration.freight');
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<FreightCharge, FreightChargePayload>('freight', freightApi, { label: (f) => f.name });
  const accounts = useLookup<Account>('accounts', () => accountsApi.getAll({ take: 2000 }), { enabled: show });
  const taxCodes = useLookup<TaxCode>('tax codes', () => taxCodesApi.getAll({ take: 500 }), { enabled: show });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      const f = crud.selected;
      setForm({
        code: f.code, name: f.name,
        revenueAccountId: f.revenueAccountId ?? '', expenseAccountId: f.expenseAccountId ?? '',
        taxCodeId: f.taxCodeId ?? '', distributionMethod: f.distributionMethod,
        defaultAmount: String(f.defaultAmount ?? 0), isActive: f.isActive,
      });
    }
  }, [crud.mode, crud.selected]);

  // Only accounts that can take a posting; the one already chosen stays listed so it can be seen and changed.
  const postable = (keep: string) =>
    accounts.items.filter((a) => (!a.isTitle && a.isActive) || a.id === keep);

  const save = () => {
    if (!form.code.trim() || !form.name.trim()) {
      crud.setError('Code and name are required.');
      return;
    }
    const amount = Number(form.defaultAmount || 0);
    if (!Number.isFinite(amount) || amount < 0) {
      crud.setError('The default amount must be zero or more.');
      return;
    }
    crud.save({
      code: form.code.trim(),
      name: form.name.trim(),
      revenueAccountId: form.revenueAccountId || null,
      expenseAccountId: form.expenseAccountId || null,
      taxCodeId: form.taxCodeId || null,
      distributionMethod: form.distributionMethod,
      defaultAmount: amount,
      isActive: form.isActive,
    } as unknown as FreightChargePayload);
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const f = crud.selected as (FreightCharge & { revenueAccount?: Coded; expenseAccount?: Coded; taxCode?: Coded }) | null;

  return (
    <ClassicWindow
      title="Freight - Setup"
      icon={<Truck className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={760}
      minHeight={440}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => f && crud.openEdit(f)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!f}
            canDelete={!!f}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <StatusNote error={firstError(crud.error, accounts.error, taxCodes.error)} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} freight charge{crud.rows.length === 1 ? '' : 's'}</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={f?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No freight charges yet. Click New to add one."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', render: (r) => r.name },
            { header: 'Distribution', id: 'distribution', render: (r) => distributionLabel(r.distributionMethod) },
            { header: 'Default Amount', id: 'defaultAmount', align: 'right', render: (r) => Number(r.defaultAmount ?? 0).toFixed(2) },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane title={crud.mode === 'new' ? 'New Freight Charge' : crud.mode === 'edit' ? `Edit — ${f?.name}` : 'Details'}>
          {!isForm && !f && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a freight charge, or click New.</div>}
          {!isForm && f && (
            <>
              <FieldRow label="Code">{f.code}</FieldRow>
              <FieldRow label="Name">{f.name}</FieldRow>
              <FieldRow label="Revenue Account">{coded(f.revenueAccount)}</FieldRow>
              <FieldRow label="Expense Account">{coded(f.expenseAccount)}</FieldRow>
              {ui.showField('taxCode') && <FieldRow label="Tax Code">{coded(f.taxCode)}</FieldRow>}
              <FieldRow label="Distribution">{distributionLabel(f.distributionMethod)}</FieldRow>
              {ui.showField('defaultAmount') && <FieldRow label="Default Amount">{Number(f.defaultAmount ?? 0).toFixed(2)}</FieldRow>}
              <FieldRow label="Status"><ActiveBadge active={f.isActive} /></FieldRow>
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Code" required>
                <ClassicInput value={form.code} maxLength={20} onChange={(e) => setForm((s) => ({ ...s, code: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} className="w-full" />
              </FieldRow>
              <FieldRow label="Revenue Account">
                <ClassicSel value={form.revenueAccountId} onChange={(e) => setForm((s) => ({ ...s, revenueAccountId: e.target.value }))} className="w-full">
                  <option value="">—</option>
                  {postable(form.revenueAccountId).map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Expense Account">
                <ClassicSel value={form.expenseAccountId} onChange={(e) => setForm((s) => ({ ...s, expenseAccountId: e.target.value }))} className="w-full">
                  <option value="">—</option>
                  {postable(form.expenseAccountId).map((a) => <option key={a.id} value={a.id}>{a.code} — {a.name}</option>)}
                </ClassicSel>
              </FieldRow>
              {ui.showField('taxCode') && (
                <FieldRow label="Tax Code">
                  <ClassicSel value={form.taxCodeId} onChange={(e) => setForm((s) => ({ ...s, taxCodeId: e.target.value }))} className="w-full">
                    <option value="">—</option>
                    {taxCodes.items.filter((t) => t.isActive || t.id === form.taxCodeId).map((t) => (
                      <option key={t.id} value={t.id}>{t.code} — {t.name}</option>
                    ))}
                  </ClassicSel>
                </FieldRow>
              )}
              <FieldRow label="Distribution">
                <ClassicSel
                  value={form.distributionMethod}
                  onChange={(e) => setForm((s) => ({ ...s, distributionMethod: e.target.value as FreightDistributionMethod }))}
                  className="w-full"
                >
                  {DISTRIBUTION.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                </ClassicSel>
              </FieldRow>
              {ui.showField('defaultAmount') && (
                <FieldRow label="Default Amount">
                  <ClassicInput
                    type="number" min={0} step="0.01" value={form.defaultAmount}
                    onChange={(e) => setForm((s) => ({ ...s, defaultAmount: e.target.value }))}
                    className="w-[120px] text-right"
                  />
                </FieldRow>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((s) => ({ ...s, isActive: e.target.checked }))} />
              </FieldRow>
              <div className="text-[10px] text-gray-500 mt-1">
                Sales and purchasing documents add these charges when their stages are built.
              </div>
              <div className="flex gap-2 mt-3">
                <YellowBtn onClick={save} disabled={crud.isBusy}>{crud.isBusy ? 'Saving…' : 'Save'}</YellowBtn>
                <GreyBtn onClick={crud.cancel}>Cancel</GreyBtn>
              </div>
            </>
          )}
        </DetailPane>
      </div>
    </ClassicWindow>
  );
};

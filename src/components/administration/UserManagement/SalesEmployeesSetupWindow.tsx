import React, { useEffect, useState } from 'react';
import { UserCheck } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useLookup, firstError } from '../../../hooks/useLookup';
import { useUiConfig } from '../../../hooks/useUiConfig';
import { useAuth } from '../../../context/AuthContext';
import {
  salesEmployeesApi, territoriesApi, commissionGroupsApi,
  type SalesEmployee, type Territory, type CommissionGroup,
} from '../../../api/crm.api';
import { usersApi, type User } from '../../../api/users.api';
import { employeesCrudApi, type Employee } from '../../../api/employees.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const emptyForm = {
  code: '', name: '', jobTitle: '', commissionGroupId: '', commissionPercent: '', territoryId: '',
  telephone: '', mobile: '', fax: '', email: '', remarks: '', isActive: true, userId: '', employeeId: '',
};
type Form = typeof emptyForm;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const SalesEmployeesSetupWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId, hasPermission } = useAuth();
  const ui = useUiConfig('administration.sales_employees');
  const [form, setForm] = useState<Form>(emptyForm);
  const crud = useCrudResource<SalesEmployee>('sales-employees', salesEmployeesApi, { label: (s) => s.name });
  const canSeeUsers = hasPermission('administration.view');
  const canSeeEmployees = hasPermission('hr.view');
  const territories = useLookup<Territory>('territories', () => territoriesApi.getAll({ take: 500 }), { enabled: show });
  const groups = useLookup<CommissionGroup>('commission groups', () => commissionGroupsApi.getAll({ take: 500 }), { enabled: show });
  const users = useLookup<User>('users', () => usersApi.getAll(activeCompanyId ?? undefined), { enabled: show && canSeeUsers });
  const employees = useLookup<Employee>('employees', () => employeesCrudApi.getAll({ take: 1000 }), { enabled: show && canSeeEmployees });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      const s = crud.selected;
      setForm({
        code: s.code, name: s.name, jobTitle: s.jobTitle ?? '',
        commissionGroupId: s.commissionGroupId ?? '',
        commissionPercent: s.commissionPercent != null ? String(s.commissionPercent) : '',
        territoryId: s.territoryId ?? '', telephone: s.telephone ?? '', mobile: s.mobile ?? '',
        fax: s.fax ?? '', email: s.email ?? '', remarks: s.remarks ?? '', isActive: s.isActive,
        userId: s.userId ?? '', employeeId: s.employeeId ?? '',
      });
    }
  }, [crud.mode, crud.selected]);

  const save = () => {
    if (!form.code.trim() || !form.name.trim()) return crud.setError('Code and name are required.');
    if (form.email && !EMAIL.test(form.email.trim())) return crud.setError('The e-mail address is not valid.');
    let pct: number | null = null;
    if (form.commissionPercent.trim() !== '') {
      pct = Number(form.commissionPercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) return crud.setError('Commission % must be between 0 and 100.');
    }
    const text = (v: string) => v.trim() || null;
    crud.save({
      code: form.code.trim(), name: form.name.trim(), jobTitle: text(form.jobTitle),
      commissionGroupId: form.commissionGroupId || null, commissionPercent: pct, territoryId: form.territoryId || null,
      telephone: text(form.telephone), mobile: text(form.mobile), fax: text(form.fax),
      email: text(form.email), remarks: text(form.remarks), isActive: form.isActive,
      ...(canSeeUsers ? { userId: form.userId || null } : {}),
      ...(canSeeEmployees ? { employeeId: form.employeeId || null } : {}),
    } as unknown as Partial<SalesEmployee>);
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const s = crud.selected;
  const input = (key: keyof Form, max: number, label: string, id?: string, required?: boolean) =>
    (!id || ui.showField(id)) && (
      <FieldRow label={label} required={required}>
        <ClassicInput value={form[key] as string} maxLength={max} className="w-full"
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} />
      </FieldRow>
    );

  return (
    <ClassicWindow
      title="Sales Employees/Buyers - Setup"
      icon={<UserCheck className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={760}
      minHeight={460}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => s && crud.openEdit(s)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!s}
            canDelete={!!s}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <StatusNote error={firstError(crud.error, territories.error, groups.error, users.error, employees.error)} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} sales employee{crud.rows.length === 1 ? '' : 's'}</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={s?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No sales employees yet. Click New to add one."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', render: (r) => r.name },
            { header: 'Territory', id: 'territory', render: (r) => r.territory?.name ?? '' },
            { header: 'Commission Group', id: 'commissionGroup', render: (r) => r.commissionGroup?.name ?? '' },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane width={340} title={crud.mode === 'new' ? 'New Sales Employee' : crud.mode === 'edit' ? `Edit — ${s?.name}` : 'Details'}>
          {!isForm && !s && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a sales employee, or click New.</div>}
          {!isForm && s && (
            <>
              <FieldRow label="Code">{s.code}</FieldRow>
              <FieldRow label="Name">{s.name}</FieldRow>
              {ui.showField('jobTitle') && <FieldRow label="Job Title">{s.jobTitle ?? ''}</FieldRow>}
              <FieldRow label="Territory">{s.territory?.name ?? ''}</FieldRow>
              <FieldRow label="Commission Group">{s.commissionGroup?.name ?? ''}</FieldRow>
              <FieldRow label="Commission %">{s.commissionPercent ?? s.commissionGroup?.commissionPercent ?? ''}</FieldRow>
              {ui.showField('email') && <FieldRow label="E-Mail">{s.email ?? ''}</FieldRow>}
              {ui.showField('user') && <FieldRow label="User">{s.user?.name ?? ''}</FieldRow>}
              {ui.showField('employee') && <FieldRow label="Employee">{s.employee?.name ?? ''}</FieldRow>}
              <FieldRow label="Status"><ActiveBadge active={s.isActive} /></FieldRow>
            </>
          )}
          {isForm && (
            <>
              {input('code', 20, 'Code', undefined, true)}
              {input('name', 100, 'Name', undefined, true)}
              {input('jobTitle', 100, 'Job Title', 'jobTitle')}
              <FieldRow label="Territory">
                <ClassicSel value={form.territoryId} onChange={(e) => setForm((f) => ({ ...f, territoryId: e.target.value }))} className="w-full">
                  <option value="">— None —</option>
                  {territories.items.filter((t) => t.isActive || t.id === form.territoryId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Commission Group">
                <ClassicSel value={form.commissionGroupId} onChange={(e) => setForm((f) => ({ ...f, commissionGroupId: e.target.value }))} className="w-full">
                  <option value="">— None —</option>
                  {groups.items.filter((g) => g.isActive || g.id === form.commissionGroupId).map((g) => (
                    <option key={g.id} value={g.id}>{g.name} ({Number(g.commissionPercent).toFixed(2)}%)</option>
                  ))}
                </ClassicSel>
              </FieldRow>
              <FieldRow label="Commission %">
                <ClassicInput type="number" min="0" max="100" step="0.01" placeholder="From group" value={form.commissionPercent}
                  onChange={(e) => setForm((f) => ({ ...f, commissionPercent: e.target.value }))} className="w-full" />
              </FieldRow>
              {input('telephone', 30, 'Telephone', 'telephone')}
              {input('mobile', 30, 'Mobile', 'mobile')}
              {input('fax', 30, 'Fax', 'fax')}
              {input('email', 254, 'E-Mail', 'email')}
              {input('remarks', 500, 'Remarks', 'remarks')}
              {canSeeUsers && ui.showField('user') && (
                <FieldRow label="User">
                  <ClassicSel value={form.userId} onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))} className="w-full">
                    <option value="">— None —</option>
                    {users.items.filter((u) => u.isActive || u.id === form.userId).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </ClassicSel>
                </FieldRow>
              )}
              {canSeeEmployees && ui.showField('employee') && (
                <FieldRow label="Employee">
                  <ClassicSel value={form.employeeId} onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))} className="w-full">
                    <option value="">— None —</option>
                    {employees.items.map((em) => <option key={em.id} value={em.id}>{em.employeeNumber ? `${em.employeeNumber} — ` : ''}{em.name}</option>)}
                  </ClassicSel>
                </FieldRow>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
              </FieldRow>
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

import React, { useEffect, useState } from 'react';
import { UserCog } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useLookup, firstError } from '../../../hooks/useLookup';
import { useAuth } from '../../../context/AuthContext';
import {
  userDefaultsApi, type UserDefaultsGroup, type CreateUserDefaultsPayload,
} from '../../../api/administration.api';
import { usersApi, type User } from '../../../api/users.api';
import { DATE_FORMAT_OPTIONS } from '../SystemInitialization/generalSettings.schema';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, ClassicSel, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, CheckList } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const emptyForm = { code: '', name: '', dateFormat: '', userIds: [] as string[] };

function dateFormatOf(defaults: Record<string, unknown> | null | undefined): string {
  const display = defaults?.display as Record<string, unknown> | undefined;
  return typeof display?.dateFormat === 'string' ? display.dateFormat : '';
}

function formatLabel(value: string): string {
  if (!value) return 'Company setting';
  return DATE_FORMAT_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export const UserDefaultsWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId } = useAuth();
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<UserDefaultsGroup, CreateUserDefaultsPayload>('user-defaults', userDefaultsApi, {
    label: (g) => g.name,
  });
  const users = useLookup<User>('users', () => usersApi.getAll(activeCompanyId ?? undefined), { enabled: show });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      const g = crud.selected;
      setForm({
        code: g.code,
        name: g.name,
        dateFormat: dateFormatOf(g.defaults),
        userIds: g.users.map((u) => u.id),
      });
    }
  }, [crud.mode, crud.selected]);

  const save = () => {
    if (!form.code.trim() || !form.name.trim()) {
      crud.setError('Code and name are required.');
      return;
    }
    crud.save({
      code: form.code.trim(),
      name: form.name.trim(),
      defaults: { display: form.dateFormat ? { dateFormat: form.dateFormat } : {} },
      userIds: form.userIds,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const g = crud.selected;

  return (
    <ClassicWindow
      title="User Defaults - Setup"
      icon={<UserCog className="w-3.5 h-3.5 text-gray-600" />}
      show={show}
      onClose={onClose}
      windowState={windowState}
      setWindowState={setWindowState}
      minWidth={680}
      minHeight={420}
      toolbar={
        <>
          <CrudToolbar
            onNew={crud.openNew}
            onEdit={() => g && crud.openEdit(g)}
            onDelete={() => crud.remove()}
            onRefresh={crud.refetch}
            canEdit={!!g}
            canDelete={!!g}
            isFetching={crud.isFetching}
            isBusy={crud.isBusy}
          />
          <StatusNote error={firstError(crud.error, users.error)} status={crud.status} />
        </>
      }
      footer={<span>{crud.rows.length} defaults group{crud.rows.length === 1 ? '' : 's'}</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={g?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No user defaults yet. Click New to add one."
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', render: (r) => r.name },
            { header: 'Date Format', render: (r) => dateFormatOf(r.defaults) || 'Company setting' },
            { header: 'Users', align: 'right', render: (r) => r.users.length },
          ]}
        />
        <DetailPane title={crud.mode === 'new' ? 'New User Defaults' : crud.mode === 'edit' ? `Edit — ${g?.name}` : 'Details'}>
          {!isForm && !g && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a defaults group, or click New.</div>}
          {!isForm && g && (
            <>
              <FieldRow label="Code">{g.code}</FieldRow>
              <FieldRow label="Name">{g.name}</FieldRow>
              <FieldRow label="Date Format">{formatLabel(dateFormatOf(g.defaults))}</FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">Users</div>
              {g.users.length === 0 && <div className="text-[10.5px] text-gray-400">No users assigned.</div>}
              {g.users.map((u) => (
                <div key={u.id} className="text-[10.5px]">{u.name} <span className="text-gray-500">{u.email}</span></div>
              ))}
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Code" required>
                <ClassicInput value={form.code} maxLength={20} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} maxLength={100} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" />
              </FieldRow>
              <FieldRow label="Date Format">
                <ClassicSel value={form.dateFormat} onChange={(e) => setForm((f) => ({ ...f, dateFormat: e.target.value }))} className="w-full">
                  <option value="">Company setting</option>
                  {DATE_FORMAT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </ClassicSel>
              </FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">Users</div>
              <CheckList
                items={users.items.filter((u) => u.isActive || form.userIds.includes(u.id))}
                selected={form.userIds}
                onChange={(userIds) => setForm((f) => ({ ...f, userIds }))}
                label={(u) => <>{u.name} <span className="text-gray-500">{u.email}</span></>}
                height={180}
              />
              <div className="text-[10px] text-gray-500 mt-1">
                A user belongs to one defaults group. Ticking someone here moves them out of any other group.
                The format reaches them at the latest when they next sign in.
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

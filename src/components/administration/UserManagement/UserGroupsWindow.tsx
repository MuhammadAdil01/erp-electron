import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { useCrudResource } from '../../../hooks/useCrudResource';
import { useLookup, firstError } from '../../../hooks/useLookup';
import { useUiConfig } from '../../../hooks/useUiConfig';
import { useAuth } from '../../../context/AuthContext';
import { userGroupsApi, type UserGroup, type CreateUserGroupPayload } from '../../../api/administration.api';
import { usersApi, type User } from '../../../api/users.api';
import { ClassicWindow, CrudToolbar, StatusNote, type WindowState } from '../../ui/ClassicWindow';
import { ClassicInput, FieldRow, YellowBtn, GreyBtn } from '../../ui/ClassicERPUI';
import { RecordList, DetailPane, ActiveBadge, CheckList } from '../../ui/RecordList';

interface Props {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

const emptyForm = { code: '', name: '', description: '', isActive: true, memberIds: [] as string[] };

export const UserGroupsWindow: React.FC<Props> = ({ show, onClose, windowState, setWindowState }) => {
  const { activeCompanyId } = useAuth();
  const ui = useUiConfig('administration.user_groups');
  const [form, setForm] = useState(emptyForm);
  const crud = useCrudResource<UserGroup, CreateUserGroupPayload>('user-groups', userGroupsApi, { label: (g) => g.name });
  const users = useLookup<User>('users', () => usersApi.getAll(activeCompanyId ?? undefined), { enabled: show });

  useEffect(() => {
    if (crud.mode === 'new') setForm(emptyForm);
    else if (crud.mode === 'edit' && crud.selected) {
      const g = crud.selected;
      setForm({
        code: g.code, name: g.name, description: g.description ?? '', isActive: g.isActive,
        memberIds: g.members.map((m) => m.user.id),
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
      description: form.description.trim() || undefined,
      isActive: form.isActive,
      memberIds: form.memberIds,
    });
  };

  const isForm = crud.mode === 'new' || crud.mode === 'edit';
  const g = crud.selected;

  return (
    <ClassicWindow
      title="User Groups - Setup"
      icon={<Users className="w-3.5 h-3.5 text-gray-600" />}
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
      footer={<span>{crud.rows.length} group{crud.rows.length === 1 ? '' : 's'}</span>}
    >
      <div className="flex flex-1 min-h-0">
        <RecordList
          rows={crud.rows}
          selectedId={g?.id}
          onSelect={crud.select}
          onOpen={crud.openEdit}
          isLoading={crud.isLoading}
          noCompany={crud.noCompany}
          emptyText="No user groups yet. Click New to add one."
          hiddenColumns={ui.hiddenColumns}
          columns={[
            { header: 'Code', render: (r) => r.code, mono: true },
            { header: 'Name', render: (r) => r.name },
            { header: 'Description', id: 'description', render: (r) => r.description ?? '' },
            { header: 'Members', id: 'members', align: 'right', render: (r) => r.members.length },
            { header: 'Status', render: (r) => <ActiveBadge active={r.isActive} /> },
          ]}
        />
        <DetailPane title={crud.mode === 'new' ? 'New User Group' : crud.mode === 'edit' ? `Edit — ${g?.name}` : 'Details'}>
          {!isForm && !g && <div className="text-[10.5px] text-gray-400 mt-6 text-center">Select a group, or click New.</div>}
          {!isForm && g && (
            <>
              <FieldRow label="Code">{g.code}</FieldRow>
              <FieldRow label="Name">{g.name}</FieldRow>
              {ui.showField('description') && <FieldRow label="Description">{g.description ?? ''}</FieldRow>}
              <FieldRow label="Status"><ActiveBadge active={g.isActive} /></FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">Members</div>
              {g.members.length === 0 && <div className="text-[10.5px] text-gray-400">No members.</div>}
              {g.members.map((m) => (
                <div key={m.id} className="text-[10.5px]">{m.user.name} <span className="text-gray-500">{m.user.email}</span></div>
              ))}
            </>
          )}
          {isForm && (
            <>
              <FieldRow label="Code" required>
                <ClassicInput value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full" autoFocus />
              </FieldRow>
              <FieldRow label="Name" required>
                <ClassicInput value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full" />
              </FieldRow>
              {ui.showField('description') && (
                <FieldRow label="Description">
                  <ClassicInput value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full" />
                </FieldRow>
              )}
              <FieldRow label="Active">
                <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
              </FieldRow>
              <div className="text-[10.5px] font-bold mt-2 mb-1">Members</div>
              <CheckList
                items={users.items.filter((u) => u.isActive || form.memberIds.includes(u.id))}
                selected={form.memberIds}
                onChange={(memberIds) => setForm((f) => ({ ...f, memberIds }))}
                label={(u) => <>{u.name} <span className="text-gray-500">{u.email}</span></>}
                height={180}
              />
              <div className="text-[10px] text-gray-500 mt-1">
                Members get the group's authorizations as soon as you save; they do not need to sign in again.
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

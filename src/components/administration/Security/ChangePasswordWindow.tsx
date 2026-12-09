import React from 'react';
import { KeyRound } from 'lucide-react';
import { ClassicWindow, type WindowState } from '../../ui/ClassicWindow';
import { ChangePasswordForm } from './ChangePasswordForm';

interface ChangePasswordWindowProps {
  show: boolean;
  onClose: () => void;
  windowState: WindowState;
  setWindowState: React.Dispatch<React.SetStateAction<WindowState>>;
}

export const ChangePasswordWindow: React.FC<ChangePasswordWindowProps> = ({
  show, onClose, windowState, setWindowState,
}) => (
  <ClassicWindow
    title="Change Password"
    icon={<KeyRound className="w-3.5 h-3.5 text-gray-600" />}
    show={show}
    onClose={onClose}
    windowState={windowState}
    setWindowState={setWindowState}
    minWidth={420}
    minHeight={260}
  >
    <div className="flex-1 bg-white p-4 overflow-auto">
      <p className="text-[11px] text-gray-700 mb-3">
        Choose a new password that meets your company's password policy. Changing it signs
        out every other session you have open.
      </p>
      <div className="max-w-[380px]">
        <ChangePasswordForm onCancel={onClose} />
      </div>
    </div>
  </ClassicWindow>
);

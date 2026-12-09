import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { ChangePasswordForm } from '../administration/Security/ChangePasswordForm';
import { GreyBtn } from '../ui/ClassicERPUI';

/** Shown instead of the app while the password is expired; the server refuses everything else. */
export const PasswordExpiredScreen: React.FC = () => {
  const { user, logout } = useAuth();
  return (
    <div className="h-screen w-screen flex items-center justify-center bg-[#f0f0f0] text-[11px] font-sans">
      <div className="w-[460px] bg-white border border-[#b0b0b0] shadow-lg">
        <div className="h-[26px] flex items-center px-3 bg-gradient-to-b from-[#fefefe] to-[#d1d1d1] border-b border-gray-400 font-bold">
          Password Expired
        </div>
        <div className="h-1.5 bg-[#f39c12]" />
        <div className="p-5">
          <p className="mb-4 text-gray-700">
            The password for <span className="font-bold">{user?.email}</span> has expired. Choose a
            new one to continue.
          </p>
          <ChangePasswordForm />
          <div className="mt-4 border-t border-gray-200 pt-3">
            <GreyBtn onClick={logout}>Log Out</GreyBtn>
          </div>
        </div>
      </div>
    </div>
  );
};

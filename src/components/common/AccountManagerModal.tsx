import React from "react";
import { AccountManagerSheet } from "./AccountManagerSheet";

interface AccountManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const AccountManagerModal: React.FC<AccountManagerModalProps> = (props) => {
  return <AccountManagerSheet {...props} />;
};

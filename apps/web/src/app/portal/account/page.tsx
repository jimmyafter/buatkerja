import { PageHeader } from "@/components/shell/app-shell";
import { DeleteAccount } from "@/components/account/delete-account";
import { AccountSetupForm } from "@/components/account/account-forms";

export default function AccountSetup() {
  return (
    <>
      <PageHeader title="Set up your account" subtitle="Tell us who we are working for. You can add properties next." />
      <AccountSetupForm />
      <DeleteAccount />
    </>
  );
}

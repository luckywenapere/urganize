import { AuthFormSkeleton } from '@/components/loading/AuthFormSkeleton';

// Shaped like the reset page (#1675): two password fields, a one-line sentence.
export default function ResetPasswordLoading() {
  return <AuthFormSkeleton fields={2} lines={1} />;
}

import { useForm } from '@lobehub/ui/form';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SignInPasswordStep } from './SignInPasswordStep';

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('@/features/AuthCard', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

const Step = () => {
  const form = useForm<{ password: string }>();

  return (
    <SignInPasswordStep
      email="person@example.com"
      forgotLoading={false}
      form={form}
      loading={false}
      onBackToEmail={vi.fn()}
      onForgotPassword={vi.fn()}
    />
  );
};

const REQUIRED = 'betterAuth.errors.passwordRequired';

describe('SignInPasswordStep', () => {
  // The error is a new line above "Forgot password?": shown on blur, it moved the link away
  // between press and release, and the click did nothing.
  it('shows the missing password on submit, not when the field loses focus', async () => {
    render(<Step />);
    const field = screen.getByPlaceholderText('betterAuth.signin.passwordPlaceholder');

    await act(async () => {
      field.focus();
      fireEvent.change(field, { target: { value: 'a' } });
      fireEvent.change(field, { target: { value: '' } });
      field.blur();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    expect(screen.queryByText(REQUIRED)).toBeNull();

    fireEvent.click(screen.getByText('betterAuth.signin.submit'));
    await waitFor(() => expect(screen.getByText(REQUIRED)).toBeTruthy());
  });
});

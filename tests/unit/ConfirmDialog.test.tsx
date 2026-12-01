import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

function DialogHarness() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" data-testid="trigger-btn" onClick={() => setOpen(true)}>
        Open
      </button>
      <ConfirmDialog
        open={open}
        title="Deactivate Product?"
        message="Are you sure you want to deactivate Mouse?"
        onConfirm={() => setOpen(false)}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}

describe('ConfirmDialog', () => {
  it('renders message and invokes onConfirm / onCancel', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        open
        title="Deactivate Product?"
        message="Are you sure you want to deactivate Mouse?"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );

    expect(screen.getByTestId('confirm-dialog')).toHaveTextContent(
      'Are you sure you want to deactivate Mouse?'
    );

    await user.click(screen.getByTestId('confirm-dialog-no'));
    expect(onCancel).toHaveBeenCalledTimes(1);

    await user.click(screen.getByTestId('confirm-dialog-yes'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('moves focus into the dialog, traps Tab, and restores focus on close', async () => {
    const user = userEvent.setup();
    render(<DialogHarness />);

    const trigger = screen.getByTestId('trigger-btn');
    await user.click(trigger);

    const noBtn = screen.getByTestId('confirm-dialog-no');
    const yesBtn = screen.getByTestId('confirm-dialog-yes');
    expect(noBtn).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(yesBtn).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: false });
    expect(noBtn).toHaveFocus();

    await user.click(noBtn);
    expect(trigger).toHaveFocus();
  });
});

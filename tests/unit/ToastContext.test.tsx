import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider, useToast } from '@/context/ToastContext';

function ToastTrigger() {
  const { showToast } = useToast();
  return (
    <div>
      <button
        type="button"
        data-testid="trigger-success"
        onClick={() => showToast({ type: 'success', message: 'Product updated.' })}
      >
        Success
      </button>
      <button
        type="button"
        data-testid="trigger-error"
        onClick={() => showToast({ type: 'error', message: 'Update failed.' })}
      >
        Error
      </button>
    </div>
  );
}

describe('ToastContext', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('displays and dismisses snackbar notifications', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    );

    await user.click(screen.getByTestId('trigger-success'));
    expect(screen.getByTestId('toast-item')).toHaveTextContent('Product updated.');
    expect(screen.getByTestId('toast-progress')).toBeInTheDocument();

    await user.click(screen.getByTestId('toast-close'));
    expect(screen.queryByTestId('toast-item')).not.toBeInTheDocument();
  });

  it('pauses timeline on hover and dismisses once remaining time expires', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByTestId('trigger-success'));
    const toast = screen.getByTestId('toast-item');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByTestId('toast-item')).toBeInTheDocument();

    // Hover pauses countdown
    fireEvent.mouseEnter(toast);
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(screen.getByTestId('toast-item')).toBeInTheDocument();

    // Unhover resumes and dismisses after remaining 2000ms
    fireEvent.mouseLeave(toast);
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.queryByTestId('toast-item')).not.toBeInTheDocument();
  });

  it('pauses while keyboard focus is inside the toast, then resumes the remaining timeout', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <ToastTrigger />
      </ToastProvider>
    );

    fireEvent.click(screen.getByTestId('trigger-success'));
    const toast = screen.getByTestId('toast-item');
    const closeButton = screen.getByTestId('toast-close');
    fireEvent.focus(closeButton);

    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(toast).toBeInTheDocument();
    expect(screen.getByTestId('toast-progress')).toHaveAttribute('data-paused', 'true');

    fireEvent.blur(closeButton, { relatedTarget: screen.getByTestId('trigger-success') });
    expect(screen.getByTestId('toast-progress')).toHaveAttribute('data-paused', 'false');
    act(() => {
      vi.advanceTimersByTime(4100);
    });
    expect(screen.queryByTestId('toast-item')).not.toBeInTheDocument();
  });
});

// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WrappedExperience } from '@/app/_components/wrapped/WrappedExperience';
import { buildSampleWrappedPayload } from '@/lib/wrapped/sample';

function activeLabel() {
  const active = document.querySelector('.wz-slide[data-active="true"]');
  return active?.getAttribute('aria-label') ?? null;
}

describe('wrapped — navegación y avance automático', () => {
  it('advances with next button', () => {
    render(<WrappedExperience payload={buildSampleWrappedPayload()} />);
    expect(activeLabel()).toContain('1 de 9');
    fireEvent.click(screen.getByLabelText('Diapositiva siguiente'));
    expect(activeLabel()).toContain('2 de 9');
  });

  it('advances with keyboard', () => {
    render(<WrappedExperience payload={buildSampleWrappedPayload()} />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(activeLabel()).toContain('2 de 9');
  });

  it('advances with keyboard after clicking a nav button (focus on button)', () => {
    render(<WrappedExperience payload={buildSampleWrappedPayload()} />);
    const nextButton = screen.getByLabelText('Diapositiva siguiente');
    nextButton.focus();
    fireEvent.click(nextButton);
    expect(activeLabel()).toContain('2 de 9');
    fireEvent.keyDown(nextButton, { key: 'ArrowRight' });
    expect(activeLabel()).toContain('3 de 9');
  });

  it('advances on its own when the timer runs out and can be paused', () => {
    vi.useFakeTimers();
    try {
      render(<WrappedExperience payload={buildSampleWrappedPayload()} />);
      expect(activeLabel()).toContain('1 de 9');

      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(activeLabel()).toContain('2 de 9');

      fireEvent.click(screen.getByLabelText('Pausar el avance automático'));
      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(activeLabel()).toContain('2 de 9');

      fireEvent.click(screen.getByLabelText('Reanudar el avance automático'));
      act(() => {
        vi.advanceTimersByTime(6000);
      });
      expect(activeLabel()).toContain('3 de 9');
    } finally {
      vi.useRealTimers();
    }
  });
});

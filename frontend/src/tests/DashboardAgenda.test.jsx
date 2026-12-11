import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardCalendar } from '../widgets/user-dashboard/ui/DashboardCalendar';
import { todayWib, shiftDay, weekDays } from '../widgets/user-dashboard/lib/calendar';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../shared/api/client', () => ({ api: { get } }));

function renderCalendar() {
  return render(
    <MemoryRouter>
      <DashboardCalendar />
    </MemoryRouter>
  );
}

describe('Dashboard agenda', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('menampilkan kegiatan hari ini dan tautan ke perjalanan', async () => {
    const today = todayWib();

    get.mockResolvedValue({
      data: {
        data: [{
          id: 1,
          trip_id: 25,
          title: 'Sarapan di pantai',
          trip_title: 'Padang trip',
          activity_date: today,
          start_time: '09:00:00',
        }],
      },
    });

    renderCalendar();

    expect(await screen.findByText('Sarapan di pantai')).toBeTruthy();
    expect(screen.getByText('Padang trip')).toBeTruthy();
    expect(screen.getByText(/09\.00/).textContent).toContain('selesai');
    expect(screen.getByRole('link', { name: /Lihat perjalanan: Padang trip/ }).getAttribute('href'))
      .toBe('/app/trips/25');

    const todayButton = screen.getByRole('button', { name: /Ada kegiatan/ });
    expect(todayButton.getAttribute('aria-pressed')).toBe('true');
  });

  it('mengubah daftar saat tanggal lain dipilih', async () => {
    const today = todayWib();
    const anotherDay = weekDays(today).find(date => date !== today);

    get.mockResolvedValue({
      data: {
        data: [{
          id: 2,
          trip_id: 26,
          title: 'Jelajahi kota',
          trip_title: 'Perjalanan kota',
          activity_date: anotherDay,
          start_time: '13:00:00',
          end_time: '15:00:00',
        }],
      },
    });

    renderCalendar();

    await screen.findByText('Tidak ada kegiatan pada tanggal ini.');

    const group = screen.getByRole('group', { name: 'Tanggal minggu ini' });
    const target = Array.from(within(group).getAllByRole('button'))
      .find(button => button.querySelector(`time[datetime="${anotherDay}"]`));

    expect(target).toBeTruthy();
    expect(target.getAttribute('aria-label')).toContain('Ada kegiatan');
    fireEvent.click(target);

    expect(await screen.findByText('Jelajahi kota')).toBeTruthy();
    expect(screen.getByText('Perjalanan kota')).toBeTruthy();
    expect(screen.getByText(/13\.00/).textContent).toContain('15.00');
    expect(target.getAttribute('aria-pressed')).toBe('true');
  });

  it('menampilkan pesan saat permintaan gagal', async () => {
    get.mockRejectedValue(new Error('offline'));

    renderCalendar();

    expect((await screen.findByRole('alert')).textContent).toContain('Kegiatan gagal dimuat.');
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeTruthy();
  });
});
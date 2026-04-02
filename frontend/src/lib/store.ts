import { create } from 'zustand';
import type { User } from './types';

interface AppState {
  user: User | null;
  token: string | null;
  electricityPrice: number;
  waterPrice: number;
  pendingPayments: number; // for landlord: payments awaiting confirmation

  setAuth: (user: User, token: string) => void;
  logout: () => void;
  setElectricityPrice: (price: number) => void;
  setWaterPrice: (price: number) => void;
  setPendingPayments: (count: number) => void;
}

export const useStore = create<AppState>((set) => ({
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  token: localStorage.getItem('token'),
  electricityPrice: Number(localStorage.getItem('electricityPrice')) || 3500,
  waterPrice: Number(localStorage.getItem('waterPrice')) || 100000,
  pendingPayments: 0,

  setAuth: (user, token) => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', token);
    set({ user, token });
  },

  logout: () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    set({ user: null, token: null, pendingPayments: 0 });
  },

  setElectricityPrice: (price) => {
    localStorage.setItem('electricityPrice', String(price));
    set({ electricityPrice: price });
  },

  setWaterPrice: (price) => {
    localStorage.setItem('waterPrice', String(price));
    set({ waterPrice: price });
  },

  setPendingPayments: (count) => set({ pendingPayments: count }),
}));

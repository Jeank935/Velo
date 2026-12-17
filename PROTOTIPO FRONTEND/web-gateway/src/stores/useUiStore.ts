import { create } from 'zustand';

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'good' | 'bad';
}

interface UiStoreState {
  mobileSidebarOpen: boolean;
  selectedWarehouseId: string | null;
  highContrast: boolean;
  reduceMotion: boolean;
  compactUi: boolean;
  toasts: ToastItem[];
  liveAnnouncement: string;
  setMobileSidebarOpen: (open: boolean) => void;
  openWarehouseDrawer: (idBodega: string) => void;
  closeWarehouseDrawer: () => void;
  toggleHighContrast: () => void;
  toggleReduceMotion: () => void;
  toggleCompactUi: () => void;
  announce: (text: string) => void;
  addToast: (message: string, tone?: ToastItem['tone']) => void;
  removeToast: (id: string) => void;
}

function syncBodyClass(className: string, active: boolean) {
  if (typeof document !== 'undefined') {
    document.body.classList.toggle(className, active);
  }
}

export const useUiStore = create<UiStoreState>((set, get) => ({
  mobileSidebarOpen: false,
  selectedWarehouseId: null,
  highContrast: false,
  reduceMotion: false,
  compactUi: false,
  toasts: [],
  liveAnnouncement: '',

  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  openWarehouseDrawer: (idBodega) => set({ selectedWarehouseId: idBodega }),
  closeWarehouseDrawer: () => set({ selectedWarehouseId: null }),

  toggleHighContrast: () => {
    const next = !get().highContrast;
    syncBodyClass('high-contrast', next);
    set({ highContrast: next });
  },

  toggleReduceMotion: () => {
    const next = !get().reduceMotion;
    syncBodyClass('reduce-motion', next);
    set({ reduceMotion: next });
  },

  toggleCompactUi: () => {
    const next = !get().compactUi;
    syncBodyClass('compact-ui', next);
    set({ compactUi: next });
  },

  announce: (text) => set({ liveAnnouncement: text }),

  addToast: (message, tone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { id, message, tone }] }));
    setTimeout(() => {
      get().removeToast(id);
    }, 3600);
  },

  removeToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));

import { Service, signal } from '@angular/core';

export type ToastType = 'success' | 'danger' | 'warning' | 'info';

/** A button in the toast, such as "Ongedaan maken"; the toast closes after it. */
export interface ToastAction {
  label: string;
  run: () => void;
}

export interface ToastConfig {
  text: string;
  caption: string;
  type: ToastType;
  action?: ToastAction;
}

export class Toast implements ToastConfig {
  text: string;
  caption: string;
  type: ToastType;
  action?: ToastAction;

  constructor(config: ToastConfig, private onClose: (toast: Toast) => void) {
    this.text = config.text;
    this.caption = config.caption;
    this.type = config.type;
    this.action = config.action;
  }

  /** Runs the action of the toast and closes it. */
  act(): void {
    this.action?.run();
    this.close();
  }

  close(): void {
    this.onClose(this);
  }
}

// Replaces ngx-toast-notifications (no longer maintained, does not fit Angular 16+, sc-2913).
@Service()
export class Toaster {
  static readonly duration = 4000;

  readonly toasts = signal<Toast[]>([]);

  open(config: ToastConfig): Toast {
    const toast = new Toast(config, t => this.close(t));
    this.toasts.update(toasts => [...toasts, toast]);
    // A toast with a button stays longer, so there is time to use it.
    setTimeout(() => toast.close(), config.action ? Toaster.duration * 2 : Toaster.duration);
    return toast;
  }

  private close(toast: Toast): void {
    this.toasts.update(toasts => toasts.filter(t => t !== toast));
  }
}

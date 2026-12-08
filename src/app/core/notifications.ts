import { Service, inject } from '@angular/core';
import { ToastAction, Toaster, ToastType } from './toaster';

type NotificationType = "success" | "warning" | "info" | "error";

@Service()
export class Notifications {
  private toaster = inject(Toaster);


  /** A toast; `action` adds a button such as "Ongedaan maken". */
  showNotification(message: string, type: NotificationType, title?: string, action?: ToastAction): void {
    this.toaster.open({
      text: message,
      caption: title || this.setTitle(type),
      type: this.mapToToastType(type),
      action
    });
  }

  private mapToToastType(type: NotificationType): ToastType {
    let toastType: ToastType;

    switch (type) {
      case "error":   
        toastType = "danger";
        break;
      default:
        toastType = type;
        break;
    }
    return toastType;
  }

  private setTitle (type: NotificationType) : string {
    let title  = "Notificatie";
    switch (type) {
      case "success":
        title = "Gelukt!!";       
        break;
      case "error":
        title = "Foutmelding";
        break;
      case "info":
        title = "Info";
        break;
      case "warning":
        title = "Waarschuwing";
        break;
    }
    return title;
  }
}

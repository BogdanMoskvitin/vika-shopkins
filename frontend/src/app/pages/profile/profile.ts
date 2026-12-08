import { Component, effect, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { Order, OrderService } from '../../services/order.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [RouterLink, DatePipe],
  templateUrl: './profile.html',
  styleUrl: './profile.scss'
})
export class ProfileComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly orderService = inject(OrderService);

  protected readonly name = signal('');
  protected readonly phone = signal('');

  protected readonly currentPassword = signal('');
  protected readonly newPassword = signal('');
  protected readonly confirmPassword = signal('');

  protected readonly saving = signal(false);
  protected readonly changingPassword = signal(false);

  protected readonly error = signal('');
  protected readonly success = signal('');
  protected readonly passwordError = signal('');
  protected readonly passwordSuccess = signal('');

  protected readonly orders = signal<Order[]>([]);
  protected readonly ordersLoading = signal(false);
  protected readonly ordersError = signal('');
  protected readonly selectedOrder = signal<Order | null>(null);
  protected readonly orderLoading = signal(false);

  private ordersLoaded = false;

  constructor() {
    effect(() => {
      const user = this.auth.user();

      if (user) {
        this.name.set(user.name);
        this.phone.set(user.phone || '');
      }
    });

    effect(() => {
      const initialized = this.auth.isInitialized();
      const authenticated = this.auth.isAuthenticated();

      if (initialized && authenticated && !this.ordersLoaded) {
        this.ordersLoaded = true;
        this.loadOrders();
      }
    });
  }

  loadOrders(): void {
    this.ordersLoading.set(true);
    this.ordersError.set('');

    this.orderService.getOrders().subscribe({
      next: (response) => {
        this.orders.set(response.orders);
        this.ordersLoading.set(false);
      },
      error: (error) => {
        this.ordersError.set(
          error.error?.message || 'Не удалось загрузить историю заказов'
        );
        this.ordersLoading.set(false);
      }
    });
  }

  openOrder(orderId: number): void {
    this.orderLoading.set(true);
    this.selectedOrder.set(null);
    this.ordersError.set('');

    this.orderService.getOrder(orderId).subscribe({
      next: (response) => {
        this.selectedOrder.set(response.order);
        this.orderLoading.set(false);
      },
      error: (error) => {
        this.ordersError.set(
          error.error?.message || 'Не удалось загрузить заказ'
        );
        this.orderLoading.set(false);
      }
    });
  }

  closeOrder(): void {
    this.selectedOrder.set(null);
    this.ordersError.set('');
  }

  saveProfile(): void {
    this.error.set('');
    this.success.set('');

    const normalizedName = this.name().trim();
    const normalizedPhone = this.phone().trim();

    if (normalizedName.length < 2 || normalizedName.length > 100) {
      this.error.set('Имя должно содержать от 2 до 100 символов');
      return;
    }

    this.saving.set(true);

    this.auth.updateProfile(normalizedName, normalizedPhone).subscribe({
      next: () => {
        this.success.set('Данные успешно сохранены');
        this.saving.set(false);
      },
      error: (error) => {
        this.error.set(
          error.error?.message || 'Не удалось сохранить данные'
        );
        this.saving.set(false);
      }
    });
  }

  changePassword(): void {
    this.passwordError.set('');
    this.passwordSuccess.set('');

    if (!this.currentPassword() || !this.newPassword() || !this.confirmPassword()) {
      this.passwordError.set('Заполните все поля');
      return;
    }

    if (this.newPassword().length < 8) {
      this.passwordError.set('Новый пароль должен содержать минимум 8 символов');
      return;
    }

    if (this.newPassword() !== this.confirmPassword()) {
      this.passwordError.set('Новые пароли не совпадают');
      return;
    }

    if (this.currentPassword() === this.newPassword()) {
      this.passwordError.set('Новый пароль должен отличаться от текущего');
      return;
    }

    this.changingPassword.set(true);

    this.auth.changePassword(
      this.currentPassword(),
      this.newPassword()
    ).subscribe({
      next: (response) => {
        this.passwordSuccess.set(response.message);
        this.currentPassword.set('');
        this.newPassword.set('');
        this.confirmPassword.set('');
        this.changingPassword.set(false);
      },
      error: (error) => {
        this.passwordError.set(
          error.error?.message || 'Не удалось изменить пароль'
        );
        this.changingPassword.set(false);
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}

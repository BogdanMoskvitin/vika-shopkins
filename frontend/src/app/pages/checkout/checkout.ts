import { Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';

import { CartService } from '../../services/cart.service';
import { AuthService } from '../../services/auth.service';
import { OrderService, Order } from '../../services/order.service';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './checkout.html',
  styleUrl: './checkout.scss'
})
export class CheckoutComponent {
  protected readonly cart = inject(CartService);
  protected readonly auth = inject(AuthService);

  private readonly orderService = inject(OrderService);
  private readonly router = inject(Router);

  protected recipientName = '';
  protected phone = '';
  protected address = '';
  protected comment = '';

  protected submitting = false;
  protected error = '';
  protected completedOrder: Order | null = null;

  private profilePrefilled = false;

  constructor() {
    effect(() => {
      const user = this.auth.user();

      if (user && !this.profilePrefilled) {
        this.recipientName = user.name;
        this.phone = user.phone || '';
        this.profilePrefilled = true;
      }
    });
  }

  submitOrder(): void {
    if (this.submitting || this.completedOrder) {
      return;
    }

    this.error = '';

    if (!this.auth.isAuthenticated()) {
      this.error = 'Для оформления заказа необходимо войти в аккаунт';
      return;
    }

    if (this.cart.items().length === 0) {
      this.error = 'Корзина пуста';
      return;
    }

    const normalizedName = this.recipientName.trim();
    const normalizedPhone = this.phone.trim();
    const normalizedAddress = this.address.trim();
    const normalizedComment = this.comment.trim();

    if (normalizedName.length < 2 || normalizedName.length > 100) {
      this.error = 'Имя получателя должно содержать от 2 до 100 символов';
      return;
    }

    if (normalizedPhone.length < 5 || normalizedPhone.length > 30) {
      this.error = 'Укажите корректный номер телефона';
      return;
    }

    if (normalizedAddress.length < 5 || normalizedAddress.length > 300) {
      this.error = 'Адрес должен содержать от 5 до 300 символов';
      return;
    }

    if (normalizedComment.length > 500) {
      this.error = 'Комментарий не должен превышать 500 символов';
      return;
    }

    this.submitting = true;

    this.orderService.createOrder({
      recipientName: normalizedName,
      phone: normalizedPhone,
      address: normalizedAddress,
      comment: normalizedComment,
      items: this.cart.items().map(item => ({
        productId: item.product.id,
        quantity: item.quantity
      }))
    }).subscribe({
      next: response => {
        this.completedOrder = response.order;
        this.cart.clear();
        this.submitting = false;
      },
      error: (error: HttpErrorResponse) => {
        this.submitting = false;

        this.error = error.error?.message ||
          'Не удалось оформить заказ. Попробуйте ещё раз.';
      }
    });
  }

  goToOrders(): void {
    this.router.navigate(['/profile'], {
      queryParams: { tab: 'orders' }
    });
  }
}

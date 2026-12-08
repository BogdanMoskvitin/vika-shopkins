import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, of, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Product, ProductService } from '../../services/product.service';
import { CartService } from '../../services/cart.service';

@Component({
  selector: 'app-product-detail',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.scss'
})
export class ProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly cart = inject(CartService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly product = signal<Product | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly message = signal('');

  ngOnInit(): void {
    this.route.paramMap.pipe(
      switchMap(params => {
        const id = Number(params.get('id'));

        this.product.set(null);
        this.error.set('');
        this.message.set('');
        this.loading.set(true);

        if (!Number.isInteger(id) || id <= 0) {
          this.error.set('Некорректный идентификатор товара');
          this.loading.set(false);
          return of(null);
        }

        return this.productService.getProduct(id).pipe(
          catchError(error => {
            console.error('Ошибка загрузки товара:', error);

            this.error.set(
              error.status === 404
                ? 'Товар не найден'
                : 'Не удалось загрузить товар. Попробуйте позже.'
            );

            return of(null);
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(product => {
      this.product.set(product);
      this.loading.set(false);
    });
  }

  addToCart(): void {
    const product = this.product();

    if (!product) {
      return;
    }

    const added = this.cart.add(product);

    this.message.set(
      added
        ? 'Товар добавлен в корзину'
        : 'Нельзя добавить больше товара, чем есть в наличии'
    );
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
  }

  getProductIcon(category: string): string {
    const icons: Record<string, string> = {
      'Кухня': '🍵',
      'Ванная': '🛁',
      'Спальня': '🛏️',
      'Гостиная': '🪴'
    };

    return icons[category] || '🏠';
  }
}

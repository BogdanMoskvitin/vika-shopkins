import { Component, OnInit, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, of, timer } from 'rxjs';
import { catchError, switchMap, takeUntil } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { Product, ProductService } from '../../services/product.service';
import { CartService } from '../../services/cart.service';
import { AuthService } from '../../services/auth.service';

interface ProductLoadRequest {
  search: string;
  category: string;
  sort: string;
  debounce: boolean;
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class HomeComponent implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly productService = inject(ProductService);
  protected readonly cart = inject(CartService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly loadRequests$ = new Subject<ProductLoadRequest>();

  protected readonly products = signal<Product[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  protected readonly searchTerm = signal('');
  protected readonly selectedCategory = signal('');
  protected readonly selectedSort = signal('');
  protected readonly cartOpen = signal(false);
  protected readonly cartMessage = signal('');

  protected readonly categories = [
    'Все товары',
    'Кухня',
    'Ванная',
    'Спальня',
    'Гостиная'
  ];

  ngOnInit(): void {
    this.loadRequests$.pipe(
      switchMap(request => {
        this.loading.set(true);
        this.error.set('');

        const delay$ = request.debounce ? timer(300) : of(0);

        return delay$.pipe(
          switchMap(() => this.productService.getProducts({
            search: request.search,
            category: request.category,
            sort: request.sort
          })),
          catchError(error => {
            console.error('Ошибка загрузки товаров:', error);

            this.error.set(
              'Не удалось загрузить товары. Проверьте соединение с сервером.'
            );

            return of(null);
          })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(products => {
      if (products !== null) {
        this.products.set(products);
      }

      this.loading.set(false);
    });

    this.loadProducts();
  }

  loadProducts(debounce = false): void {
    this.loadRequests$.next({
      search: this.searchTerm(),
      category: this.selectedCategory(),
      sort: this.selectedSort(),
      debounce
    });
  }

  onSearch(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
    this.loadProducts(true);
  }

  onCategoryChange(category: string): void {
    this.selectedCategory.set(
      category === 'Все товары' ? '' : category
    );

    this.loadProducts();
  }

  onSortChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.selectedSort.set(select.value);
    this.loadProducts();
  }

  addToCart(product: Product): void {
    const added = this.cart.add(product);

    this.cartMessage.set(
      added
        ? `${product.name} добавлен в корзину`
        : 'Нельзя добавить больше товара, чем есть в наличии'
    );

    if (added) {
      this.cartOpen.set(true);
    }
  }

  toggleCart(): void {
    this.cartOpen.update(value => !value);
    this.cartMessage.set('');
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

  logout(): void {
    this.auth.logout();
  }
}

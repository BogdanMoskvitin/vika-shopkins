import { Injectable, computed, signal } from '@angular/core';
import { Product } from './product.service';

export interface CartItem {
  product: Product;
  quantity: number;
}

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly storageKey = 'vika-shop-cart';

  private readonly itemsSignal = signal<CartItem[]>(this.loadCart());

  readonly items = this.itemsSignal.asReadonly();

  readonly totalCount = computed(() =>
    this.itemsSignal().reduce((sum, item) => sum + item.quantity, 0)
  );

  readonly totalPrice = computed(() =>
    this.itemsSignal().reduce(
      (sum, item) => sum + item.product.price * item.quantity,
      0
    )
  );

  add(product: Product): boolean {
    const items = this.itemsSignal();
    const existing = items.find(item => item.product.id === product.id);

    if (product.stock <= 0) {
      return false;
    }

    if (existing && existing.quantity >= product.stock) {
      return false;
    }

    if (existing) {
      this.itemsSignal.set(
        items.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
    } else {
      this.itemsSignal.set([
        ...items,
        { product, quantity: 1 }
      ]);
    }

    this.saveCart();
    return true;
  }

  decrease(productId: number): void {
    const items = this.itemsSignal();

    const updatedItems = items
      .map(item =>
        item.product.id === productId
          ? { ...item, quantity: item.quantity - 1 }
          : item
      )
      .filter(item => item.quantity > 0);

    this.itemsSignal.set(updatedItems);
    this.saveCart();
  }

  increase(productId: number): boolean {
    const items = this.itemsSignal();

    const item = items.find(
      item => item.product.id === productId
    );

    if (!item || item.quantity >= item.product.stock) {
      return false;
    }

    this.itemsSignal.set(
      items.map(item =>
        item.product.id === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );

    this.saveCart();
    return true;
  }

  remove(productId: number): void {
    this.itemsSignal.set(
      this.itemsSignal().filter(
        item => item.product.id !== productId
      )
    );

    this.saveCart();
  }

  clear(): void {
    this.itemsSignal.set([]);
    this.saveCart();
  }

  private loadCart(): CartItem[] {
    try {
      const saved = localStorage.getItem(this.storageKey);

      if (!saved) {
        return [];
      }

      const parsed: unknown = JSON.parse(saved);

      if (!Array.isArray(parsed)) {
        return [];
      }

      const validItems: CartItem[] = [];
      const usedProductIds = new Set<number>();

      for (const item of parsed) {
        if (!this.isValidCartItem(item)) {
          continue;
        }

        const product = item.product;

        if (usedProductIds.has(product.id)) {
          continue;
        }

        if (product.stock <= 0) {
          continue;
        }

        const quantity = Math.min(item.quantity, product.stock);

        validItems.push({
          product,
          quantity
        });

        usedProductIds.add(product.id);
      }

      return validItems;
    } catch {
      return [];
    }
  }

  private isValidCartItem(value: unknown): value is CartItem {
    if (typeof value !== 'object' || value === null) {
      return false;
    }

    const item = value as Record<string, unknown>;

    if (
      typeof item['quantity'] !== 'number' ||
      !Number.isInteger(item['quantity']) ||
      item['quantity'] <= 0
    ) {
      return false;
    }

    if (
      typeof item['product'] !== 'object' ||
      item['product'] === null
    ) {
      return false;
    }

    const product = item['product'] as Record<string, unknown>;

    return (
      typeof product['id'] === 'number' &&
      Number.isInteger(product['id']) &&
      product['id'] > 0 &&
      typeof product['name'] === 'string' &&
      typeof product['description'] === 'string' &&
      typeof product['price'] === 'number' &&
      Number.isFinite(product['price']) &&
      product['price'] >= 0 &&
      typeof product['stock'] === 'number' &&
      Number.isInteger(product['stock']) &&
      product['stock'] >= 0 &&
      typeof product['category'] === 'string' &&
      (typeof product['image'] === 'string' || product['image'] === null)
    );
  }

  private saveCart(): void {
    try {
      localStorage.setItem(
        this.storageKey,
        JSON.stringify(this.itemsSignal())
      );
    } catch (error) {
      console.error('Не удалось сохранить корзину:', error);
    }
  }
}

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

export interface CreateOrderItem {
  productId: number;
  quantity: number;
}

export interface CreateOrderRequest {
  recipientName: string;
  phone: string;
  address: string;
  comment?: string;
  items: CreateOrderItem[];
}

export interface OrderItem {
  product_id: number;
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Order {
  id: number;
  total: number;
  recipient_name: string;
  phone: string;
  address: string;
  comment: string | null;
  status: string;
  created_at: string;
  items: OrderItem[];
}

@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  private readonly apiUrl = 'http://localhost:3000/api/orders';

  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      Authorization: `Bearer ${this.auth.getToken()}`
    });
  }

  createOrder(data: CreateOrderRequest): Observable<{ message: string; order: Order }> {
    return this.http.post<{ message: string; order: Order }>(
      this.apiUrl,
      data,
      { headers: this.getHeaders() }
    );
  }

  getOrders(): Observable<{ orders: Order[] }> {
    return this.http.get<{ orders: Order[] }>(
      this.apiUrl,
      { headers: this.getHeaders() }
    );
  }

  getOrder(id: number): Observable<{ order: Order }> {
    return this.http.get<{ order: Order }>(
      `${this.apiUrl}/${id}`,
      { headers: this.getHeaders() }
    );
  }
}

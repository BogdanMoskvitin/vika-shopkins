import { Injectable, inject, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
}

export interface AuthResponse {
  message: string;
  token: string;
  user: User;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:3000/api/auth';
  private readonly tokenKey = 'vika-shop-token';

  private readonly userSignal = signal<User | null>(null);
  private readonly initializedSignal = signal(false);

  readonly user = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);
  readonly isInitialized = this.initializedSignal.asReadonly();

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, {
      email,
      password
    }).pipe(
      tap(response => this.saveSession(response))
    );
  }

  register(
    name: string,
    email: string,
    password: string,
    phone?: string
  ): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, {
      name,
      email,
      password,
      phone
    }).pipe(
      tap(response => this.saveSession(response))
    );
  }

  restoreSession(): void {
    const token = this.getToken();

    if (!token) {
      this.initializedSignal.set(true);
      return;
    }

    this.http.get<{ user: User }>(`${this.apiUrl}/me`, {
      headers: { Authorization: `Bearer ${token}` }
    }).subscribe({
      next: response => {
        this.userSignal.set(response.user);
        this.initializedSignal.set(true);
      },
      error: error => {
        if (error.status === 401 || error.status === 403) {
          this.logout();
          return;
        }

        console.error('Не удалось восстановить сессию:', error);

        // При временной ошибке сохраняем токен.
        // Пользователь сможет повторить попытку при следующей загрузке.
        this.initializedSignal.set(true);
      }
    });
  }

  updateProfile(
    name: string,
    phone: string
  ): Observable<{ message: string; user: User }> {
    const token = this.getToken();

    return this.http.put<{ message: string; user: User }>(
      `${this.apiUrl}/me`,
      { name, phone },
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    ).pipe(
      tap(response => this.userSignal.set(response.user))
    );
  }

  changePassword(
    currentPassword: string,
    newPassword: string
  ): Observable<{ message: string }> {
    const token = this.getToken();

    return this.http.put<{ message: string }>(
      `${this.apiUrl}/change-password`,
      { currentPassword, newPassword },
      {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    );
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    this.userSignal.set(null);
    this.initializedSignal.set(true);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private saveSession(response: AuthResponse): void {
    localStorage.setItem(this.tokenKey, response.token);
    this.userSignal.set(response.user);
    this.initializedSignal.set(true);
  }
}

import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class RegisterComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly name = signal('');
  protected readonly email = signal('');
  protected readonly phone = signal('');
  protected readonly password = signal('');
  protected readonly confirmPassword = signal('');

  protected readonly loading = signal(false);
  protected readonly error = signal('');

  submit(): void {
    this.error.set('');

    if (
      !this.name().trim() ||
      !this.email().trim() ||
      !this.password()
    ) {
      this.error.set('Заполните все обязательные поля');
      return;
    }

    if (this.name().trim().length < 2) {
      this.error.set('Имя должно содержать минимум 2 символа');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.email().trim())) {
      this.error.set('Введите корректный email');
      return;
    }

    if (this.password().length < 8) {
      this.error.set('Пароль должен содержать минимум 8 символов');
      return;
    }

    if (this.password() !== this.confirmPassword()) {
      this.error.set('Пароли не совпадают');
      return;
    }

    this.loading.set(true);

    this.auth.register(
      this.name().trim(),
      this.email().trim(),
      this.password(),
      this.phone().trim() || undefined
    ).subscribe({
      next: () => {
        this.router.navigate(['/']);
      },
      error: (error) => {
        this.error.set(
          error.error?.message || 'Не удалось зарегистрироваться'
        );
        this.loading.set(false);
      }
    });
  }
}

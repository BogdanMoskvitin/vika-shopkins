import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly email = signal('');
  protected readonly password = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  submit(): void {
    this.error.set('');

    if (!this.email().trim() || !this.password()) {
      this.error.set('Введите email и пароль');
      return;
    }

    this.loading.set(true);

    this.auth.login(
      this.email().trim(),
      this.password()
    ).subscribe({
      next: () => {
        this.router.navigate(['/']);
      },
      error: (error) => {
        this.error.set(
          error.error?.message || 'Не удалось выполнить вход'
        );
        this.loading.set(false);
      }
    });
  }
}

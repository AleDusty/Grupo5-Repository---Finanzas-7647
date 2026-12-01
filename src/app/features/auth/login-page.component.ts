import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { operacionLocal } from '../../core/services/local-store';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="ts-login-bg">
      <div class="ts-login-card">
        <div class="ts-login-icon">🥐</div>
        <h1 class="ts-login-brand">TortiShop</h1>
        <p class="ts-login-subtitle">SISTEMA DE GESTIÓN COMERCIAL Y CRÉDITOS</p>
        <p class="ts-login-desc">
          {{ modo() === 'login' ? 'Ingresa tus credenciales para continuar' : 'Crea tu cuenta local' }}
        </p>

        <div class="ts-login-tabs">
          <button type="button" [class.active]="modo() === 'login'" (click)="cambiarModo('login')">
            Iniciar sesión
          </button>
          <button type="button" [class.active]="modo() === 'registro'" (click)="cambiarModo('registro')">
            Crear cuenta
          </button>
        </div>

        @if (modo() === 'login') {
          <form (submit)="ingresar($event)" class="ts-login-form">
            <div class="ts-field">
              <label>Correo electrónico o usuario</label>
              <input class="ts-input" type="text" name="usuario" autocomplete="username" required />
            </div>
            <div class="ts-field">
              <label>Contraseña</label>
              <input class="ts-input" type="password" name="clave" autocomplete="current-password" required />
            </div>
            <p class="ts-feedback" role="alert">{{ error() }}</p>
            <button type="submit" [disabled]="ocupado()" class="ts-btn ts-btn-primary ts-btn-block">
              Iniciar sesión →
            </button>
          </form>
        } @else {
          <form (submit)="registrar($event)" class="ts-login-form">
            <div class="ts-field">
              <label>Correo electrónico o usuario</label>
              <input class="ts-input" type="text" name="usuario" autocomplete="username" required />
            </div>
            <div class="ts-field">
              <label>Nombre del negocio</label>
              <input class="ts-input" type="text" name="nombreNegocio" maxlength="100" required />
            </div>
            <div class="ts-field">
              <label>Contraseña (mínimo 8 caracteres)</label>
              <input class="ts-input" type="password" name="clave" autocomplete="new-password" minlength="8" required />
            </div>
            <div class="ts-field">
              <label>Confirmar contraseña</label>
              <input class="ts-input" type="password" name="confirmarClave" autocomplete="new-password" minlength="8" required />
            </div>
            <p class="ts-feedback" role="alert">{{ error() }}</p>
            <button type="submit" [disabled]="ocupado()" class="ts-btn ts-btn-primary ts-btn-block">
              Crear cuenta
            </button>
          </form>
        }

        <div class="ts-version-pill">🎓 TortiShop v5.0 — Gestión financiera</div>
      </div>
    </div>
  `,
  styles: [
    `
      .ts-login-bg {
        min-height: 100vh;
        background: radial-gradient(circle at top, #fdf2eb 0%, #fffdf9 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .ts-login-card {
        width: 100%;
        max-width: 420px;
        background: #ffffff;
        border: 1px solid var(--ts-border);
        border-radius: var(--ts-radius-lg);
        box-shadow: var(--ts-shadow-md);
        padding: 36px 32px;
        text-align: center;
      }
      .ts-login-icon {
        width: 54px;
        height: 54px;
        margin: 0 auto 12px;
        border-radius: 14px;
        background: var(--ts-primary);
        color: #fff;
        font-size: 1.65rem;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .ts-login-brand {
        font-size: 1.75rem;
        font-weight: 800;
        color: var(--ts-primary);
      }
      .ts-login-subtitle {
        font-size: 0.72rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        color: var(--ts-text-secondary);
        margin-top: 4px;
      }
      .ts-login-desc {
        font-size: 0.85rem;
        color: var(--ts-text-muted);
        margin: 10px 0 24px;
      }
      .ts-login-form {
        text-align: left;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .ts-login-tabs {
        display: flex;
        margin: 0 0 20px;
        border-bottom: 1px solid var(--ts-border);
      }
      .ts-login-tabs button {
        flex: 1;
        padding: 10px;
        color: var(--ts-text-secondary);
        background: transparent;
        border: 0;
        border-bottom: 2px solid transparent;
        cursor: pointer;
        font: inherit;
        font-size: 0.85rem;
      }
      .ts-login-tabs button.active {
        color: var(--ts-primary);
        border-bottom-color: var(--ts-primary);
        font-weight: 700;
      }
      .ts-feedback {
        min-height: 1.2em;
        color: #b42318;
        font-size: 0.82rem;
        margin: 0;
      }
      .ts-field label {
        display: block;
        font-size: 0.82rem;
        font-weight: 700;
        margin-bottom: 6px;
      }
      .ts-login-options {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 0.78rem;
      }
      .ts-check {
        display: flex;
        align-items: center;
        gap: 6px;
        color: var(--ts-text-secondary);
      }
      .ts-link {
        color: var(--ts-primary);
        font-weight: 600;
        text-decoration: none;
      }
      .ts-btn-block {
        width: 100%;
        padding: 12px;
        font-size: 0.95rem;
      }
      .ts-version-pill {
        display: inline-block;
        margin-top: 22px;
        font-size: 0.75rem;
        font-weight: 600;
        background: #eef2ff;
        color: #3730a3;
        padding: 5px 12px;
        border-radius: 99px;
      }
    `,
  ],
})
export class LoginPageComponent {
  private readonly router = inject(Router);

  error = signal('');
  ocupado = signal(false);
  modo = signal<'login' | 'registro'>('login');

  cambiarModo(modo: 'login' | 'registro'): void {
    this.error.set('');
    this.modo.set(modo);
  }

  async ingresar(event: Event): Promise<void> {
    event.preventDefault();
    if (this.ocupado()) return;
    const datos = new FormData(event.target as HTMLFormElement);
    this.ocupado.set(true);
    this.error.set('');
    try {
      await operacionLocal('/login', 'POST', {
        usuario: datos.get('usuario'),
        clave: datos.get('clave'),
      });
      const p = await operacionLocal<any>('/session');
      await this.router.navigate([p.rol === 'negocio' ? '/dashboard' : '/gestion']);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }

  async registrar(event: Event): Promise<void> {
    event.preventDefault();
    if (this.ocupado()) return;
    const form = event.target as HTMLFormElement;
    const datos = new FormData(form);
    const clave = datos.get('clave');
    if (clave !== datos.get('confirmarClave')) {
      this.error.set('Las contraseñas no coinciden.');
      return;
    }
    this.ocupado.set(true);
    this.error.set('');
    try {
      await operacionLocal('/register', 'POST', {
        usuario: datos.get('usuario'),
        nombreNegocio: datos.get('nombreNegocio'),
        clave,
      });
      const p = await operacionLocal<any>('/session');
      await this.router.navigate([p.rol === 'negocio' ? '/dashboard' : '/gestion']);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }
}

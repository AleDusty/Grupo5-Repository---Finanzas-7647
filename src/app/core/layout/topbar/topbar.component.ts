import { Component, Output, EventEmitter, signal } from '@angular/core';
import { operacionLocal } from '../../services/local-store';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <header class="ts-topbar">
      <div class="ts-topbar-left">
        <button class="ts-menu-btn" (click)="toggleSidebar.emit()" aria-label="Menú">☰</button>
        <span class="ts-env-title">{{ perfil()?.nombreNegocio || 'TortiShop' }}</span>
        <span class="ts-json-pill">Modo local · SQLite</span>
      </div>

      <div class="ts-topbar-right">
        <div class="ts-user-info">
          <div class="ts-user-text">
            <span class="ts-user-name">{{ perfil()?.usuario || 'TortiShop' }}</span>
            <span class="ts-user-role">{{ perfil()?.rol || '' }}</span>
          </div>
          <div class="ts-avatar">TS</div>
        </div>
        <button class="ts-account-button" type="button" (click)="mostrarCambioClave.set(true)">
          Cambiar contraseña
        </button>
      </div>
    </header>
    @if (mostrarCambioClave()) {
      <div class="ts-dialog-backdrop" (click)="cerrarCambioClave()">
        <section
          class="ts-password-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="password-title"
          (click)="$event.stopPropagation()"
        >
          <h2 id="password-title">Cambiar contraseña</h2>
          <form (submit)="actualizarClave($event)">
            <label>Contraseña actual
              <input class="ts-input" type="password" name="claveActual" autocomplete="current-password" required />
            </label>
            <label>Nueva contraseña (mínimo 8 caracteres)
              <input class="ts-input" type="password" name="claveNueva" autocomplete="new-password" minlength="8" required />
            </label>
            <label>Confirmar nueva contraseña
              <input class="ts-input" type="password" name="confirmarClave" autocomplete="new-password" minlength="8" required />
            </label>
            <p class="ts-password-message" [class.ts-password-error]="errorClave()" role="status">
              {{ errorClave() || mensajeClave() }}
            </p>
            <div class="ts-password-actions">
              <button type="button" class="ts-account-button" (click)="cerrarCambioClave()">Cancelar</button>
              <button type="submit" class="ts-account-button ts-account-primary" [disabled]="ocupado()">
                Guardar contraseña
              </button>
            </div>
          </form>
        </section>
      </div>
    }
  `,
  styles: [
    `
      .ts-topbar {
        height: var(--ts-topbar-height);
        background: var(--ts-surface);
        border-bottom: 1px solid var(--ts-border);
        padding: 0 24px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        position: sticky;
        top: 0;
        z-index: 30;
      }
      .ts-topbar-left,
      .ts-topbar-right {
        display: flex;
        align-items: center;
        gap: 14px;
      }
      .ts-account-button {
        background: var(--ts-accent-cream);
        border: 1px solid var(--ts-border);
        border-radius: 8px;
        padding: 8px 12px;
        color: var(--ts-primary);
        font: inherit;
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
      }
      .ts-account-primary {
        background: var(--ts-primary);
        color: #fff;
      }
      .ts-account-button:disabled {
        opacity: 0.65;
        cursor: wait;
      }
      .ts-dialog-backdrop {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: grid;
        place-items: center;
        padding: 20px;
        background: rgba(25, 20, 18, 0.45);
      }
      .ts-password-dialog {
        width: min(100%, 420px);
        padding: 24px;
        border-radius: var(--ts-radius-lg);
        background: var(--ts-surface);
        box-shadow: var(--ts-shadow-md);
      }
      .ts-password-dialog h2 {
        margin: 0 0 18px;
        color: var(--ts-text-main);
        font-size: 1.2rem;
      }
      .ts-password-dialog form {
        display: grid;
        gap: 14px;
      }
      .ts-password-dialog label {
        display: grid;
        gap: 6px;
        color: var(--ts-text-main);
        font-size: 0.82rem;
        font-weight: 700;
      }
      .ts-password-message {
        min-height: 1.2em;
        margin: 0;
        color: #18794e;
        font-size: 0.82rem;
      }
      .ts-password-error {
        color: #b42318;
      }
      .ts-password-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
      }
      .ts-menu-btn {
        display: none;
        background: var(--ts-accent-cream);
        border: 1px solid var(--ts-border);
        border-radius: 8px;
        padding: 6px 10px;
        font-size: 1.1rem;
        cursor: pointer;
      }
      .ts-env-title {
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.05em;
        color: var(--ts-text-secondary);
      }
      .ts-json-pill {
        font-size: 0.72rem;
        font-weight: 700;
        background: var(--ts-accent-cream);
        color: var(--ts-primary);
        border: 1px solid var(--ts-border);
        padding: 3px 10px;
        border-radius: 99px;
      }
      .ts-branch-select {
        width: auto;
        padding: 7px 12px;
        font-size: 0.8rem;
        font-weight: 600;
      }
      .ts-user-info {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .ts-user-text {
        text-align: right;
      }
      .ts-user-name {
        display: block;
        font-size: 0.85rem;
        font-weight: 700;
        color: var(--ts-text-main);
      }
      .ts-user-role {
        display: block;
        font-size: 0.72rem;
        color: var(--ts-text-muted);
      }
      .ts-avatar {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        background: var(--ts-primary);
        color: #fff;
        font-weight: 700;
        font-size: 0.85rem;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      @media (max-width: 960px) {
        .ts-menu-btn {
          display: inline-flex;
        }
        .ts-env-title,
        .ts-user-text {
          display: none;
        }
        .ts-topbar {
          padding: 0 12px;
        }
      }
    `,
  ],
})
export class TopbarComponent {
  perfil = signal<any>(null);
  mostrarCambioClave = signal(false);
  errorClave = signal('');
  mensajeClave = signal('');
  ocupado = signal(false);

  constructor() {
    void operacionLocal('/session')
      .then((p) => this.perfil.set(p))
      .catch(() => {});
  }

  cerrarCambioClave(): void {
    if (this.ocupado()) return;
    this.mostrarCambioClave.set(false);
    this.errorClave.set('');
    this.mensajeClave.set('');
  }

  async actualizarClave(event: Event): Promise<void> {
    event.preventDefault();
    if (this.ocupado()) return;
    const form = event.target as HTMLFormElement;
    const datos = new FormData(form);
    if (datos.get('claveNueva') !== datos.get('confirmarClave')) {
      this.errorClave.set('Las contraseñas nuevas no coinciden.');
      this.mensajeClave.set('');
      return;
    }
    this.ocupado.set(true);
    this.errorClave.set('');
    this.mensajeClave.set('');
    try {
      await operacionLocal('/password', 'POST', {
        claveActual: datos.get('claveActual'),
        claveNueva: datos.get('claveNueva'),
      });
      form.reset();
      this.mensajeClave.set('Contraseña actualizada correctamente.');
    } catch (error) {
      this.errorClave.set((error as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }

  @Output() toggleSidebar = new EventEmitter<void>();
}

import { Component, inject, signal, computed, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { JsonDataService } from '../../core/services/json-data.service';
import { Producto } from '../../shared/models/producto.model';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { operacionLocal } from '../../core/services/local-store';
import { Sucursal } from '../../shared/models/sucursal.model';
import { ItemInventario } from '../../shared/models/inventario.model';
import { r2 } from '../../core/finanzas/motor-financiero';

type ItemCarrito = {
  productoId: number;
  nombre: string;
  moneda: string;
  precio: number;
  cantidad: number;
  total: number;
};

@Component({
  selector: 'app-venta-pos-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PageHeaderComponent],
  template: `
    <app-page-header
      breadcrumb="Operación comercial · Caja"
      title="Caja POS"
      subtitle="Registra ventas al contado y revisa los cobros recientes."
    >
      <a class="ts-btn ts-btn-secondary" routerLink="/creditos/nueva">Registrar venta a crédito</a>
    </app-page-header>

    <div class="pos-layout">
      <section class="ts-card pos-checkout">
        <div class="section-heading">
          <div>
            <span class="eyebrow">Nueva operación</span>
            <h2>Venta al contado</h2>
          </div>
          <span class="pos-badge">CAJA</span>
        </div>

        <label for="pos-branch">Sucursal</label>
        <select id="pos-branch" class="ts-select" [(ngModel)]="sucursalId">
          <option [ngValue]="0">Seleccione sucursal</option>
          @for (s of sucursales(); track s.sucursal_id) {
            <option [ngValue]="s.sucursal_id">{{ s.nombre_sucursal }}</option>
          }
        </select>

        <div class="product-picker">
          <div class="picker-product">
            <label for="pos-product">Producto</label>
            <select id="pos-product" class="ts-select" [(ngModel)]="id">
              <option [ngValue]="0">Seleccione producto</option>
              @for (p of productos(); track p.producto_id) {
                <option [ngValue]="p.producto_id">
                  {{ p.nombre_producto }} · {{ p.monedaPrecio || 'PEN' }}
                  {{ p.precio_contado | number: '1.2-2' }} · Stock: {{ stockDisponible(p.producto_id) }}
                </option>
              }
            </select>
          </div>
          <div class="picker-quantity">
            <label for="pos-quantity">Cantidad</label>
            <input
              id="pos-quantity"
              class="ts-input"
              type="number"
              min="1"
              max="10000"
              [(ngModel)]="cantidad"
            />
          </div>
          <button class="ts-btn ts-btn-primary add-button" type="button" (click)="agregar()">
            Agregar
          </button>
        </div>

        <div class="cart-heading">
          <h3>Productos de la venta</h3>
          <span>{{ carrito().length }} {{ carrito().length === 1 ? 'artículo' : 'artículos' }}</span>
        </div>
        <div class="cart-list">
          @for (i of carrito(); track i.productoId) {
            <div class="cart-row">
              <div class="cart-item-name">
                <strong>{{ i.nombre }}</strong>
                <small>{{ i.moneda }} {{ i.precio | number: '1.2-2' }} por unidad</small>
              </div>
              <div class="quantity-controls" [attr.aria-label]="'Cantidad de ' + i.nombre">
                <button type="button" (click)="cambiarCantidad(i.productoId, -1)" aria-label="Reducir cantidad">−</button>
                <span>{{ i.cantidad }}</span>
                <button type="button" (click)="cambiarCantidad(i.productoId, 1)" aria-label="Aumentar cantidad">+</button>
              </div>
              <strong class="line-total">{{ i.moneda }} {{ i.total | number: '1.2-2' }}</strong>
              <button
                type="button"
                class="remove-button"
                (click)="quitar(i.productoId)"
                [attr.aria-label]="'Quitar ' + i.nombre"
              >Quitar</button>
            </div>
          } @empty {
            <div class="empty-cart">
              <span aria-hidden="true">🛒</span>
              <p>Agrega productos para iniciar una venta.</p>
            </div>
          }
        </div>

        <p class="feedback" role="status">{{ mensaje }}</p>
        <div class="checkout-footer">
          <div class="total-label">
            <span>Total a cobrar</span>
            <strong>{{ carrito()[0]?.moneda || 'PEN' }} {{ total() | number: '1.2-2' }}</strong>
          </div>
          <div class="checkout-actions">
            <button
              class="ts-btn ts-btn-secondary"
              type="button"
              (click)="limpiar()"
              [disabled]="!carrito().length || ocupado"
            >Vaciar</button>
            <button
              class="ts-btn ts-btn-primary"
              type="button"
              (click)="confirmar()"
              [disabled]="!carrito().length || ocupado || !sucursalId"
            >
              {{ ocupado ? 'Procesando…' : 'Cobrar venta' }}
            </button>
          </div>
        </div>
      </section>

      <aside class="ts-card pos-history">
        <div class="section-heading">
          <div>
            <span class="eyebrow">Actividad</span>
            <h2>Ventas recientes</h2>
          </div>
          <span class="history-count">{{ historial().length }}</span>
        </div>
        @for (v of historial().slice().reverse().slice(0, 8); track v.id) {
          <article class="history-row">
            <div>
              <strong>{{ v.fecha }}</strong>
              <small>{{ v.id }}</small>
            </div>
            <strong>{{ v.moneda || 'PEN' }} {{ v.total | number: '1.2-2' }}</strong>
          </article>
        } @empty {
          <p class="history-empty">Aquí aparecerán las ventas que registres.</p>
        }
      </aside>
    </div>
  `,
  styles: [
    `
      .pos-layout {
        display: grid;
        grid-template-columns: minmax(0, 1.65fr) minmax(270px, 0.85fr);
        align-items: start;
        gap: 20px;
      }
      .pos-checkout,
      .pos-history {
        padding: 24px;
      }
      .section-heading,
      .cart-heading,
      .checkout-footer,
      .checkout-actions,
      .history-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
      }
      .section-heading {
        margin-bottom: 22px;
      }
      .section-heading h2 {
        font-size: 1.15rem;
      }
      .eyebrow {
        color: var(--ts-primary);
        font-size: 0.7rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .pos-badge,
      .history-count {
        display: grid;
        min-width: 38px;
        height: 34px;
        place-items: center;
        padding: 0 10px;
        border-radius: 99px;
        background: var(--ts-primary-soft);
        color: var(--ts-primary);
        font-size: 0.75rem;
        font-weight: 800;
      }
      label {
        display: block;
        margin: 14px 0 6px;
        font-size: 0.8rem;
        font-weight: 700;
      }
      .product-picker {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 100px auto;
        align-items: end;
        gap: 12px;
        margin-top: 6px;
      }
      .add-button {
        margin-bottom: 1px;
        min-height: 42px;
      }
      .cart-heading {
        margin: 28px 0 10px;
      }
      .cart-heading h3 {
        font-size: 0.9rem;
      }
      .cart-heading > span,
      .cart-item-name small,
      .history-row small {
        color: var(--ts-text-muted);
        font-size: 0.75rem;
      }
      .cart-list {
        border-top: 1px solid var(--ts-border-subtle);
        border-bottom: 1px solid var(--ts-border-subtle);
      }
      .cart-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto auto;
        align-items: center;
        gap: 14px;
        padding: 14px 2px;
        border-bottom: 1px solid var(--ts-border-subtle);
      }
      .cart-row:last-child {
        border-bottom: 0;
      }
      .cart-item-name strong,
      .cart-item-name small,
      .history-row small {
        display: block;
      }
      .quantity-controls {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .quantity-controls button {
        width: 30px;
        height: 30px;
        border: 1px solid var(--ts-border);
        border-radius: 8px;
        background: white;
        color: var(--ts-primary);
        cursor: pointer;
        font-size: 1rem;
      }
      .line-total {
        min-width: 100px;
        text-align: right;
        font-size: 0.85rem;
      }
      .remove-button {
        border: 0;
        background: transparent;
        color: var(--ts-danger-text);
        cursor: pointer;
        font: inherit;
        font-size: 0.75rem;
        font-weight: 700;
      }
      .empty-cart,
      .history-empty {
        padding: 28px 12px;
        color: var(--ts-text-muted);
        text-align: center;
        font-size: 0.82rem;
      }
      .empty-cart span {
        display: block;
        margin-bottom: 7px;
        font-size: 1.5rem;
      }
      .feedback {
        min-height: 1.4em;
        margin-top: 10px;
        color: var(--ts-success-text);
        font-size: 0.82rem;
      }
      .checkout-footer {
        align-items: end;
        margin-top: 12px;
      }
      .total-label span,
      .total-label strong {
        display: block;
      }
      .total-label span {
        color: var(--ts-text-secondary);
        font-size: 0.78rem;
      }
      .total-label strong {
        color: var(--ts-text-main);
        font-size: 1.45rem;
      }
      .checkout-actions {
        justify-content: flex-end;
      }
      .history-row {
        padding: 13px 0;
        border-bottom: 1px solid var(--ts-border-subtle);
        font-size: 0.82rem;
      }
      .history-row:last-child {
        border-bottom: 0;
      }
      .history-row > strong {
        white-space: nowrap;
      }
      @media (max-width: 900px) {
        .pos-layout {
          grid-template-columns: 1fr;
        }
      }
      @media (max-width: 620px) {
        .pos-checkout,
        .pos-history {
          padding: 18px;
        }
        .product-picker {
          grid-template-columns: minmax(0, 1fr) 90px;
        }
        .add-button {
          grid-column: 1 / -1;
          width: 100%;
        }
        .cart-row {
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 8px;
        }
        .line-total {
          text-align: left;
        }
        .checkout-footer {
          align-items: stretch;
          flex-direction: column;
        }
        .checkout-actions > button {
          flex: 1;
        }
      }
    `,
  ],
})
export class VentaPosPageComponent implements OnInit {
  cdr = inject(ChangeDetectorRef);
  ocupado = false;
  sucursales = signal<Sucursal[]>([]);
  sucursalId = 0;
  json = inject(JsonDataService);
  productos = signal<Producto[]>([]);
  inventario = signal<ItemInventario[]>([]);
  id = 0;
  cantidad = 1;
  mensaje = '';
  carrito = signal<ItemCarrito[]>([]);
  total = computed(() => r2(this.carrito().reduce((a, i) => a + i.total, 0)));
  historial = signal<any[]>([]);

  ngOnInit() {
    this.json
      .getData<Producto[]>('productos')
      .subscribe((p) =>
        this.productos.set(p.filter((x) => x.estado_disponibilidad === 'Disponible')),
      );
    this.json.getData<Sucursal[]>('sucursales').subscribe((s) => {
      this.sucursales.set(s.filter((x) => x.estado === 'Operativa'));
      this.sucursalId = this.sucursales()[0]?.sucursal_id ?? 0;
    });
    void this.cargarInventario();
    operacionLocal<any[]>('/ventas-contado')
      .then((v) => this.historial.set(v))
      .catch((e) => {
        this.mensaje = e.message;
        this.cdr.markForCheck();
      });
  }

  private async cargarInventario(): Promise<boolean> {
    try {
      this.inventario.set(await operacionLocal<ItemInventario[]>('/data/inventario'));
      return true;
    } catch (e) {
      this.mensaje = (e as Error).message;
      this.cdr.markForCheck();
      return false;
    }
  }

  stockDisponible(productoId: number): number {
    return (
      this.inventario().find(
        (item) => item.productoId === productoId && item.sucursalId === this.sucursalId,
      )?.stock_actual ?? 0
    );
  }

  agregar() {
    const p = this.productos().find((x) => x.producto_id === this.id);
    if (!p || !Number.isInteger(this.cantidad) || this.cantidad < 1 || this.cantidad > 10000) {
      this.mensaje = 'Seleccione un producto y una cantidad válida (1–10 000).';
      return;
    }
    const moneda = p.monedaPrecio ?? 'PEN';
    if (this.carrito().some((i) => i.moneda !== moneda)) {
      this.mensaje = 'No mezcle monedas en la misma venta.';
      return;
    }
    const existente = this.carrito().find((item) => item.productoId === p.producto_id);
    if ((existente?.cantidad ?? 0) + this.cantidad > this.stockDisponible(p.producto_id)) {
      this.mensaje = `Stock insuficiente para ${p.nombre_producto} en esta sucursal.`;
      return;
    }
    if (existente && existente.cantidad + this.cantidad > 10000) {
      this.mensaje = 'La cantidad máxima por producto es 10 000.';
      return;
    }
    this.carrito.update((items) => {
      const current = items.find((item) => item.productoId === p.producto_id);
      if (current) {
        const cantidad = current.cantidad + this.cantidad;
        return items.map((item) =>
          item.productoId === p.producto_id
            ? { ...item, cantidad, total: r2(p.precio_contado * cantidad) }
            : item,
        );
      }
      return [
        ...items,
        {
          productoId: p.producto_id,
          nombre: p.nombre_producto,
          moneda,
          precio: p.precio_contado,
          cantidad: this.cantidad,
          total: r2(p.precio_contado * this.cantidad),
        },
      ];
    });
    this.cantidad = 1;
    this.mensaje = '';
  }

  cambiarCantidad(productoId: number, cambio: number) {
    const item = this.carrito().find((current) => current.productoId === productoId);
    if (
      item &&
      cambio > 0 &&
      item.cantidad + cambio > this.stockDisponible(productoId)
    ) {
      this.mensaje = `Stock insuficiente para ${item.nombre} en esta sucursal.`;
      return;
    }
    this.carrito.update((items) =>
      items
        .map((item) => {
          if (item.productoId !== productoId) return item;
          const cantidad = item.cantidad + cambio;
          return cantidad < 1
            ? null
            : { ...item, cantidad, total: r2(item.precio * cantidad) };
        })
        .filter((item): item is ItemCarrito => item !== null),
    );
    this.mensaje = '';
  }

  quitar(productoId: number) {
    this.carrito.update((items) => items.filter((item) => item.productoId !== productoId));
  }

  limpiar() {
    this.carrito.set([]);
    this.mensaje = '';
  }

  async confirmar() {
    if (!this.carrito().length || this.ocupado || !this.sucursalId) return;
    this.ocupado = true;
    try {
      const v = await operacionLocal<any>('/ventas-contado', 'POST', {
        sucursalId: this.sucursalId,
        items: this.carrito().map((i) => ({ productoId: i.productoId, cantidad: i.cantidad })),
      });
      this.historial.update((l) => [...l, v]);
      this.carrito.set([]);
      this.mensaje = (await this.cargarInventario())
        ? 'Venta registrada correctamente.'
        : 'Venta registrada, pero no se pudo actualizar la vista del stock.';
    } catch (e) {
      this.mensaje = (e as Error).message;
    } finally {
      this.ocupado = false;
      this.cdr.markForCheck();
    }
  }
}

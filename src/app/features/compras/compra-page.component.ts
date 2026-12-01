import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { operacionLocal } from '../../core/services/local-store';

interface CompraItem {
  productoId: number;
  producto: string;
  sku: string;
  cantidad: number;
  costoUnitario: number;
  moneda: string;
  total: number;
}

@Component({
  selector: 'app-compra-page',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <app-page-header
      breadcrumb="Operación comercial · Compras"
      title="Compras y recepción"
      subtitle="Registra productos recibidos de proveedores y actualiza el inventario de la sucursal."
    />

    <p role="status" style="margin-bottom: 12px">{{ mensaje }}</p>
    <section class="ts-card" style="margin-bottom: 20px">
      <h2 style="margin-bottom: 16px">Registrar compra recibida</h2>
      <div class="purchase-form">
        <label
          >Proveedor
          <select class="ts-select" [(ngModel)]="proveedorId">
            <option [ngValue]="0">Seleccione proveedor</option>
            @for (proveedor of proveedores; track proveedor.proveedor_id) {
              <option [ngValue]="proveedor.proveedor_id">{{ proveedor.razon_social }}</option>
            }
          </select>
        </label>
        <label
          >Sucursal que recibe
          <select class="ts-select" [(ngModel)]="sucursalId">
            @for (sucursal of sucursales; track sucursal.sucursal_id) {
              <option [ngValue]="sucursal.sucursal_id">{{ sucursal.nombre_sucursal }}</option>
            }
          </select>
        </label>
        <label
          >Producto
          <select class="ts-select" [(ngModel)]="productoId">
            <option [ngValue]="0">Seleccione producto</option>
            @for (producto of productos; track producto.producto_id) {
              <option [ngValue]="producto.producto_id">{{ producto.nombre_producto }}</option>
            }
          </select>
        </label>
        <label
          >Cantidad recibida
          <input class="ts-input" type="number" min="1" step="1" [(ngModel)]="cantidad" />
        </label>
        <label
          >Costo unitario
          <input
            class="ts-input"
            type="number"
            min="0.01"
            step="0.01"
            [(ngModel)]="costoUnitario"
          />
        </label>
        <button class="ts-btn ts-btn-secondary" type="button" (click)="agregarItem()">
          Agregar producto
        </button>
      </div>

      @if (items.length) {
        <div style="overflow-x: auto; margin-top: 20px">
          <table class="purchase-table">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Costo unitario</th>
                <th>Subtotal</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              @for (item of items; track $index; let i = $index) {
                <tr>
                  <td>{{ item.producto }} <small>({{ item.sku }})</small></td>
                  <td>{{ item.cantidad }}</td>
                  <td>{{ item.costoUnitario | number: '1.2-2' }} {{ item.moneda }}</td>
                  <td>{{ item.total | number: '1.2-2' }} {{ item.moneda }}</td>
                  <td>
                    <button class="ts-btn ts-btn-ghost" type="button" (click)="quitarItem(i)">
                      Quitar
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="purchase-total">
          <strong>Total: {{ total | number: '1.2-2' }} {{ items[0].moneda }}</strong>
          <button
            class="ts-btn ts-btn-primary"
            type="button"
            [disabled]="ocupado"
            (click)="guardarCompra()"
          >
            Confirmar recepción
          </button>
        </div>
      }
    </section>

    <section class="ts-card">
      <h2 style="margin-bottom: 12px">Historial de compras</h2>
      @if (!compras.length) {
        <p>Aún no hay compras registradas.</p>
      } @else {
        <div style="overflow-x: auto">
          <table class="purchase-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Proveedor</th>
                <th>Sucursal</th>
                <th>Productos recibidos</th>
                <th>Total</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              @for (compra of compras; track compra.id) {
                <tr>
                  <td>{{ compra.fecha }}</td>
                  <td>{{ compra.proveedor }}</td>
                  <td>{{ compra.sucursal }}</td>
                  <td>
                    @for (item of compra.items; track $index) {
                      <div>{{ item.producto }} × {{ item.cantidad }}</div>
                    }
                  </td>
                  <td>{{ compra.total | number: '1.2-2' }} {{ compra.moneda }}</td>
                  <td>{{ compra.estado }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .purchase-form {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
        align-items: end;
        gap: 12px;
      }
      .purchase-form label {
        display: grid;
        gap: 6px;
      }
      .purchase-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
      }
      .purchase-table th,
      .purchase-table td {
        padding: 10px 12px;
        border-bottom: 1px solid var(--ts-border);
        vertical-align: top;
      }
      .purchase-table th {
        color: var(--ts-text-secondary);
        font-size: 0.8rem;
      }
      .purchase-total {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 16px;
        margin-top: 16px;
      }
      @media (max-width: 560px) {
        .purchase-total {
          align-items: stretch;
          flex-direction: column;
        }
      }
    `,
  ],
})
export class CompraPageComponent implements OnInit {
  private readonly cdr = inject(ChangeDetectorRef);
  proveedores: any[] = [];
  sucursales: any[] = [];
  productos: any[] = [];
  compras: any[] = [];
  items: CompraItem[] = [];
  proveedorId = 0;
  sucursalId = 1;
  productoId = 0;
  cantidad = 1;
  costoUnitario = 0;
  ocupado = false;
  mensaje = '';

  get total() {
    return Math.round(this.items.reduce((sum, item) => sum + item.total, 0) * 100) / 100;
  }

  ngOnInit() {
    void this.cargar();
  }

  private async cargar() {
    try {
      [this.proveedores, this.sucursales, this.productos, this.compras] = await Promise.all([
        operacionLocal<any[]>('/data/proveedores'),
        operacionLocal<any[]>('/data/sucursales'),
        operacionLocal<any[]>('/data/productos'),
        operacionLocal<any[]>('/compras'),
      ]);
    } catch (error) {
      this.mensaje = (error as Error).message;
    } finally {
      this.cdr.markForCheck();
    }
  }

  agregarItem() {
    const producto = this.productos.find((item) => item.producto_id === Number(this.productoId));
    if (!producto || !Number.isSafeInteger(Number(this.cantidad)) || Number(this.cantidad) < 1) {
      this.mensaje = 'Seleccione un producto e indique una cantidad válida.';
      return;
    }
    if (!Number.isFinite(Number(this.costoUnitario)) || Number(this.costoUnitario) <= 0) {
      this.mensaje = 'Ingrese un costo unitario mayor a cero.';
      return;
    }
    if (this.items.length && this.items[0].moneda !== (producto.monedaPrecio ?? 'PEN')) {
      this.mensaje = 'No se pueden mezclar monedas en una misma compra.';
      return;
    }
    const costo = Math.round(Number(this.costoUnitario) * 100) / 100;
    this.items = [
      ...this.items,
      {
        productoId: producto.producto_id,
        producto: producto.nombre_producto,
        sku: producto.sku,
        cantidad: Number(this.cantidad),
        costoUnitario: costo,
        moneda: producto.monedaPrecio ?? 'PEN',
        total: Math.round(costo * Number(this.cantidad) * 100) / 100,
      },
    ];
    this.mensaje = '';
  }

  quitarItem(index: number) {
    this.items = this.items.filter((_, i) => i !== index);
  }

  async guardarCompra() {
    if (this.ocupado) return;
    this.ocupado = true;
    this.mensaje = '';
    try {
      await operacionLocal('/compras', 'POST', {
        proveedorId: Number(this.proveedorId),
        sucursalId: Number(this.sucursalId),
        items: this.items.map(({ productoId, cantidad, costoUnitario }) => ({
          productoId,
          cantidad,
          costoUnitario,
        })),
      });
      this.items = [];
      this.productoId = 0;
      this.cantidad = 1;
      this.costoUnitario = 0;
      this.mensaje = 'Compra recibida y stock actualizado.';
      this.compras = await operacionLocal('/compras');
    } catch (error) {
      this.mensaje = (error as Error).message;
    } finally {
      this.ocupado = false;
      this.cdr.markForCheck();
    }
  }
}

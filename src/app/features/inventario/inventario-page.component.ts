import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { ItemInventario } from '../../shared/models/inventario.model';
import { operacionLocal } from '../../core/services/local-store';

@Component({
  selector: 'app-inventario-page',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <app-page-header
      breadcrumb="Operación comercial · Inventario"
      title="Inventario / Stock"
      subtitle="Consulta las existencias por sucursal y registra aumentos o disminuciones."
    />

    <p role="status">{{ mensaje }}</p>
    <section class="ts-card adjustment-card">
      <h2>Ajustar stock</h2>
      <div class="adjustment-form">
        <label>
          Producto y sucursal
          <select class="ts-select" [(ngModel)]="inventarioId">
            <option [ngValue]="0">Seleccione un registro</option>
            @for (item of inventario; track item.inventario_id) {
              <option [ngValue]="item.inventario_id">
                {{ item.producto }} · {{ item.sucursal }} (stock: {{ item.stock_actual }})
              </option>
            }
          </select>
        </label>
        <label>
          Movimiento
          <select class="ts-select" [(ngModel)]="operacion">
            <option value="aumentar">Aumentar</option>
            <option value="disminuir">Disminuir</option>
          </select>
        </label>
        <label>
          Cantidad
          <input class="ts-input" type="number" min="1" max="10000" step="1" [(ngModel)]="cantidad" />
        </label>
        <button
          class="ts-btn ts-btn-primary"
          type="button"
          [disabled]="ocupado || !inventarioId"
          (click)="ajustar()"
        >
          {{ ocupado ? 'Guardando…' : 'Actualizar stock' }}
        </button>
      </div>
    </section>

    <section class="ts-card inventory-card">
      <h2>Existencias por sucursal</h2>
      <div class="table-scroll">
        <table class="inventory-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Producto</th>
              <th>Categoría</th>
              <th>Sucursal</th>
              <th>Stock actual</th>
              <th>Mínimo</th>
              <th>Unidad</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            @for (item of inventario; track item.inventario_id) {
              <tr>
                <td>{{ item.sku }}</td>
                <td>{{ item.producto }}</td>
                <td>{{ item.categoria }}</td>
                <td>{{ item.sucursal }}</td>
                <td>{{ item.stock_actual }}</td>
                <td>{{ item.stock_minimo }}</td>
                <td>{{ item.unidad_medida }}</td>
                <td>{{ item.estado_stock }}</td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8">No hay existencias registradas.</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: [
    `
      .adjustment-card,
      .inventory-card {
        padding: 22px;
        margin-bottom: 20px;
      }
      h2 {
        margin-bottom: 14px;
        font-size: 1.05rem;
      }
      .adjustment-form {
        display: grid;
        grid-template-columns: minmax(220px, 2fr) minmax(140px, 1fr) minmax(110px, 0.7fr) auto;
        align-items: end;
        gap: 12px;
      }
      label {
        display: grid;
        gap: 6px;
        font-size: 0.8rem;
        font-weight: 700;
      }
      .inventory-table {
        width: 100%;
        border-collapse: collapse;
        text-align: left;
      }
      .inventory-table th,
      .inventory-table td {
        padding: 10px 12px;
        border-bottom: 1px solid var(--ts-border);
      }
      .inventory-table th {
        color: var(--ts-text-secondary);
        font-size: 0.8rem;
      }
      .table-scroll {
        overflow-x: auto;
      }
      @media (max-width: 760px) {
        .adjustment-form {
          grid-template-columns: 1fr 1fr;
        }
        .adjustment-form label:first-child,
        .adjustment-form button {
          grid-column: 1 / -1;
        }
      }
    `,
  ],
})
export class InventarioPageComponent implements OnInit {
  private readonly cdr = inject(ChangeDetectorRef);
  inventario: ItemInventario[] = [];
  inventarioId = 0;
  operacion: 'aumentar' | 'disminuir' = 'aumentar';
  cantidad = 1;
  ocupado = false;
  mensaje = '';

  ngOnInit() {
    void this.cargar();
  }

  private async cargar() {
    try {
      this.inventario = await operacionLocal<ItemInventario[]>('/data/inventario');
    } catch (error) {
      this.mensaje = (error as Error).message;
    } finally {
      this.cdr.markForCheck();
    }
  }

  async ajustar() {
    if (this.ocupado) return;
    this.ocupado = true;
    this.mensaje = '';
    try {
      await operacionLocal('/inventario/ajustar', 'POST', {
        inventarioId: Number(this.inventarioId),
        operacion: this.operacion,
        cantidad: Number(this.cantidad),
      });
      await this.cargar();
      this.mensaje = 'Stock actualizado correctamente.';
    } catch (error) {
      this.mensaje = (error as Error).message;
    } finally {
      this.ocupado = false;
      this.cdr.markForCheck();
    }
  }
}

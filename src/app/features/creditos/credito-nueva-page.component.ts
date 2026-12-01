import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header.component';
import { DataTableComponent } from '../../shared/components/data-table/data-table.component';
import { JsonDataService } from '../../core/services/json-data.service';
import { VentaCreditoService } from '../../core/services/venta-credito.service';
import { Cliente } from '../../shared/models/cliente.model';
import { Producto } from '../../shared/models/producto.model';
import { Sucursal } from '../../shared/models/sucursal.model';
import { operacionLocal } from '../../core/services/local-store';
import { horaLima } from '../../core/services/condiciones';
import {
  TipoTasa,
  ResultadoVenta,
  procesarVentaCredito,
  hoyLocal,
  r2,
} from '../../core/finanzas/motor-financiero';

const hoy = hoyLocal;
const num = (e: Event) => Number((e.target as HTMLInputElement).value);
const txt = (e: Event) => (e.target as HTMLInputElement).value;

@Component({
  selector: 'app-credito-nueva-page',
  standalone: true,
  imports: [CommonModule, PageHeaderComponent, DataTableComponent],
  template: `
    <app-page-header
      breadcrumb="Créditos y cuentas · Nueva venta"
      title="Nueva venta a crédito"
      subtitle="Simulación con el motor financiero (método francés, base 360)."
    />

    <div class="credito-grid">
      <section class="ts-card form-card">
        <div class="form-card-heading">
          <div>
            <span class="eyebrow">Nueva operación</span>
            <h2>Datos de la venta</h2>
          </div>
          <span class="step-badge">01</span>
        </div>

        <div class="form-grid">
          <div class="field-group">
            <label for="credito-sucursal">Sucursal</label>
            <select id="credito-sucursal" class="ts-select" [value]="sucursalId()" (change)="sucursalId.set(num($event))">
              <option value="0">Seleccione sucursal</option>
              @for (s of sucursales(); track s.sucursal_id) {
                <option [value]="s.sucursal_id">{{ s.nombre_sucursal }}</option>
              }
            </select>
          </div>
          <div class="field-group">
            <label for="credito-cliente">Cliente</label>
            <select id="credito-cliente" class="ts-select" (change)="seleccionarCliente(num($event))">
              <option value="0">Selecciona un cliente</option>
              @for (c of clientes(); track c.cliente_id) {
                <option [value]="c.cliente_id">{{ c.nombres_razon_social }}</option>
              }
            </select>
          </div>
        </div>

        <div class="product-section">
          <div class="product-section-heading">
            <div>
              <span class="eyebrow">Detalle de compra</span>
              <h3>Productos del crédito</h3>
            </div>
            <span class="item-count">{{ articulos().length }} en la venta</span>
          </div>
          <label for="credito-producto">Agregar producto</label>
          <div class="product-picker">
            <select
              id="credito-producto"
              class="ts-select"
              [value]="productoId()"
              (change)="productoId.set(num($event))"
            >
              <option value="0">Consumo libre / importe manual</option>
              @for (p of productos(); track p.producto_id) {
                <option [value]="p.producto_id">
                  {{ p.icono }} {{ p.nombre_producto }} · {{ p.monedaPrecio || 'PEN' }}
                  {{ p.precio_credito | number: '1.2-2' }}
                </option>
              }
            </select>
            @if (productoId()) {
              <input
                class="ts-input product-quantity"
                aria-label="Cantidad del producto"
                type="number"
                min="1"
                max="10000"
                [value]="cantidadProducto()"
                (input)="cantidadProducto.set(num($event))"
              />
              <button type="button" class="ts-btn ts-btn-secondary" (click)="agregarProducto()">
                Agregar
              </button>
            }
          </div>

          @if (articulos().length) {
            <div class="credit-cart">
              @for (item of articulos(); track item.productoId) {
                <div class="credit-cart-row">
                  <div class="credit-cart-name">
                    <strong>{{ item.nombre }}</strong>
                    <small>{{ monedaItem(item.productoId) }} {{ item.precioUnitario | number: '1.2-2' }} c/u</small>
                  </div>
                  <div class="quantity-controls">
                    <button type="button" (click)="cambiarCantidad(item.productoId, -1)" [attr.aria-label]="'Reducir ' + item.nombre">−</button>
                    <span>{{ item.cantidad }}</span>
                    <button type="button" (click)="cambiarCantidad(item.productoId, 1)" [attr.aria-label]="'Aumentar ' + item.nombre">+</button>
                  </div>
                  <strong>{{ cliente()?.moneda || 'PEN' }} {{ item.total | number: '1.2-2' }}</strong>
                  <button type="button" class="remove-item" (click)="quitarProducto(item.productoId)" [attr.aria-label]="'Quitar ' + item.nombre">Quitar</button>
                </div>
              }
              <div class="credit-cart-total">
                <span>Total de productos</span>
                <strong>{{ cliente()?.moneda || 'PEN' }} {{ totalArticulos() | number: '1.2-2' }}</strong>
              </div>
            </div>
          } @else {
            <label for="credito-monto">Monto del consumo manual ({{ cliente()?.moneda || 'PEN' }})</label>
            <input
              id="credito-monto"
              class="ts-input"
              type="number"
              min="0"
              step="0.01"
              [value]="monto()"
              (input)="monto.set(num($event))"
            />
          }
        </div>

        <div class="form-grid date-grid">
          <div class="field-group">
            <label for="credito-hora">Hora de compra</label>
            <input id="credito-hora" class="ts-input" type="time" [value]="horaCompra()" (input)="horaCompra.set(txt($event))" />
            <small>Corte del cliente: {{ cliente()?.horaCorte || '23:59' }}</small>
          </div>
          <div class="field-group">
            <label for="credito-fecha">Fecha de compra</label>
            <input id="credito-fecha" class="ts-input" type="date" [max]="hoy()" [value]="fechaCompra()" (input)="fechaCompra.set(txt($event))" />
            <small>No se permiten fechas futuras.</small>
          </div>
        </div>

        <section class="conditions-panel" aria-labelledby="conditions-title">
          <div class="conditions-heading">
            <div>
              <span class="eyebrow">Configuración financiera</span>
              <h3 id="conditions-title">Condiciones del crédito</h3>
            </div>
            @if (cliente()) {
              <span class="locked-badge">Pactadas con el cliente</span>
            } @else {
              <span class="editable-badge">Predeterminadas</span>
            }
          </div>

          <div class="condition-group">
            <div class="group-heading">
              <span class="group-icon">📅</span>
              <div>
                <strong>Ciclo de pago</strong>
                <small>Define cuándo se cierra y vence la cuenta.</small>
              </div>
            </div>
            <div class="condition-fields cycle-fields">
              <div class="field-group">
                <label for="credito-corte">Día de corte</label>
                <input
                  id="credito-corte"
                  class="ts-input"
                  type="number"
                  min="1"
                  max="31"
                  [disabled]="!!cliente()"
                  [value]="diaCorte()"
                  (input)="diaCorte.set(num($event))"
                />
                <small>Después del corte, pasa al siguiente ciclo.</small>
              </div>
              <div class="field-group">
                <label for="credito-pago">Día de pago</label>
                <input
                  id="credito-pago"
                  class="ts-input"
                  type="number"
                  min="1"
                  max="31"
                  [disabled]="!!cliente()"
                  [value]="diaPago()"
                  (input)="diaPago.set(num($event))"
                />
                <small>Día límite para pagar el saldo.</small>
              </div>
            </div>
          </div>

          <div class="condition-group">
            <div class="group-heading">
              <span class="group-icon">💳</span>
              <div>
                <strong>Forma de financiamiento</strong>
                <small>Elige el tipo de pago y sus parámetros.</small>
              </div>
            </div>
            <div class="condition-fields finance-fields">
              <div class="field-group">
                <label for="credito-modalidad">Modalidad</label>
                <select
                  id="credito-modalidad"
                  class="ts-select"
                  [value]="modalidad()"
                  (change)="modalidad.set($any($event.target).value)"
                >
                  <option value="cuotas">Pago en cuotas</option>
                  <option value="unico">Pago único</option>
                </select>
                <small>
                  {{ modalidad() === 'unico' ? 'Un solo pago al vencimiento.' : 'Pagos mensuales programados.' }}
                </small>
              </div>
              <div class="field-group">
                <label for="credito-cuotas">Número de cuotas</label>
                <input
                  id="credito-cuotas"
                  class="ts-input"
                  type="number"
                  min="1"
                  [max]="cliente()?.maxCuotas || 60"
                  [disabled]="modalidad() === 'unico'"
                  [value]="cuotas()"
                  (input)="cuotas.set(num($event))"
                />
                <small>Máximo permitido: {{ cliente()?.maxCuotas || 60 }}.</small>
              </div>
              <div class="field-group">
                <label for="credito-tipo-tasa">Tipo de tasa</label>
                <select
                  id="credito-tipo-tasa"
                  class="ts-select"
                  [value]="tipoTasa()"
                  (change)="tipoTasa.set($any($event.target).value)"
                >
                  <option value="TEA">TEA · efectiva anual</option>
                  <option value="TNA">TNA · nominal anual</option>
                </select>
                <small>
                  El porcentaje pactado se aplica al saldo; elige cómo interpretarlo para esta venta.
                </small>
              </div>
              <div class="field-group">
                <label for="credito-tasa">Tasa anual (%)</label>
                <input
                  id="credito-tasa"
                  class="ts-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  [disabled]="!!cliente()"
                  [value]="tasaPct()"
                  (input)="tasaPct.set(num($event))"
                />
                <small>Porcentaje anual del crédito.</small>
              </div>
              <div class="field-group">
                <label for="credito-mora">Mora anual (%) · {{ cliente()?.tipoMora || 'TNM' }}</label>
                <input
                  id="credito-mora"
                  class="ts-input"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  [disabled]="!!cliente()"
                  [value]="tnm()"
                  (input)="tnm.set(num($event))"
                />
                <small>Solo se calcula si hay atraso.</small>
              </div>
            </div>
          </div>

          <div class="conditions-footer">
            <p>
              @if (cliente()) {
                Se aplican las condiciones acordadas para este cliente.
              } @else {
                Estas condiciones se usarán como valores predeterminados.
              }
            </p>
            <button
              class="ts-btn ts-btn-secondary"
              type="button"
              (click)="guardarConfig()"
              [disabled]="ocupado() || !!cliente()"
            >
              Guardar condiciones
            </button>
          </div>
        </section>
      </section>

      <section class="ts-card result-card">
        <div class="form-card-heading">
          <div>
            <span class="eyebrow">Evaluación financiera</span>
            <h2>Resumen del crédito</h2>
          </div>
          <span class="step-badge">02</span>
        </div>
        @if (monto() > 0) {
          <div class="principal-amount">
            <span>Importe solicitado</span>
            <strong>{{ cliente()?.moneda || 'PEN' }} {{ monto() | number: '1.2-2' }}</strong>
          </div>
        }
        @if (cliente(); as c) {
          <p class="nota">
            Límite: {{ cliente()?.moneda || 'PEN' }} {{ c.limite_credito }} · Saldo en uso:
            {{ cliente()?.moneda || 'PEN' }} {{ pendiente() | number: '1.2-2' }}
          </p>
        }
        @if (!cliente()) {
          <p class="nota">Selecciona un cliente para validar la línea de crédito.</p>
        } @else if (cliente()?.estado !== 'Activo') {
          <p class="rechazo">Cliente inactivo.</p>
        } @else if (monto() <= 0) {
          <p class="nota">Ingrese un monto para simular un nuevo crédito.</p>
        } @else if (!resultado().aprobada) {
          <p class="rechazo">❌ {{ resultado().motivo }}</p>
        } @else {
          @let r = resultado();
          <div class="metric-grid">
            <div>
              <span>Fecha de pago</span><strong>{{ r.fechaPago }}</strong>
            </div>
            <div>
              <span>Días de gracia</span><strong>{{ r.diasGracia }}</strong>
            </div>
            <div>
              <span>TEM</span><strong>{{ r.tem! * 100 | number: '1.7-7' }} %</strong>
            </div>
            <div>
              <span>Interés por gracia</span
              ><strong
                >{{ cliente()?.moneda || 'PEN' }} {{ r.interesGracia | number: '1.2-2' }}</strong
              >
            </div>
            <div>
              <span>{{
                modalidad() === 'unico' ? 'Deuda al vencimiento' : 'Saldo capitalizado'
              }}</span><strong
                >{{ cliente()?.moneda || 'PEN' }}
                {{ r.saldoCapitalizado | number: '1.2-2' }}</strong
              >
            </div>
            <div>
              <span>{{ modalidad() === 'unico' ? 'Pago único' : 'Cuota fija' }}</span><strong
                >{{ cliente()?.moneda || 'PEN' }} {{ r.cuotaFija | number: '1.2-2' }}</strong
              >
            </div>
            <div>
              <span>TCEA</span><strong>{{ r.tcea! * 100 | number: '1.7-7' }} %</strong>
            </div>
            <div>
              <span>Línea tras la venta</span
              ><strong
                >{{ cliente()?.moneda || 'PEN' }}
                {{
                  r.lineaDisponible - (modalidad() === 'unico' ? monto() : r.saldoCapitalizado!)
                    | number: '1.2-2'
                }}</strong
              >
            </div>
          </div>
          <button
            type="button"
            class="ts-btn ts-btn-primary"
            [disabled]="ocupado() || !ventas.listo() || !sucursalId()"
            (click)="confirmar()"
          >
            Confirmar venta a crédito
          </button>
        }
        @if (ventas.error()) {
          <p role="alert">{{ ventas.error() }}</p>
        }
        @if (mensaje()) {
          <p role="status">{{ mensaje() }}</p>
        }
      </section>
    </div>

    @if (resultado().aprobada && cliente()) {
      <h2 class="sub">Cronograma de pagos</h2>
      <app-data-table
        [headers]="[
          'Cuota',
          'Vencimiento',
          'Saldo inicial',
          'Interés',
          'Amortización',
          'Cuota',
          'Saldo final',
        ]"
      >
        @for (f of resultado().cronograma!; track f.k) {
          <tr>
            <td>
              <strong>#{{ f.k }}</strong>
            </td>
            <td>{{ f.vencimiento }}</td>
            <td>{{ f.saldoInicial | number: '1.2-2' }}</td>
            <td>{{ f.interes | number: '1.2-2' }}</td>
            <td>{{ f.amortizacion | number: '1.2-2' }}</td>
            <td>{{ f.cuota | number: '1.2-2' }}</td>
            <td>{{ f.saldo | number: '1.2-2' }}</td>
          </tr>
        }
      </app-data-table>
    }
  `,
  styles: [
    `
      .credito-grid {
        display: grid;
        grid-template-columns: minmax(0, 1.15fr) minmax(320px, 0.85fr);
        gap: 18px;
        margin-bottom: 22px;
        align-items: start;
      }
      .form-card,
      .result-card {
        padding: 22px;
      }
      .form-card-heading,
      .conditions-heading {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .form-card-heading {
        margin-bottom: 18px;
      }
      .form-card-heading h2 {
        margin: 2px 0 0;
        font-size: 1.12rem;
      }
      .step-badge {
        display: grid;
        width: 38px;
        height: 38px;
        place-items: center;
        border-radius: 12px;
        background: var(--ts-primary-soft);
        color: var(--ts-primary);
        font-size: 0.78rem;
        font-weight: 800;
      }
      .form-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 12px;
      }
      .field-group label {
        margin-top: 0;
      }
      .field-group small {
        display: block;
        min-height: 1.2em;
        margin-top: 4px;
        color: var(--ts-text-muted);
        font-size: 0.72rem;
      }
      .conditions-heading h3 {
        margin-top: 2px;
        font-size: 0.95rem;
      }
      .principal-amount {
        padding: 16px;
        margin: 0 0 16px;
        border: 1px solid var(--ts-border-subtle);
        border-radius: var(--ts-radius-md);
        background: linear-gradient(135deg, var(--ts-accent-cream), #fff);
      }
      .principal-amount span,
      .principal-amount strong {
        display: block;
      }
      .principal-amount span {
        color: var(--ts-text-secondary);
        font-size: 0.76rem;
      }
      .principal-amount strong {
        margin-top: 3px;
        color: var(--ts-primary);
        font-size: 1.55rem;
        font-weight: 800;
      }
      .result-card {
        position: sticky;
        top: calc(var(--ts-topbar-height) + 18px);
      }
      .result-card > .ts-btn {
        width: 100%;
        min-height: 44px;
      }
      label {
        display: block;
        margin: 12px 0 6px;
        font-size: 0.82rem;
        font-weight: 700;
      }
      .product-section {
        margin: 18px 0 8px;
        padding: 16px;
        border: 1px solid var(--ts-border-subtle);
        border-radius: var(--ts-radius-md);
        background: #fffdfa;
      }
      .product-section-heading,
      .credit-cart-row,
      .credit-cart-total {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .product-section-heading h3 {
        font-size: 0.95rem;
      }
      .eyebrow {
        color: var(--ts-primary);
        font-size: 0.68rem;
        font-weight: 800;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .item-count,
      .credit-cart-name small {
        color: var(--ts-text-muted);
        font-size: 0.75rem;
      }
      .product-picker {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 82px auto;
        gap: 8px;
      }
      .credit-cart {
        margin-top: 12px;
        border-top: 1px solid var(--ts-border-subtle);
      }
      .credit-cart-row {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto auto;
        padding: 12px 0;
        border-bottom: 1px solid var(--ts-border-subtle);
        font-size: 0.8rem;
      }
      .credit-cart-name strong,
      .credit-cart-name small {
        display: block;
      }
      .quantity-controls {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .quantity-controls button {
        width: 28px;
        height: 28px;
        border: 1px solid var(--ts-border);
        border-radius: 7px;
        background: white;
        color: var(--ts-primary);
        cursor: pointer;
      }
      .remove-item {
        border: 0;
        background: transparent;
        color: var(--ts-danger-text);
        cursor: pointer;
        font: inherit;
        font-size: 0.75rem;
        font-weight: 700;
      }
      .credit-cart-total {
        padding-top: 12px;
        font-size: 0.85rem;
      }
      .metric-grid {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
        margin-bottom: 18px;
      }
      .metric-grid div {
        background: var(--ts-accent-cream);
        border: 1px solid var(--ts-border-subtle);
        border-radius: 8px;
        padding: 12px;
      }
      .metric-grid div:last-child {
        border-color: #efc5c8;
        background: var(--ts-primary-soft);
      }
      .metric-grid span,
      .metric-grid strong {
        display: block;
      }
      .metric-grid span {
        color: var(--ts-text-secondary);
        font-size: 0.75rem;
      }
      .metric-grid strong {
        margin-top: 3px;
      }
      .nota {
        color: var(--ts-text-secondary);
        font-size: 0.85rem;
        margin-bottom: 12px;
      }
      .rechazo {
        color: var(--ts-danger-text);
        background: var(--ts-danger-bg);
        padding: 12px;
        border-radius: 8px;
        font-weight: 700;
      }
      @media (max-width: 760px) {
        .credito-grid {
          grid-template-columns: 1fr;
        }
        .result-card {
          position: static;
        }
      }
      @media (max-width: 520px) {
        .form-card,
        .result-card {
          padding: 16px;
        }
        .form-grid {
          grid-template-columns: 1fr;
        }
        .product-section {
          padding: 12px;
        }
        .product-picker {
          grid-template-columns: minmax(0, 1fr) 72px;
        }
        .product-picker button {
          grid-column: 1 / -1;
        }
        .credit-cart-row {
          grid-template-columns: minmax(0, 1fr) auto;
        }
      }
    `,
  ],
})
export class CreditoNuevaPageComponent implements OnInit {
  private readonly json = inject(JsonDataService);
  readonly ventas = inject(VentaCreditoService);

  readonly num = num;
  readonly txt = txt;

  readonly hoy = hoy;
  sucursales = signal<Sucursal[]>([]);
  sucursalId = signal(0);
  ocupado = signal(false);
  clientes = signal<Cliente[]>([]);
  productos = signal<Producto[]>([]);
  articulos = signal<
    { productoId: number; nombre: string; cantidad: number; precioUnitario: number; total: number }[]
  >([]);

  horaCompra = signal(horaLima());
  cantidadProducto = signal(1);
  seleccionarCliente(id: number) {
    this.clienteId.set(id);
    const c = this.cliente();
    if (c) {
      this.diaCorte.set(c.diaCorte ?? 20);
      this.diaPago.set(c.diaPago ?? 26);
      this.tasaPct.set(c.tasaPct ?? 24);
      this.tipoTasa.set(c.tipoTasa ?? 'TEA');
      this.tnm.set(c.tnmPct ?? 15);
      this.cuotas.set(Math.min(this.cuotas(), c.maxCuotas ?? 60));
    }
  }
  clienteId = signal(0);
  productoId = signal(0);
  monto = signal(0);
  fechaCompra = signal(hoy());
  diaCorte = signal(20);
  diaPago = signal(26);
  cuotas = signal(3);
  modalidad = signal<'cuotas' | 'unico'>('cuotas');
  tnm = signal(15);
  tipoTasa = signal<TipoTasa>('TEA');
  tasaPct = signal(24);
  mensaje = signal('');

  cliente = computed(() => this.clientes().find((c) => c.cliente_id === this.clienteId()));
  totalArticulos = computed(() => r2(this.articulos().reduce((sum, item) => sum + item.total, 0)));
  monedaItem(productoId: number) {
    return this.productos().find((producto) => producto.producto_id === productoId)?.monedaPrecio ?? 'PEN';
  }

  agregarProducto() {
    const producto = this.productos().find((item) => item.producto_id === this.productoId());
    const cliente = this.cliente();
    const cantidad = this.cantidadProducto();
    if (!producto || !Number.isSafeInteger(cantidad) || cantidad < 1 || cantidad > 10000) {
      this.mensaje.set('Seleccione un producto y una cantidad válida (1–10 000).');
      return;
    }
    if (
      cliente &&
      ((producto.monedaPrecio ?? 'PEN') !== (cliente.moneda ?? 'PEN') ||
        (this.modalidad() === 'unico' ? producto.pagoUnico : producto.pagoCuotas) === 'No')
    ) {
      this.mensaje.set('El producto no permite la moneda o modalidad seleccionada.');
      return;
    }
    if (
      this.articulos().some(
        (item) => this.monedaItem(item.productoId) !== (producto.monedaPrecio ?? 'PEN'),
      )
    ) {
      this.mensaje.set('No mezcle monedas en la misma venta.');
      return;
    }
    const current = this.articulos().find((item) => item.productoId === producto.producto_id);
    if (current && current.cantidad + cantidad > 10000) {
      this.mensaje.set('La cantidad máxima por producto es 10 000.');
      return;
    }
    this.articulos.update((items) => {
      if (current) {
        const nuevaCantidad = current.cantidad + cantidad;
        return items.map((item) =>
          item.productoId === producto.producto_id
            ? {
                ...item,
                cantidad: nuevaCantidad,
                total: r2(producto.precio_credito * nuevaCantidad),
              }
            : item,
        );
      }
      return [
        ...items,
        {
          productoId: producto.producto_id,
          nombre: producto.nombre_producto,
          cantidad,
          precioUnitario: producto.precio_credito,
          total: r2(producto.precio_credito * cantidad),
        },
      ];
    });
    this.monto.set(this.totalArticulos());
    this.cantidadProducto.set(1);
    this.mensaje.set('');
  }

  cambiarCantidad(productoId: number, cambio: number) {
    const item = this.articulos().find((articulo) => articulo.productoId === productoId);
    if (!item) return;
    if (item.cantidad + cambio > 10000) {
      this.mensaje.set('La cantidad máxima por producto es 10 000.');
      return;
    }
    this.articulos.update((items) =>
      items
        .map((articulo) => {
          if (articulo.productoId !== productoId) return articulo;
          const cantidad = articulo.cantidad + cambio;
          return cantidad < 1
            ? null
            : { ...articulo, cantidad, total: r2(articulo.precioUnitario * cantidad) };
        })
        .filter((articulo): articulo is NonNullable<typeof articulo> => articulo !== null),
    );
    this.monto.set(this.totalArticulos());
    this.mensaje.set('');
  }

  quitarProducto(productoId: number) {
    this.articulos.update((items) => items.filter((item) => item.productoId !== productoId));
    this.monto.set(this.totalArticulos());
  }
  precioProducto = () =>
    this.productos().find((p) => p.producto_id === this.productoId())?.precio_credito ?? 0;

  /** Saldo de capital vigente de todos los contratos del cliente. */
  pendiente = computed(() => this.ventas.saldoPendienteCliente(this.clienteId()));

  resultado = computed<ResultadoVenta>(() => {
    const c = this.cliente();
    const productosVenta = this.articulos().map((item) =>
      this.productos().find((producto) => producto.producto_id === item.productoId),
    );
    if (
      c &&
      ((this.modalidad() === 'cuotas' && this.cuotas() > (c.maxCuotas ?? 60)) ||
        productosVenta.some(
          (producto) =>
            !producto ||
            (producto.monedaPrecio ?? 'PEN') !== (c.moneda ?? 'PEN') ||
            (this.modalidad() === 'unico' ? producto.pagoUnico : producto.pagoCuotas) === 'No',
        ))
    )
      return {
        aprobada: false,
        motivo: 'Revise el máximo de cuotas, moneda o modalidad permitida.',
        lineaDisponible: 0,
      };
    return procesarVentaCredito({
      monto: this.monto(),
      limite: this.cliente()?.limite_credito ?? 0,
      pendientes: this.pendiente(),
      fechaCompra: this.fechaCompra(),
      horaCompra: this.horaCompra(),
      horaCorte: this.cliente()?.horaCorte,
      tipoMora: this.cliente()?.tipoMora,
      moneda: this.cliente()?.moneda,
      diaCorte: this.diaCorte(),
      diaPago: this.diaPago(),
      cuotas: this.modalidad() === 'unico' ? 1 : this.cuotas(),
      modalidad: this.modalidad(),
      tnm: this.tnm() / 100,
      tipoTasa: this.tipoTasa(),
      tasa: this.tasaPct() / 100,
    });
  });

  ngOnInit(): void {
    const err = (e: any) => this.mensaje.set(e.error?.error || 'No se pudo cargar la información');
    this.json
      .getData<Cliente[]>('clientes')
      .subscribe({ next: (d) => this.clientes.set(d), error: err });
    this.json.getData<Producto[]>('productos').subscribe({
      next: (d) => this.productos.set(d.filter((p) => p.estado_disponibilidad === 'Disponible')),
      error: err,
    });
    this.json.getData<Sucursal[]>('sucursales').subscribe({
      next: (d) => {
        const s = d.filter((x) => x.estado === 'Operativa');
        this.sucursales.set(s);
        this.sucursalId.set(s[0]?.sucursal_id ?? 0);
      },
      error: err,
    });
    void this.ventas.cargar();
    operacionLocal<any>('/config')
      .then((c) => {
        if (this.cliente()) return;
        this.diaCorte.set(c.diaCorte);
        this.diaPago.set(c.diaPago);
        this.tipoTasa.set(c.tipoTasa);
        this.tasaPct.set(c.tasaPct);
        this.tnm.set(c.tnmPct);
        this.cuotas.set(c.cuotas);
      })
      .catch((e) => this.mensaje.set(e.message));
  }
  async guardarConfig() {
    try {
      await operacionLocal('/config', 'PUT', {
        diaCorte: this.diaCorte(),
        diaPago: this.diaPago(),
        tipoTasa: this.tipoTasa(),
        tasaPct: this.tasaPct(),
        tnmPct: this.tnm(),
        cuotas: this.cuotas(),
      });
      this.mensaje.set('Condiciones predeterminadas guardadas');
    } catch (e) {
      this.mensaje.set((e as Error).message);
    }
  }
  async confirmar(): Promise<void> {
    const c = this.cliente();
    const r = this.resultado();
    if (!c || !r.aprobada || this.ocupado() || !this.ventas.listo() || !this.sucursalId()) return;
    if (c.estado !== 'Activo') {
      this.mensaje.set('Cliente inactivo');
      return;
    }
    this.ocupado.set(true);
    this.mensaje.set('');
    try {
      const v = await this.ventas.guardar({
        clienteId: c.cliente_id,
        clienteNombre: c.nombres_razon_social,
        producto:
          this.articulos().map((item) => `${item.nombre} × ${item.cantidad}`).join(', ') ||
          'Consumo libre',
        productoId: this.articulos().length === 1 ? this.articulos()[0].productoId : undefined,
        articulos: this.articulos(),
        sucursalId: this.sucursalId(),
        entrada: {
          monto: this.monto(),
          limite: c.limite_credito,
          pendientes: this.pendiente(),
          fechaCompra: this.fechaCompra(),
          horaCompra: this.horaCompra(),
          horaCorte: this.cliente()?.horaCorte,
          tipoMora: this.cliente()?.tipoMora,
          moneda: this.cliente()?.moneda,
          diaCorte: this.diaCorte(),
          diaPago: this.diaPago(),
          cuotas: this.modalidad() === 'unico' ? 1 : this.cuotas(),
          modalidad: this.modalidad(),
          tnm: this.tnm() / 100,
          tipoTasa: this.tipoTasa(),
          tasa: this.tasaPct() / 100,
        },
        resultado: r,
      });
      this.mensaje.set(`Venta ${v.id} registrada. Consulte Créditos y Cronograma.`);
      this.monto.set(0);
      this.articulos.set([]);
      this.productoId.set(0);
    } catch (e) {
      this.mensaje.set((e as Error).message);
    } finally {
      this.ocupado.set(false);
    }
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { createHash, randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';
import type { AuthUser } from '../auth/interfaces/auth-user.interface';

import type { CheckoutResumenDto } from './dto/checkout-resumen.dto';
import type { CheckoutConfirmarDto } from './dto/checkout-confirmar.dto';
import type { CancelarPedidoDto } from './dto/cancelar-pedido.dto';

import type {
  DetallePedido,
  DireccionCheckout,
  EstadoPedido,
  HistorialPedido,
  LineaCheckout,
  LineaDisponible,
  Pedido,
  PedidoCompleto,
  ResumenCheckout,
} from './interfaces/pedido.interface';

interface PedidoId {
  id: number;
}

interface PedidoEstado {
  estado: EstadoPedido;
}

const COLUMNAS_PEDIDO = `
  id,
  codigo,
  usuario_id,
  estado,
  subtotal::float8 AS subtotal,
  costo_envio::float8 AS costo_envio,
  total::float8 AS total,
  tipo_entrega,
  direccion_id,
  destinatario_envio,
  telefono_envio,
  departamento_envio,
  ciudad_envio,
  zona_envio,
  direccion_entrega,
  referencia_envio,
  observaciones,
  fecha_pedido,
  fecha_actualizacion
`;

@Injectable()
export class PedidosService {
  constructor(private readonly database: DatabaseService) {}

  async resumen(
    usuario: AuthUser,
    dto: CheckoutResumenDto,
  ): Promise<ResumenCheckout> {
    this.validarModalidad(dto);

    return this.transaccion(usuario, async (db) => {
      const resultado = await db.query<LineaDisponible>(
        `
        SELECT
          v.id AS variante_id,
          i.cantidad,
          COALESCE(
            p.precio_oferta,
            p.precio
          )::float8 AS precio_unitario,
          p.precio::float8 AS precio_normal_unitario,
          p.categoria_id,
          v.sku,
          p.nombre AS nombre_producto,
          t.nombre AS talla,
          c.nombre AS nombre_categoria,
          v.stock,
          (
            v.activo
            AND p.activo
            AND t.activo
            AND c.activo
            AND v.stock >= i.cantidad
          ) AS disponible
        FROM tincol.item_carrito i
        JOIN tincol.carrito ca
          ON ca.id = i.carrito_id
        JOIN tincol.variante v
          ON v.id = i.variante_id
        JOIN tincol.producto p
          ON p.id = v.producto_id
        JOIN tincol.talla t
          ON t.id = v.talla_id
        JOIN tincol.categoria c
          ON c.id = p.categoria_id
        WHERE ca.usuario_id = $1
        ORDER BY v.id
        `,
        [usuario.sub],
      );

      if (resultado.rows.length === 0) {
        throw new BadRequestException('El carrito esta vacio');
      }

      if (resultado.rows.some((item) => !item.disponible)) {
        throw new ConflictException(
          'El carrito contiene productos no disponibles',
        );
      }

      const lineas = resultado.rows.map((item) => this.normalizarLinea(item));

      let direccion: DireccionCheckout | null = null;

      if (dto.tipo_entrega === 'DOMICILIO') {
        direccion = await this.consultarDireccion(
          db,
          usuario.sub,
          dto.direccion_id!,
        );
      }

      const subtotalCentavos = lineas.reduce(
        (total, item) =>
          total + Math.round(item.precio_unitario * 100) * item.cantidad,
        0,
      );

      const costoCentavos =
        dto.tipo_entrega === 'DOMICILIO' && subtotalCentavos < 15000 ? 1500 : 0;

      const totalCentavos = subtotalCentavos + costoCentavos;

      if (
        !Number.isSafeInteger(totalCentavos) ||
        totalCentavos > 999999999999
      ) {
        throw new BadRequestException('Importe fuera del limite permitido');
      }

      return {
        clave_idempotencia: randomUUID(),
        tipo_entrega: dto.tipo_entrega,
        direccion_id: direccion?.id ?? null,
        direccion_aceptada: direccion,
        lineas,
        subtotal: subtotalCentavos / 100,
        costo_envio: costoCentavos / 100,
        total: totalCentavos / 100,
      };
    });
  }

  async confirmar(
    usuario: AuthUser,
    dto: CheckoutConfirmarDto,
  ): Promise<PedidoCompleto> {
    this.validarModalidad(dto);

    if (
      dto.tipo_entrega === 'DOMICILIO' &&
      dto.direccion_aceptada?.id !== dto.direccion_id
    ) {
      throw new BadRequestException('Direccion aceptada incompatible');
    }

    if (
      dto.tipo_entrega === 'RECOJO_TIENDA' &&
      dto.direccion_aceptada !== null
    ) {
      throw new BadRequestException('El recojo no admite direccion');
    }

    const lineas = dto.lineas
      .map((item) => this.normalizarLinea(item))
      .sort((a, b) => a.variante_id - b.variante_id);

    const direccion = dto.direccion_aceptada
      ? this.normalizarDireccion(dto.direccion_aceptada)
      : null;

    const datos = {
      tipo_entrega: dto.tipo_entrega,
      direccion_id: dto.direccion_id ?? null,
      lineas,
      direccion_aceptada: direccion,
      observaciones: dto.observaciones ?? null,
    };

    const hash = createHash('sha256')
      .update(JSON.stringify(datos))
      .digest('hex');

    return this.transaccion(usuario, async (db) => {
      const resultado = await db.query<PedidoId>(
        `
        SELECT tincol.api_checkout(
          $1::integer,
          $2::uuid,
          $3::uuid,
          $4::text,
          $5::text,
          $6::integer,
          $7::jsonb,
          $8::jsonb,
          $9::text
        ) AS id
        `,
        [
          usuario.sub,
          usuario.sid,
          dto.clave_idempotencia,
          hash,
          datos.tipo_entrega,
          datos.direccion_id,
          JSON.stringify(datos.lineas),
          direccion === null ? null : JSON.stringify(direccion),
          datos.observaciones,
        ],
      );

      const id = resultado.rows[0]?.id;

      if (!id) {
        throw new ConflictException('No se pudo confirmar el pedido');
      }

      return this.consultarPedido(db, id, usuario.sub);
    });
  }

  async listar(usuario: AuthUser): Promise<Pedido[]> {
    const db = await this.database.api.connect();

    try {
      const resultado = await db.query<Pedido>(
        `
        SELECT ${COLUMNAS_PEDIDO}
        FROM tincol.pedido
        WHERE usuario_id = $1
        ORDER BY fecha_pedido DESC, id DESC
        `,
        [usuario.sub],
      );

      return resultado.rows;
    } finally {
      db.release();
    }
  }

  async obtener(usuario: AuthUser, id: number): Promise<PedidoCompleto> {
    this.validarId(id);

    const db = await this.database.api.connect();

    try {
      return await this.consultarPedido(db, id, usuario.sub);
    } finally {
      db.release();
    }
  }

  async listarAdmin(usuario: AuthUser): Promise<Pedido[]> {
    this.validarPersonal(usuario);

    const db = await this.database.api.connect();

    try {
      const resultado = await db.query<Pedido>(
        `
        SELECT ${COLUMNAS_PEDIDO}
        FROM tincol.pedido
        ORDER BY fecha_pedido DESC, id DESC
        `,
      );

      return resultado.rows;
    } finally {
      db.release();
    }
  }

  async obtenerAdmin(usuario: AuthUser, id: number): Promise<PedidoCompleto> {
    this.validarPersonal(usuario);
    this.validarId(id);

    const db = await this.database.api.connect();

    try {
      return await this.consultarPedido(db, id, null);
    } finally {
      db.release();
    }
  }

  async cancelar(
    usuario: AuthUser,
    id: number,
    dto: CancelarPedidoDto,
  ): Promise<PedidoCompleto> {
    if (usuario.rol !== 'admin') {
      throw new ForbiddenException('Solo el administrador puede cancelar');
    }

    this.validarId(id);

    return this.transaccion(usuario, async (db) => {
      const resultado = await db.query<PedidoEstado>(
        `
        SELECT estado
        FROM tincol.pedido
        WHERE id = $1
        `,
        [id],
      );

      const pedido = resultado.rows[0];

      if (!pedido) {
        throw new NotFoundException('Pedido no encontrado');
      }

      if (pedido.estado === 'cancelado') {
        return this.consultarPedido(db, id, null);
      }

      if (pedido.estado !== 'pendiente' && pedido.estado !== 'pagado') {
        throw new ConflictException(
          'El estado del pedido requiere otro proceso de cancelacion',
        );
      }

      await db.query(
        `
        SELECT tincol.api_cancelar_pedido(
          $1::integer,
          $2::uuid,
          $3::integer,
          $4::text
        )
        `,
        [usuario.sub, usuario.sid, id, dto.motivo.trim()],
      );

      return this.consultarPedido(db, id, null);
    });
  }

  private async consultarPedido(
    db: PoolClient,
    id: number,
    usuarioId: number | null,
  ): Promise<PedidoCompleto> {
    const resultado = await db.query<Pedido>(
      `
      SELECT ${COLUMNAS_PEDIDO}
      FROM tincol.pedido
      WHERE id = $1
        AND ($2::integer IS NULL OR usuario_id = $2)
      `,
      [id, usuarioId],
    );

    const pedido = resultado.rows[0];

    if (!pedido) {
      throw new NotFoundException('Pedido no encontrado');
    }

    const detalles = await db.query<DetallePedido>(
      `
      SELECT
        id,
        pedido_id,
        variante_id,
        sku,
        nombre_producto,
        talla,
        cantidad,
        precio_unitario::float8 AS precio_unitario,
        precio_normal_unitario::float8 AS precio_normal_unitario,
        categoria_id,
        nombre_categoria,
        (precio_unitario * cantidad)::float8 AS subtotal
      FROM tincol.detalle_pedido
      WHERE pedido_id = $1
      ORDER BY id
      `,
      [id],
    );

    const historial = await db.query<HistorialPedido>(
      `
      SELECT
        id,
        pedido_id,
        usuario_id,
        estado_anterior,
        estado_nuevo,
        motivo,
        fecha
      FROM tincol.historial_pedido
      WHERE pedido_id = $1
      ORDER BY fecha, id
      `,
      [id],
    );

    return {
      ...pedido,
      detalles: detalles.rows,
      historial: historial.rows,
    };
  }

  private async consultarDireccion(
    db: PoolClient,
    usuarioId: number,
    direccionId: number,
  ): Promise<DireccionCheckout> {
    const resultado = await db.query<DireccionCheckout>(
      `
      SELECT
        id,
        destinatario,
        telefono,
        departamento,
        ciudad,
        zona,
        direccion,
        referencia
      FROM tincol.direccion_envio
      WHERE id = $1
        AND usuario_id = $2
        AND activo = true
      `,
      [direccionId, usuarioId],
    );

    const direccion = resultado.rows[0];

    if (!direccion) {
      throw new NotFoundException('Direccion no encontrada');
    }

    return direccion;
  }

  private normalizarLinea(item: LineaCheckout): LineaCheckout {
    return {
      variante_id: item.variante_id,
      cantidad: item.cantidad,
      precio_unitario: item.precio_unitario,
      precio_normal_unitario: item.precio_normal_unitario,
      categoria_id: item.categoria_id,
      sku: item.sku,
      nombre_producto: item.nombre_producto,
      talla: item.talla,
      nombre_categoria: item.nombre_categoria,
    };
  }

  private normalizarDireccion(direccion: DireccionCheckout): DireccionCheckout {
    return {
      id: direccion.id,
      destinatario: direccion.destinatario,
      telefono: direccion.telefono,
      departamento: direccion.departamento,
      ciudad: direccion.ciudad,
      zona: direccion.zona,
      direccion: direccion.direccion,
      referencia: direccion.referencia,
    };
  }

  private validarModalidad(dto: CheckoutResumenDto): void {
    if (dto.tipo_entrega === 'DOMICILIO') {
      if (dto.direccion_id == null) {
        throw new BadRequestException('Debe seleccionar una direccion');
      }

      this.validarId(dto.direccion_id);
    } else if (dto.direccion_id != null) {
      throw new BadRequestException('El recojo no admite direccion');
    }
  }

  private validarPersonal(usuario: AuthUser): void {
    if (usuario.rol !== 'admin' && usuario.rol !== 'vendedor') {
      throw new ForbiddenException('Operacion no autorizada');
    }
  }

  private validarId(id: number): void {
    if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
      throw new BadRequestException('ID invalido');
    }
  }

  private async transaccion<T>(
    usuario: AuthUser,
    operacion: (db: PoolClient) => Promise<T>,
  ): Promise<T> {
    const db = await this.database.api.connect();

    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      // Utiliza el mismo bloqueo que el modulo carrito.
      await db.query(
        `
        SELECT pg_advisory_xact_lock(
          5505,
          $1::integer
        )
        `,
        [usuario.sub],
      );

      const resultado = await operacion(db);

      await db.query('COMMIT');

      return resultado;
    } catch (error: unknown) {
      await db.query('ROLLBACK');

      return this.procesarError(error);
    } finally {
      db.release();
    }
  }

  private procesarError(error: unknown): never {
    const codigo =
      typeof error === 'object' && error !== null && 'code' in error
        ? String(error.code)
        : undefined;

    const mensaje = error instanceof Error ? error.message : '';

    switch (codigo) {
      case '23514':
        if (mensaje.includes('Correo no verificado')) {
          throw new ForbiddenException('El correo no esta verificado');
        }

        throw new ConflictException(
          'Los datos del pedido cambiaron o la operacion no es valida',
        );

      case '23505':
      case '40001':
      case '40P01':
        throw new ConflictException(
          'Conflicto de concurrencia. Vuelva a intentar',
        );

      case '22003':
      case '22001':
      case '22P02':
      case '23502':
      case '23503':
        throw new BadRequestException('Datos del pedido invalidos');

      case 'P0002':
        throw new NotFoundException('Registro requerido no encontrado');

      case '42501':
        throw new ForbiddenException('Operacion no autorizada');

      default:
        throw error;
    }
  }
}

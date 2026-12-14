import { construirMensajeSeguridad } from './correo-seguridad';
import { createTransport } from 'nodemailer';

import type {
  ResultadoEnvio,
  TareaNotificacion,
} from '../interfaces/tarea-notificacion.interface';

interface MensajeCorreo {
  asunto: string;
  texto: string;
}

interface ConfiguracionCorreo {
  host: string;
  port: number;
  secure: boolean;
  usuario: string;
  password: string;
  remitente: string;
}

export function variableRequerida(nombre: string): string {
  const valor = process.env[nombre];

  if (!valor || !valor.trim()) {
    throw new Error(`Variable requerida: ${nombre}`);
  }

  return valor;
}

function obtenerConfiguracion(): ConfiguracionCorreo {
  const port = Number(variableRequerida('SMTP_PORT'));

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Puerto SMTP invalido');
  }

  return {
    host: variableRequerida('SMTP_HOST'),
    port,
    secure: port === 465,
    usuario: variableRequerida('SMTP_USER'),
    password: variableRequerida('SMTP_PASSWORD'),
    remitente: variableRequerida('SMTP_FROM'),
  };
}

function construirMensaje(tarea: TareaNotificacion): MensajeCorreo {
  const mensajeSeguridad = construirMensajeSeguridad(tarea);

  if (mensajeSeguridad) {
    return mensajeSeguridad;
  }

  const codigo = tarea.datos.codigo_pedido ?? '';
  let asunto: string;
  let texto: string;

  switch (tarea.tipo) {
    case 'PEDIDO_CREADO':
      asunto = `Pedido recibido ${codigo}`;
      texto = 'Hemos registrado correctamente tu pedido.';
      break;

    case 'PAGO_APROBADO':
      asunto = `Pago aprobado ${codigo}`;
      texto = 'Tu pago fue verificado y aprobado.';
      break;

    case 'PAGO_RECHAZADO':
      asunto = `Pago rechazado ${codigo}`;
      texto =
        'No fue posible aprobar tu pago. Revisa los detalles de tu pedido.';
      break;

    case 'PEDIDO_CANCELADO':
      asunto = `Pedido cancelado ${codigo}`;
      texto = 'Tu pedido ha sido cancelado.';
      break;

    case 'REEMBOLSO_COMPLETADO':
      asunto = `Reembolso completado ${codigo}`;
      texto = 'El reembolso de tu pedido ha sido confirmado.';
      break;

    case 'PEDIDO_ENVIADO':
      asunto = `Pedido enviado ${codigo}`;
      texto = 'Tu pedido se encuentra en camino.';
      break;

    case 'PEDIDO_ENTREGADO':
      asunto = `Pedido entregado ${codigo}`;
      texto = 'Tu pedido ha sido registrado como entregado.';
      break;

    default:
      throw new Error('Tipo de notificacion no soportado');
  }

  return {
    asunto: `TINCOL | ${asunto}`,
    texto: [
      'Hola,',
      '',
      texto,
      '',
      `Pedido: ${codigo}`,
      '',
      'Puedes consultar los detalles desde tu cuenta.',
      '',
      'Gracias por elegir TINCOL.',
      '',
      'Este mensaje fue generado automaticamente.',
    ].join('\n'),
  };
}

export class Correo {
  private readonly configuracion = obtenerConfiguracion();

  private readonly transporte = createTransport({
    host: this.configuracion.host,
    port: this.configuracion.port,
    secure: this.configuracion.secure,
    requireTLS: !this.configuracion.secure,
    auth: {
      user: this.configuracion.usuario,
      pass: this.configuracion.password,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    disableFileAccess: true,
    disableUrlAccess: true,
    tls: {
      rejectUnauthorized: true,
      minVersion: 'TLSv1.2',
    },
  });

  async verificar(): Promise<void> {
    await this.transporte.verify();
  }

  async enviar(tarea: TareaNotificacion): Promise<ResultadoEnvio> {
    let mensaje: MensajeCorreo;

    try {
      mensaje = construirMensaje(tarea);
    } catch {
      return {
        estado: 'permanente_no_aceptado',
        error: 'PLANTILLA_NO_DISPONIBLE',
        proveedor_id: null,
      };
    }

    try {
      const identificador = `<${tarea.id}@tincol.local>`;

      const resultado = await this.transporte.sendMail({
        from: this.configuracion.remitente,
        to: tarea.destinatario,
        subject: mensaje.asunto,
        text: mensaje.texto,
        messageId: identificador,
      });

      if (resultado.accepted.length > 0) {
        return {
          estado: 'aceptado',
          error: null,
          proveedor_id: resultado.messageId,
        };
      }

      if (resultado.rejected.length > 0) {
        return {
          estado: 'permanente_no_aceptado',
          error: 'DESTINATARIO_RECHAZADO',
          proveedor_id: null,
        };
      }

      return {
        estado: 'incierto',
        error: 'ACEPTACION_NO_CONFIRMADA',
        proveedor_id: null,
      };
    } catch (error: unknown) {
      const codigo =
        typeof error === 'object' &&
        error !== null &&
        'responseCode' in error &&
        typeof error.responseCode === 'number'
          ? error.responseCode
          : null;

      const comando =
        typeof error === 'object' &&
        error !== null &&
        'command' in error &&
        typeof error.command === 'string'
          ? error.command
          : null;

      const rechazoPrevio = comando === 'MAIL FROM' || comando === 'RCPT TO';

      if (rechazoPrevio && codigo !== null && codigo >= 400 && codigo < 500) {
        return {
          estado: 'transitorio_no_aceptado',
          error: `SMTP_${codigo}`,
          proveedor_id: null,
        };
      }

      if (rechazoPrevio && codigo !== null && codigo >= 500 && codigo < 600) {
        return {
          estado: 'permanente_no_aceptado',
          error: `SMTP_${codigo}`,
          proveedor_id: null,
        };
      }

      return {
        estado: 'incierto',
        error: 'RESULTADO_SMTP_INCIERTO',
        proveedor_id: null,
      };
    }
  }

  cerrar(): void {
    this.transporte.close();
  }
}

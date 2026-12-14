import { descifrarToken } from '../../common/security/token-seguro';

import type { TareaNotificacion } from '../interfaces/tarea-notificacion.interface';

interface MensajeSeguridad {
  asunto: string;
  texto: string;
}

export function construirMensajeSeguridad(
  tarea: TareaNotificacion,
): MensajeSeguridad | null {
  if (tarea.tipo === 'EMAIL_CAMBIADO_AVISO') {
    return {
      asunto: 'TINCOL | Aviso de cambio de correo',
      texto: [
        'El correo electronico de tu cuenta fue modificado.',
        '',
        'Si no reconoces esta operacion, contacta con soporte.',
      ].join('\n'),
    };
  }

  if (
    tarea.tipo !== 'VERIFICACION_EMAIL' &&
    tarea.tipo !== 'RECUPERACION_PASSWORD'
  ) {
    return null;
  }

  if (!tarea.token_usuario_id || !tarea.contenido_secreto_cifrado) {
    throw new Error('Contenido de seguridad no disponible');
  }

  const token = descifrarToken(tarea.contenido_secreto_cifrado, {
    usuarioId: tarea.usuario_id,
    tokenId: tarea.token_usuario_id,
    notificacionId: tarea.id,
    tipo: tarea.tipo,
  });

  const frontend = process.env.FRONTEND_URL;

  if (!frontend) {
    throw new Error('FRONTEND_URL no configurada');
  }

  const esVerificacion = tarea.tipo === 'VERIFICACION_EMAIL';

  const enlace = new URL(
    esVerificacion ? '/verificar-email' : '/restablecer-password',
    frontend,
  );

  enlace.hash = new URLSearchParams({ token }).toString();

  return {
    asunto: esVerificacion
      ? 'TINCOL | Verifica tu correo electronico'
      : 'TINCOL | Recuperacion de contrasena',
    texto: [
      'Hola,',
      '',
      esVerificacion
        ? 'Verifica tu correo y establece tu contrasena.'
        : 'Recibimos una solicitud para recuperar tu contrasena.',
      '',
      enlace.toString(),
      '',
      `El enlace tiene una vigencia de ${
        esVerificacion ? 30 : 15
      } minutos desde su emision.`,
      '',
      'Si no solicitaste esta operacion, ignora este mensaje.',
      '',
      'No compartas el enlace con otras personas.',
      '',
      'Equipo TINCOL.',
    ].join('\n'),
  };
}

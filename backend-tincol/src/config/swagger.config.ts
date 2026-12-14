import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configurarSwagger(app: NestExpressApplication): void {
  if (process.env.SWAGGER_ENABLED !== 'true') {
    return;
  }

  const config = new DocumentBuilder()
    .setTitle('TINCOL API')
    .setDescription('API REST del sistema de comercio electrónico Tincol.')
    .setVersion('1.0.0')
    .addServer(process.env.SWAGGER_SERVER_URL || '/')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      'jwt-auth',
    )
    .addTag('01. Sistema', 'Información general del sistema.')
    .addTag('02. Base de datos', 'Estado y disponibilidad de PostgreSQL.')
    .addTag(
      '03. Autenticación',
      'Inicio de sesión, CAPTCHA, JWT y cierre de sesión.',
    )
    .addTag(
      '04. Gestión de cuentas',
      'Registro, verificación de correo y recuperación de contraseña.',
    )
    .addTag('05. Usuarios', 'Administración de usuarios y personal.')
    .addTag(
      '06. Catálogo público',
      'Consulta pública de productos, categorías y tallas.',
    )
    .addTag(
      '07. Administración del catálogo',
      'Gestión de productos, categorías, tallas y variantes.',
    )
    .addTag(
      '08. Inventario',
      'Existencias, alertas, movimientos y ajustes de stock.',
    )
    .addTag('09. Carrito', 'Gestión del carrito de compras.')
    .addTag('10. Direcciones', 'Administración de direcciones de entrega.')
    .addTag('11. Pedidos del cliente', 'Confirmación y consulta de pedidos.')
    .addTag(
      '12. Administración de pedidos',
      'Gestión administrativa de pedidos.',
    )
    .addTag('13. Pagos', 'Registro, presentación y verificación de pagos.')
    .addTag('14. Métodos de pago', 'Configuración de medios de pago.')
    .addTag('15. Envíos y entregas', 'Seguimiento y gestión logística.')
    .addTag('16. Cancelaciones', 'Solicitudes y gestión de cancelaciones.')
    .addTag(
      '17. Incidencias',
      'Registro, verificación y autorización de incidencias.',
    )
    .addTag('18. Reembolsos', 'Gestión y resolución de reembolsos.')
    .addTag(
      '19. Recuperaciones administrativas',
      'Gestión de recuperaciones operativas.',
    )
    .addTag(
      '20. Notificaciones',
      'Consulta y administración de notificaciones.',
    )
    .addTag(
      '21. Archivos',
      'Subida y descarga de imágenes, comprobantes y evidencias.',
    )
    .addTag('22. Dashboard', 'Indicadores del panel administrativo.')
    .addTag(
      '23. Reportes',
      'Información estadística, comercial y de inventario.',
    )
    .addTag(
      '24. Auditoría de accesos',
      'Consulta de registros de ingreso y salida.',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controller, method) => `${controller}_${method}`,
  });

  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
    yamlDocumentUrl: 'docs-yaml',
    customSiteTitle: 'TINCOL | Documentación API',
    swaggerOptions: {
      persistAuthorization: false,
      displayRequestDuration: true,
      docExpansion: 'none',
      filter: true,
      tryItOutEnabled: false,
    },
  });
}

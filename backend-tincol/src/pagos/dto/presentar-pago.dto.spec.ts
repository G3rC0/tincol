import { validateSync } from 'class-validator';
import { PresentarPagoDto } from './presentar-pago.dto';

const nombre = '550e8400-e29b-41d4-a716-446655440000.png';
const ruta = '/archivos/comprobantes/15/' + nombre;

describe('A.3.1 - PresentarPagoDto', () => {
  it.each([
    ['A01', ruta, true],
    ['A02', 'https://example.com/' + nombre, false],
    ['A03', '/archivos/productos/' + nombre, false],
    ['A04', '/archivos/qr/' + nombre, false],
    ['A05', '/archivos/comprobantes/15/invalido.png', false],
    ['A06', ruta.replace('.png', '.jpg'), false],
    ['A07', ruta.replace('/15/', '/0/'), false],
    ['A08', ruta.replace('/15/', '/-1/'), false],
    ['A09', '/archivos/comprobantes/15/../' + nombre, false],
    ['A10', '', false],
    ['A11', undefined, false],
    ['A12', null, false],
    ['A13', ruta + '\n', false],
  ])('%s - valida ruta', (_caso, url, valido) => {
    const dto = Object.assign(new PresentarPagoDto(), {
      monto_declarado: 100,
      comprobante_url: url,
    });
    expect(validateSync(dto).length === 0).toBe(valido);
  });
});

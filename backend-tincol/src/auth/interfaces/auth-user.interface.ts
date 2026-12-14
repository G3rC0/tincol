export type RolUsuario = 'admin' | 'vendedor' | 'cliente';

export interface AuthUser {
  sub: number;
  sid: string;
  rol: RolUsuario;
}

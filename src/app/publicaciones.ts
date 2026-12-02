import { api } from './api';

export interface Post {
  id: number;
  titulo: string;
  descripcion: string;
  likes: number;
  gustado: boolean;
  guardado: boolean;
  propio: boolean;
}

export type ResultadoPublicaciones = { posts: Post[] } | { error: unknown };

// El contenedor permite cargar el componente sin esperar a la red.
// Capturamos el rechazo desde el inicio para conservar el manejo de errores de la vista.
export function publicacionesIniciales(): { resultado: Promise<ResultadoPublicaciones> } {
  return {
    resultado: api<Post[]>('/posts').then(
      posts => ({ posts }),
      error => ({ error }),
    ),
  };
}

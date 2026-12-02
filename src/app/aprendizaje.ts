import { Injectable, computed, effect, signal } from '@angular/core';
import { api, sesionActiva } from './api';

interface EstadoAprendizaje {
  completadas: string[];
  categoria: string;
}

@Injectable({ providedIn: 'root' })
export class Aprendizaje {
  readonly completadas = signal<string[]>([]);
  readonly categoria = signal('Todas');
  readonly cargando = signal(false);
  readonly ocupado = signal(false);
  readonly error = signal('');
  readonly progreso = computed(() => Math.round((this.completadas().length / 9) * 100));
  private version = 0;

  constructor() {
    effect(() => {
      if (!sesionActiva()) {
        this.version++;
        this.completadas.set([]);
        this.categoria.set('Todas');
        this.error.set('');
        this.cargando.set(false);
      }
    });
  }

  async cargar() {
    if (!sesionActiva()) return;
    const version = ++this.version;
    this.cargando.set(true);
    this.error.set('');
    try {
      const datos = await api<EstadoAprendizaje>('/aprendizaje');
      if (version === this.version && sesionActiva()) this.aplicar(datos);
    } catch {
      if (version === this.version)
        this.error.set(
          'No se pudo recuperar tu progreso. Comprueba la conexión y vuelve a intentarlo.',
        );
    } finally {
      if (version === this.version) this.cargando.set(false);
    }
  }

  async guardar(ruta: string, datos: object) {
    if (this.ocupado()) return false;
    const version = this.version;
    this.ocupado.set(true);
    this.error.set('');
    try {
      const estado = await api<EstadoAprendizaje>(ruta, 'PUT', datos);
      if (version !== this.version || !sesionActiva()) return false;
      this.aplicar(estado);
      return true;
    } catch {
      if (version === this.version)
        this.error.set(
          'No se pudo guardar el cambio. Comprueba la conexión y vuelve a intentarlo.',
        );
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }

  private aplicar(datos: EstadoAprendizaje) {
    this.completadas.set(datos.completadas);
    this.categoria.set(datos.categoria);
  }
}

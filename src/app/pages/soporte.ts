import { ChangeDetectionStrategy, Component, OnInit, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { api, ApiError } from '../api';

interface Consulta {
  id: number;
  asunto: string;
  mensaje: string;
  creado: string;
}

@Component({
  imports: [FormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './soporte.html',
  styleUrl: './soporte.scss',
})
export class Soporte implements OnInit {
  private readonly formatoFecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  asunto = '';
  mensaje = '';
  readonly consultas = signal<Consulta[]>([]);
  readonly estado = signal<'cargando' | 'listo' | 'sin-sesion' | 'error'>('cargando');
  readonly ocupada = signal(false);
  readonly editando = signal<number | null>(null);
  readonly pendiente = signal<Consulta | null>(null);
  readonly error = signal('');
  readonly aviso = signal('');

  ngOnInit() {
    void this.cargar();
  }

  fecha(creado: string) {
    return this.formatoFecha.format(new Date(creado));
  }

  async cargar() {
    this.estado.set('cargando');
    try {
      this.consultas.set(await api<Consulta[]>('/soporte'));
      this.estado.set('listo');
    } catch (error) {
      this.estado.set(error instanceof ApiError && error.status === 401 ? 'sin-sesion' : 'error');
    }
  }

  editar(consulta: Consulta, campoAsunto: HTMLInputElement) {
    this.editando.set(consulta.id);
    this.asunto = consulta.asunto;
    this.mensaje = consulta.mensaje;
    this.error.set('');
    this.aviso.set('');
    campoAsunto.focus();
  }

  cancelar() {
    this.editando.set(null);
    this.asunto = '';
    this.mensaje = '';
    this.error.set('');
  }

  async guardar(formulario: NgForm) {
    if (this.ocupada()) return;
    this.aviso.set('');
    const datos = { asunto: this.asunto.trim(), mensaje: this.mensaje.trim() };
    if (formulario.invalid || !datos.asunto || !datos.mensaje) {
      this.error.set('Escribe un asunto y un mensaje dentro de los límites indicados.');
      return;
    }

    const id = this.editando();
    this.ocupada.set(true);
    this.error.set('');
    try {
      const consulta = await api<Consulta>(id === null ? '/soporte' : `/soporte/${id}`,
        id === null ? 'POST' : 'PUT', datos);
      this.consultas.update((actuales) => id === null
        ? [consulta, ...actuales]
        : actuales.map((actual) => actual.id === id ? consulta : actual));
      this.cancelar();
      formulario.resetForm();
      this.aviso.set(id === null ? 'Consulta creada.' : 'Cambios guardados.');
    } catch (error) {
      this.mostrarError(error, 'No se pudo guardar la consulta.');
    } finally {
      this.ocupada.set(false);
    }
  }

  pedirBorrado(consulta: Consulta, dialogo: HTMLDialogElement) {
    this.pendiente.set(consulta);
    this.error.set('');
    this.aviso.set('');
    dialogo.showModal();
  }

  async borrar(dialogo: HTMLDialogElement) {
    const consulta = this.pendiente();
    if (!consulta || this.ocupada()) return;
    this.ocupada.set(true);
    try {
      await api(`/soporte/${consulta.id}`, 'DELETE');
      this.consultas.update((actuales) => actuales.filter((actual) => actual.id !== consulta.id));
      if (this.editando() === consulta.id) this.cancelar();
      dialogo.close();
      this.aviso.set('Consulta eliminada.');
    } catch (error) {
      this.mostrarError(error, 'No se pudo eliminar la consulta.');
    } finally {
      this.ocupada.set(false);
    }
  }

  private mostrarError(error: unknown, mensaje: string) {
    if (error instanceof ApiError && error.status === 401) {
      this.consultas.set([]);
      this.estado.set('sin-sesion');
      return;
    }
    this.error.set(error instanceof ApiError && error.status === 404
      ? 'Esta consulta ya no está disponible. Recarga la página para actualizar el listado.'
      : `${mensaje} Comprueba la conexión e inténtalo de nuevo.`);
  }
}

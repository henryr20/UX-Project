import { ChangeDetectionStrategy, Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Icon } from '../components/icon';
import { api, ApiError, sesionActiva } from '../api';
import { Aprendizaje } from '../aprendizaje';
import type { Post, ResultadoPublicaciones } from '../publicaciones';

@Component({
  imports: [RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="wrap" [class.wrap-wide]="!perfil">
      <header class="intro-comunidad">
        <p class="hint">POLYFORGE</p>
        <h1>{{ perfil ? 'Mi perfil' : 'Comunidad' }}</h1>
        @if (perfil) {
          @if (correo()) {
            <p>{{ correo() }}</p>
            <div class="acciones">
              <button type="button" [disabled]="ocupado()" (click)="abrirPerfil()">Editar perfil</button>
              <button type="button" [disabled]="ocupado()" (click)="cerrarSesion()">Cerrar sesión</button>
              <button type="button" class="mensaje-error" [disabled]="ocupado()"
                (click)="pedirConfirmacion(confirmacion, null)">Eliminar cuenta</button>
            </div>
            <form class="panel preferencias" (submit)="$event.preventDefault(); guardarPreferencia()">
              <h2>Preferencias de aprendizaje</h2>
              <label for="categoria-preferida">Categoría preferida</label>
              <select id="categoria-preferida" name="categoria" #categoria [value]="categoriaPreferida" (change)="categoriaPreferida = categoria.value">
                <option>Todas</option><option>Modelado</option><option>Texturizado</option><option>Render</option>
              </select>
              <p class="hint">Se guarda en tu cuenta y se aplica al abrir Cursos.</p>
              <button type="submit" [disabled]="aprendizaje.ocupado() || aprendizaje.cargando()">Guardar preferencia</button>
              @if (aprendizaje.error()) { <p role="alert">{{ aprendizaje.error() }}</p> }
            </form>
            @if (editandoPerfil()) {
              <form class="panel editor-perfil" (submit)="$event.preventDefault(); guardarPerfil()">
                <label for="correo-nuevo">Nuevo correo electrónico</label>
                <input id="correo-nuevo" name="correoNuevo" type="email" autocomplete="email"
                  #nuevoCorreo [value]="correoNuevo" (input)="correoNuevo = nuevoCorreo.value" required maxlength="254" />
                <label for="clave-actual">Contraseña actual</label>
                <input id="clave-actual" name="claveActual" type="password" autocomplete="current-password"
                  #clave [value]="claveActual" (input)="claveActual = clave.value" required maxlength="72" />
                <div class="acciones">
                  <button type="button" [disabled]="ocupado()" (click)="cancelarPerfil()">Cancelar</button>
                  <button class="primary" type="submit" [disabled]="!nuevoCorreo.validity.valid || !clave.validity.valid || ocupado()">Guardar cambios</button>
                </div>
              </form>
            }
          }
        } @else {
          <p>Comparte tus proyectos 3D y descubre lo que está creando la comunidad.</p>
        }
      </header>
      @if (mensaje() && !editor.open && !confirmacion.open) { <p class="mensaje-error" role="alert">{{ mensaje() }}</p> }
      @if (exito()) { <p class="mensaje-exito" role="status">{{ exito() }}</p> }

      @if (sinSesion()) {
        <div class="panel">
          <p>Inicia sesión para ver y compartir publicaciones.</p>
          <a routerLink="/login">Iniciar sesión</a>
        </div>
      } @else if (cargando()) {
        <p role="status">Cargando publicaciones…</p>
      } @else if (!listaDisponible()) {
        <div class="panel">
          <p role="alert">No se pudieron cargar las publicaciones. Comprueba tu conexión y vuelve a intentarlo.</p>
          <button type="button" (click)="cargarListado()">Reintentar</button>
        </div>
      } @else if (listaDisponible()) {
        @if (!perfil) {
        <label for="buscar-publicaciones">Buscar publicaciones</label>
        <p class="hint ayuda-busqueda" id="ayuda-busqueda">Busca por título o descripción (hasta 120 caracteres). Deja el campo vacío para ver todas las publicaciones del filtro seleccionado.</p>
        <div class="herramientas">
          <div class="campo-busqueda">
            <input #buscador id="buscar-publicaciones" type="search" maxlength="120"
              aria-describedby="ayuda-busqueda" placeholder="Buscar proyectos, ideas…"
              [value]="busqueda()" (input)="busqueda.set(buscador.value)" />
            @if (busqueda()) {
              <button class="limpiar-busqueda" type="button" aria-label="Limpiar búsqueda"
                (click)="busqueda.set(''); buscador.focus()">×</button>
            }
          </div>
          <button type="button" [disabled]="ocupado()" (click)="recargarPublicaciones()">
            Actualizar
          </button>
          <button class="primary" type="button" [disabled]="ocupado()" (click)="abrirEditor(editor)">
            + Nueva publicación
          </button>
        </div>
        <div class="acciones filtros" role="group" aria-label="Filtrar publicaciones">
          <button type="button" [attr.aria-pressed]="!soloGuardados()" (click)="soloGuardados.set(false)">Todas</button>
          <button type="button" [attr.aria-pressed]="soloGuardados()" (click)="soloGuardados.set(true)">Guardadas</button>
        </div>
        }
        <section class="publicaciones" aria-labelledby="publicaciones">
          <h2 id="publicaciones">{{ perfil ? 'Mis publicaciones' : 'Publicaciones' }}</h2>
          <p class="hint contador-resultados" role="status" aria-atomic="true">
            @if (!perfil) {
              Filtro aplicado: {{ soloGuardados() ? 'Guardadas' : 'Todas' }}.
            }
            {{ resultados().length === 1 ? '1 publicación encontrada' : resultados().length + ' publicaciones encontradas' }}.
            @if (busqueda().trim()) {
              Búsqueda: «{{ busqueda().trim() }}».
            }
          </p>
          @for (post of resultados(); track post.id) {
            <article class="panel">
              <h3>{{ post.titulo }}</h3>
              <p class="descripcion">{{ post.descripcion }}</p>
              <div class="acciones acciones-publicacion">
                <button type="button" [attr.aria-pressed]="post.gustado" [disabled]="ocupado()"
                  [attr.aria-label]="'Me gusta: ' + post.likes"
                  [title]="post.gustado ? 'Quitar Me gusta' : 'Dar Me gusta'"
                  (click)="marcar(post, 'like', !post.gustado)">
                  <pf-icon name="heart" [filled]="post.gustado" />
                  <span aria-hidden="true">{{ post.likes }}</span>
                </button>
                <button type="button" aria-label="Guardar publicación"
                  [attr.aria-pressed]="post.guardado" [disabled]="ocupado()"
                  [title]="post.guardado ? 'Quitar de guardadas' : 'Guardar publicación'"
                  (click)="marcar(post, 'guardado', !post.guardado)">
                  <pf-icon name="bookmark" [filled]="post.guardado" />
                </button>
                @if (post.propio) {
                  <button type="button" aria-label="Editar publicación" title="Editar publicación"
                    [disabled]="ocupado()" (click)="abrirEditor(editor, post)">
                    <pf-icon name="edit" />
                  </button>
                  <button type="button" aria-label="Eliminar publicación" title="Eliminar publicación"
                    [disabled]="ocupado()" (click)="pedirConfirmacion(confirmacion, post)">
                    <pf-icon name="trash" />
                  </button>
                }
              </div>
            </article>
          } @empty {
            <p>{{ busqueda().trim() ? 'No hay publicaciones que coincidan. Prueba con otro texto o limpia la búsqueda.' : soloGuardados() ? 'Todavía no tienes publicaciones guardadas. Selecciona Todas para volver al listado.' : perfil ? 'Todavía no has publicado nada.' : 'Todavía no hay publicaciones.' }}</p>
          }
        </section>
      }
      <dialog #editor aria-labelledby="editor-titulo" (cancel)="cerrarEditor($event)">
        <div class="cabecera-editor">
          <h2 id="editor-titulo">{{ postEditado() ? 'Editar publicación' : 'Nueva publicación' }}</h2>
          <button type="button" aria-label="Cerrar" [disabled]="ocupado()" (click)="editor.close()">×</button>
        </div>
        <form (submit)="$event.preventDefault(); publicar(editor, form)" #form>
          <label for="titulo">Título</label>
          <input id="titulo" name="titulo" #campoTitulo [value]="titulo" (input)="titulo = campoTitulo.value" required maxlength="120" aria-describedby="titulo-ayuda" autofocus />
          <small id="titulo-ayuda" class="hint">{{ titulo.length }} de 120 caracteres</small>
          <label for="descripcion">Descripción</label>
          <textarea id="descripcion" name="descripcion" #campoDescripcion [value]="descripcion" (input)="descripcion = campoDescripcion.value"
            required maxlength="4000" rows="4" aria-describedby="descripcion-ayuda"></textarea>
          <small id="descripcion-ayuda" class="hint">{{ descripcion.length }} de 4000 caracteres</small>
          @if (ocupado() && editor.open) { <p role="status">Guardando publicación…</p> }
          @if (mensaje()) { <p class="mensaje-error" role="alert">{{ mensaje() }}</p> }
          <div class="acciones acciones-editor">
            <button type="button" [disabled]="ocupado()" (click)="editor.close()">Cancelar</button>
            <button class="primary" type="submit" [disabled]="!campoTitulo.validity.valid || !campoDescripcion.validity.valid || ocupado()">
              {{ ocupado() ? 'Guardando…' : postEditado() ? 'Guardar cambios' : 'Publicar' }}
            </button>
          </div>
        </form>
      </dialog>
      <dialog #confirmacion class="confirmacion" aria-labelledby="confirmacion-titulo"
        aria-describedby="confirmacion-texto" (cancel)="cerrarEditor($event)">
        <h2 id="confirmacion-titulo">{{ postPendiente() ? 'Eliminar publicación' : 'Eliminar cuenta' }}</h2>
        <p id="confirmacion-texto">
          @if (postPendiente(); as post) {
            ¿Seguro que quieres eliminar «{{ post.titulo }}»? Esta acción no se puede deshacer.
          } @else {
            ¿Seguro que quieres eliminar tu cuenta? También se borrarán tus publicaciones y tus datos asociados.
          }
        </p>
        @if (mensaje()) { <p class="mensaje-error" role="alert">{{ mensaje() }}</p> }
        <div class="acciones acciones-editor">
          <button type="button" autofocus [disabled]="ocupado()" (click)="confirmacion.close()">Cancelar</button>
          <button type="button" class="boton-peligro" [disabled]="ocupado()" (click)="confirmarEliminacion(confirmacion)">
            {{ ocupado() ? 'Eliminando…' : postPendiente() ? 'Eliminar publicación' : 'Eliminar cuenta' }}
          </button>
        </div>
      </dialog>
    </section>
  `,
  styles: `
    .wrap { --wrap-max-width: 900px; }
    .intro-comunidad { border-bottom: 1px solid var(--line); margin-bottom: 24px; padding-bottom: 12px; }
    .intro-comunidad .hint { color: var(--purple); letter-spacing: .14em; font-weight: 700; }
    .panel { border-radius: var(--radius-card); }
    form, .publicaciones { display: grid; gap: 12px; }
    .publicaciones { margin-top: 28px; }
    input, textarea { width: 100%; padding: 10px 16px; font: inherit; color: var(--text);
      background: var(--input); border: 1px solid var(--line); }

    .herramientas { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .campo-busqueda { position: relative; flex: 1 1 240px; min-width: 0; }
    .campo-busqueda input, .herramientas > button { height: calc(var(--radius-card) * 2); }
    .campo-busqueda input { padding-inline-end: 48px; }
    .campo-busqueda input::-webkit-search-cancel-button { display: none; }
    .limpiar-busqueda {
      position: absolute; inset-inline-end: 6px; top: 50%; transform: translateY(-50%);
      display: grid; place-items: center; width: 36px; height: 36px; padding: 0;
      background: transparent; border-color: transparent; font-size: 22px; line-height: 1;
    }
    .editor-perfil { margin-top: 16px; }
    .ayuda-busqueda { margin: 4px 0 10px; }
    .contador-resultados { margin: 0; overflow-wrap: anywhere; }
    .filtros { margin-top: 12px; }
    dialog {
      width: min(520px, calc(100% - 32px)); padding: 24px;
      background: var(--panel); color: var(--text); border: 1px solid var(--line);
      border-radius: var(--radius-campo-amplio);
    }
    dialog::backdrop { background: rgb(0 0 0 / 65%); }
    .confirmacion {
      background: color-mix(in srgb, var(--panel) 86%, transparent);
      border-color: color-mix(in srgb, var(--purple) 32%, var(--line));
      backdrop-filter: blur(24px) saturate(150%);
      box-shadow: 0 18px 56px #0005, inset 0 1px 0 #ffffff28;
    }
    .confirmacion::backdrop { background: rgb(0 0 0 / 42%); backdrop-filter: blur(6px); }
    .confirmacion p { overflow-wrap: anywhere; }
    .boton-peligro { background: #a5243a; border-color: #a5243a; color: white; }
    .cabecera-editor { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 18px; }
    .cabecera-editor h2 { margin: 0; }
    .acciones-editor { justify-content: flex-end; }
    textarea { resize: vertical; }
    form button { justify-self: start; }
    .acciones { display: flex; flex-wrap: wrap; gap: 8px; }
    .acciones-publicacion { justify-content: flex-end; }
    .acciones-publicacion > button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-width: 44px;
      min-height: 44px;
      padding: 6px 10px;
      border: 0;
      background: transparent;
    }
    .acciones-publicacion pf-icon { font-size: 16px; }
    .acciones-publicacion > button:hover:not(:disabled) {
      background: color-mix(in srgb, var(--purple) 16%, var(--panel));
    }
    [aria-pressed="true"] { border-color: var(--purple); color: var(--purple); }
    .descripcion { white-space: pre-wrap; overflow-wrap: anywhere; }
  `,
})
export class Comunidad implements OnInit {
  private readonly router = inject(Router);
  readonly aprendizaje = inject(Aprendizaje);
  categoriaPreferida = 'Todas';
  private readonly route = inject(ActivatedRoute);
  readonly perfil = this.route.snapshot.data['perfil'] === true;
  readonly correo = signal('');
  readonly editandoPerfil = signal(false);
  correoNuevo = '';
  claveActual = '';
  readonly posts = signal<Post[]>([]);
  readonly busqueda = signal('');
  readonly soloGuardados = signal(false);
  readonly resultados = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.posts().filter(post =>
      (!this.perfil || post.propio) && (!this.soloGuardados() || post.guardado) &&
      (post.titulo + ' ' + post.descripcion).toLowerCase().includes(texto),
    );
  });
  readonly cargando = signal(true);
  readonly listaDisponible = signal(false);
  readonly sinSesion = signal(false);
  readonly ocupado = signal(false);
  readonly mensaje = signal('');
  readonly postPendiente = signal<Post | null>(null);
  readonly exito = signal(
    (inject(Location).getState() as { sesionIniciada?: boolean } | null)?.sesionIniciada
      ? 'Sesión iniciada correctamente.'
      : '',
  );
  titulo = '';
  descripcion = '';

  constructor() {
    for (const aviso of [this.mensaje, this.exito]) {
      effect(onCleanup => {
        if (!aviso()) return;
        const temporizador = setTimeout(() => aviso.set(''), 6000);
        onCleanup(() => clearTimeout(temporizador));
      });
    }
  }

  ngOnInit() {
    void this.cargarListado(this.route.snapshot.data['publicaciones']?.resultado);
  }

  async cargarListado(inicial?: Promise<ResultadoPublicaciones>) {
    this.cargando.set(true);
    this.mensaje.set('');
    try {
      if (this.perfil) {
        const usuario = await api<{ email: string }>('/usuarios/me');
        this.correo.set(usuario.email);
        await this.aprendizaje.cargar();
        this.categoriaPreferida = this.aprendizaje.categoria();
      }
      if (inicial) {
        const resultado = await inicial;
        if ('error' in resultado) throw resultado.error;
        this.posts.set(resultado.posts);
      } else {
        await this.cargarPublicaciones();
      }
      this.listaDisponible.set(true);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.mostrarError(error);
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async recargarPublicaciones() {
    await this.actualizar(async () => {
      await this.cargarPublicaciones();
      this.exito.set('Lista de publicaciones actualizada.');
    });
  }

  private async cargarPublicaciones() {
    this.posts.set(await api<Post[]>('/posts'));
  }

  readonly postEditado = signal<Post | null>(null);

  abrirEditor(editor: HTMLDialogElement, post: Post | null = null) {
    this.postEditado.set(post);
    this.titulo = post?.titulo ?? '';
    this.descripcion = post?.descripcion ?? '';
    this.mensaje.set('');
    editor.showModal();
  }

  cerrarEditor(event: Event) {
    if (this.ocupado()) event.preventDefault();
  }

  async publicar(editor: HTMLDialogElement, form: HTMLFormElement) {
    const titulo = this.titulo.trim();
    const descripcion = this.descripcion.trim();
    if (!titulo || !descripcion) {
      this.exito.set('');
      this.mensaje.set('Completa el título y la descripción.');
      return;
    }
    await this.actualizar(async () => {
      const editado = this.postEditado();
      if (editado) {
        const post = await api<Post>(`/posts/${editado.id}`, 'PUT', { titulo, descripcion });
        this.posts.update(posts => posts.map(item => item.id === post.id ? post : item));
        this.titulo = '';
        this.descripcion = '';
        form.reset();
        editor.close();
        this.exito.set('Publicación actualizada.');
        return;
      }
      const post = await api<Post>('/posts', 'POST', { titulo, descripcion });
      this.posts.update(posts => [post, ...posts]);
      this.titulo = '';
      this.descripcion = '';
      form.reset();
      this.busqueda.set('');
      this.soloGuardados.set(false);
      editor.close();
      this.exito.set('Publicación creada correctamente.');
    });
  }

  async marcar(post: Post, accion: 'like' | 'guardado', activo: boolean) {
    await this.actualizar(async () => {
      const actualizado = await api<Post>(`/posts/${post.id}/${accion}`, 'PUT', { activo });
      this.posts.update(posts => posts.map(item => item.id === post.id ? actualizado : item));
      if (accion === 'guardado') {
        this.exito.set(actualizado.guardado ? 'Publicación guardada.' : 'Publicación quitada de guardadas.');
      } else {
        this.exito.set(actualizado.gustado ? 'Me gusta añadido.' : 'Me gusta quitado.');
      }
    });
  }

  pedirConfirmacion(ventana: HTMLDialogElement, post: Post | null) {
    this.mensaje.set('');
    this.postPendiente.set(post);
    ventana.showModal();
  }

  async confirmarEliminacion(ventana: HTMLDialogElement) {
    const post = this.postPendiente();
    await this.actualizar(async () => {
      if (post) {
        await api(`/posts/${post.id}`, 'DELETE');
        this.posts.update(posts => posts.filter(item => item.id !== post.id));
        ventana.close();
        this.exito.set('Publicación eliminada.');
      } else {
        await api('/usuarios/me', 'DELETE');
        sesionActiva.set(false);
        ventana.close();
        await this.router.navigateByUrl('/login', { state: { cuentaEliminada: true } });
      }
    });
  }

  abrirPerfil() {
    this.correoNuevo = this.correo();
    this.claveActual = '';
    this.editandoPerfil.set(true);
  }

  cancelarPerfil() {
    this.claveActual = '';
    this.editandoPerfil.set(false);
  }

  async guardarPreferencia() {
    if (await this.aprendizaje.guardar('/preferencias', { categoria: this.categoriaPreferida })) {
      this.exito.set('Preferencia guardada en tu cuenta.');
    }
  }

  async guardarPerfil() {
    await this.actualizar(async () => {
      const email = this.correoNuevo.trim();
      try {
        await api('/usuarios/me', 'PUT', { email, password: this.claveActual });
      } catch (error) {
        if (error instanceof ApiError && error.status === 403) {
          this.mensaje.set('No se pudo confirmar la contraseña actual.');
          return;
        }
        if (error instanceof ApiError && error.status === 409) {
          this.mensaje.set('Ya existe una cuenta con ese correo.');
          return;
        }
        if (error instanceof ApiError && error.status === 400) {
          this.mensaje.set('Revisa el formato del correo y la contraseña.');
          return;
        }
        throw error;
      }
      this.correo.set(email.toLowerCase());
      this.cancelarPerfil();
      this.exito.set('Perfil actualizado.');
    });
  }

  async cerrarSesion() {
    await this.actualizar(async () => {
      await api('/sesion', 'DELETE');
      sesionActiva.set(false);
      await this.router.navigateByUrl('/login');
    });
  }

  private async actualizar(accion: () => Promise<void>) {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.mensaje.set('');
    this.exito.set('');
    try {
      await accion();
    } catch (error) {
      this.mostrarError(error);
    } finally {
      this.ocupado.set(false);
    }
  }

  private mostrarError(error: unknown) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      this.mensaje.set('El servidor tardó demasiado. Recarga la página para comprobar si se aplicó el cambio.');
      return;
    }

    if (error instanceof ApiError && error.status === 401) {
      sesionActiva.set(false);
      this.correo.set('');
      this.sinSesion.set(true);
      return;
    }
    this.mensaje.set('No se pudo completar la operación. Inténtalo de nuevo.');
  }
}

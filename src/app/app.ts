import { Component, effect, HostListener, inject, signal } from '@angular/core';
import { api, ApiError, caducarSesion, sesionActiva, sesionCaducada } from './api';
import { temaClaro } from './theme';
import { Icon } from './components/icon';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, Icon],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly router = inject(Router);
  readonly sesionActiva = sesionActiva;
  readonly sesionCaducada = sesionCaducada;
  menuOpen = signal(false);
  light = temaClaro;
  closeMenu(restoreFocus = false) {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    if (restoreFocus) document.getElementById('navigation-toggle')?.focus();
  }
  navigateFromMenu() {
    if (!this.menuOpen()) return;
    this.closeMenu();
    setTimeout(() => document.getElementById('contenido')?.focus({ preventScroll: true }));
  }
  @HostListener('document:click', ['$event']) outsideMenu(event: MouseEvent) {
    if (!(event.target as Element).closest('.site-header')) this.closeMenu();
  }
  @HostListener('window:resize') resizeMenu() {
    if (window.innerWidth > 800) this.closeMenu();
  }
  online = signal(navigator.onLine);
  constructor() {
    const recuperarSesion = () => {
      void api('/usuarios/me').then(() => sesionActiva.set(true)).catch(() => {});
    };
    const ruta = location.pathname.replace(/\/+$/, '');
    if ((ruta === '' || ruta === '/inicio') && typeof requestIdleCallback === 'function') {
      requestIdleCallback(recuperarSesion, { timeout: 1000 });
    } else {
      recuperarSesion();
    }
    effect((limpiar) => {
      if (!sesionActiva()) return;
      sesionCaducada.set(false);

      let vigente = true;
      let temporizador: ReturnType<typeof setTimeout>;
      limpiar(() => {
        vigente = false;
        clearTimeout(temporizador);
      });

      const comprobarSesion = async () => {
        let restanteMs = 5000;
        try {
          ({ restanteMs } = await api<{ restanteMs: number }>('/sesion'));
        } catch (error) {
          if (error instanceof ApiError && error.status === 401) {
            if (vigente) caducarSesion();
            return;
          }
        }
        if (vigente) temporizador = setTimeout(comprobarSesion, restanteMs);
      };
      void comprobarSesion();
    });
    effect(() => {
      if (!sesionCaducada()) return;
      const ruta = this.router.url.split(/[?#]/)[0];
      if (ruta === '/comunidad' || ruta === '/perfil' || ruta === '/ayuda/soporte') {
        void this.router.navigateByUrl('/login');
      }
    });
  }
  toggleTheme() {
    this.light.update((value) => !value);
    const theme = this.light() ? 'light' : 'dark';
    document.documentElement.dataset['theme'] = theme;
    try {
      localStorage.setItem('polyforge-theme', theme);
    } catch {}
  }
  @HostListener('window:online') connected() {
    this.online.set(true);
  }
  @HostListener('window:offline') disconnected() {
    this.online.set(false);
  }
}

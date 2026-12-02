import { Routes } from '@angular/router';
import { publicacionesIniciales } from './publicaciones';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'inicio',
    title: 'Inicio · PolyForge',
    loadComponent: () => import('./pages/home').then(m => m.Home),
  },
  { path: 'cursos', title: 'Cursos · PolyForge', loadComponent: () => import('./pages/cursos').then(m => m.Cursos) },
  { path: 'cursos/:id', title: 'Lección · PolyForge', loadComponent: () => import('./pages/cursos').then(m => m.Cursos) },
  {
    path: 'login',
    title: 'Login · PolyForge',
    loadComponent: () => import('./pages/login').then((m) => m.Login),
  },
  {
    path: 'registro',
    title: 'Registro · PolyForge',
    data: { registro: true },
    loadComponent: () => import('./pages/login').then((m) => m.Login),
  },
  {
    path: 'comunidad',
    title: 'Comunidad · PolyForge',
    resolve: { publicaciones: publicacionesIniciales },
    loadComponent: () => import('./pages/comunidad').then((m) => m.Comunidad),
  },
  {
    path: 'perfil',
    title: 'Mi perfil · PolyForge',
    data: { perfil: true },
    loadComponent: () => import('./pages/comunidad').then((m) => m.Comunidad),
  },
  {
    path: 'ayuda',
    title: 'Ayuda · PolyForge',
    loadComponent: () => import('./pages/help').then((m) => m.Help),
  },
  {
    path: 'ayuda/soporte',
    title: 'Mis consultas · PolyForge',
    loadComponent: () => import('./pages/soporte').then((m) => m.Soporte),
  },
  {
    path: 'ayuda/:tema',
    title: 'Ayuda · PolyForge',
    loadComponent: () => import('./pages/help').then((m) => m.Help),
  },
  {
    path: '**',
    title: 'Página no encontrada · PolyForge',
    loadComponent: () => import('./pages/not-found').then((m) => m.NotFound),
  },
];

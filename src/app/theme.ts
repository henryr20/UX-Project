import { signal } from '@angular/core';

export const temaClaro = signal(document.documentElement.dataset['theme'] === 'light');

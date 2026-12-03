import { isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideServiceWorker } from '@angular/service-worker';
import { DiningHome } from './dining-home';

bootstrapApplication(DiningHome, {
  providers: [provideServiceWorker('ngsw-worker.js', {
    enabled: !isDevMode(),
    registrationStrategy: 'registerWhenStable:10000',
  })],
}).catch((error: unknown) => console.error(error));

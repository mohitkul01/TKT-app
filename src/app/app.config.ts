import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient } from '@angular/common/http';
import { environment } from '../environments/environments';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes),
    provideHttpClient(),
    {
      provide: 'firebase',
      useValue: {
        ...environment.firebaseConfig,
        popupRedirectResolver: {
          _webWorkerMode: false,
          _isInWorker: () => false,
          _getResolverOverride: () => null
        }
      }
    }
  ]
};

import { bootstrapApplication } from '@angular/platform-browser';
import { IdentityHome } from './identity-home';

bootstrapApplication(IdentityHome).catch((error: unknown) => console.error(error));

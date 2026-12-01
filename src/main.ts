import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';

@Component({
  selector: 'restaurant-root',
  template: '<h1>Menu Management</h1>',
  styles: 'h1 { color: black; }',
})
class MenuManagementHome {}

bootstrapApplication(MenuManagementHome).catch((error: unknown) => console.error(error));

import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  email: string = '';
  password: string = '';
  constructor(private authService: AuthService, private router: Router) {}

  async login() {
    try {
      await this.authService.signIn(this.email, this.password);
      await this.router.navigate(['/']);
    } catch (error: any) {
      console.error(`Login failed: ${error.message}`);
      alert(error.message || `Login failed. Please try again.`)
    }
  }

  async signInWithGoogle() {
    try {
      await this.authService.signInWithGoogle();
      await this.router.navigate(['/']);
    } catch (error: any) {
      console.error('Google sign-in failed', error.message);
      alert(error.message || 'Google sign-in failed. Try Again.');
    }
  }
}

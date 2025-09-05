import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-login',
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  email: string = '';
  password: string = '';
  errorMessage: string = '';
  constructor(private authService: AuthService, private router: Router) {}

  ngOnInit() {
    this.ping();
  }

  async ping() {
    await this.authService.pingService();
  }

  async login() {
    try {
      await this.authService.signIn(this.email, this.password);
      await this.router.navigate(['/']);
    } catch (error: any) {
      console.error(`Login failed: ${error.message}`);
      alert(error.message || `Login failed. Please try again.`);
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

  async ssoSignIn() {
    try {
      await this.authService.signInWithGoogleOIDC();
      await this.router.navigate(['/']);
    } catch (error: any) {
      console.error('SSO sign-in failed', error);
      this.errorMessage =
        error.message.includes('FedCM') ||
        error.message.includes('prompt') ||
        error.message.includes('network')
          ? 'SSO sign-in failed: Please allow third-party sign-in in browser settings, check your network, or try again.'
          : `SSO sign-in failed: ${error.message}`;
    }
  }
}

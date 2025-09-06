import { Component, signal } from '@angular/core';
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
  pinged = signal(false);
  private pingInterval: any;
  constructor(private authService: AuthService, private router: Router) {}

  ngOnInit() {
    this.ping();
    this.startPingInterval();
  }

  ngOnDestroy() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval); // Clean up interval
    }
  }

private startPingInterval() {
  const getInterval = () => this.pinged() ? 840000 : 10000; // 14min if active, 10s if inactive
  this.pingInterval = setInterval(() => {
    this.ping();
    clearInterval(this.pingInterval);
    const intervalMs = getInterval();
    this.pingInterval = setInterval(() => this.ping(), intervalMs);
    console.log(`Next ping in ${intervalMs / 1000} seconds`);
  }, getInterval());
}

  async ping() {
    const response = await this.authService.pingService();
    if (response === true) {
      this.pinged.set(true);
    } else {
      this.pinged.set(false);
    }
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

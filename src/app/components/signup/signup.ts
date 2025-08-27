import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-signup',
  imports: [FormsModule, RouterLink],
  templateUrl: './signup.html',
  styleUrl: './signup.scss'
})
export class Signup {
  displayName: string = '';
  email: string = '';
  password: string = '';
  confirmPassword: string = '';

  constructor(private authService: AuthService, private router: Router) {}

  async signup() {
    if (this.password !== this.confirmPassword) {
      alert('Passwords do not match!');
      return;
    }

    try {
      await this.authService.signUp(this.email, this.password, this.displayName);
      // await this.authService.sendVerificationCode(this.email);
      this.router.navigate(['/verify-email'], {
        state: { name: this.displayName }
      });
    } catch (error) {
      alert(error);
      console.error('Signup failed. Please try again.', error);
    }
  }

  async signInWithGoogle() {
    try {
      await this.authService.signInWithGoogle()
      await this.router.navigate(['/'])
    } catch (error: any) {
      console.error('Google sign-in failed', error.message)
      alert(error.message || 'Google sign-in failed. Try Again.')
    }
  }
}

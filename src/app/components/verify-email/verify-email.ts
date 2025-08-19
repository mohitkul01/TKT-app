import { Component } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-verify-email',
  imports: [FormsModule],
  templateUrl: './verify-email.html',
  styleUrl: './verify-email.scss'
})
export class VerifyEmail {
  verificationCode: string = '';
  email: string = '';
  name: string = '';

  constructor(
    private authService: AuthService,
    private router: Router
  ) {
    this.email = this.authService.userEmail() || '';
    const navigation = this.router.getCurrentNavigation();
    this.name = navigation?.extras.state?.['name'] || '';
    console.log('Name from navigation state:', this.name);
  }

  async verifyCode() {
    try {
      await this.authService.verifyCode(this.email, this.name, this.verificationCode)
      
      await this.router.navigate(['/'])
    } catch (error: any) {
      console.error('Verification failed', error.message);
      alert(error.message || 'Verification failed. Please try again.');
    }
  }

  async resendCode() {
    try {
      await this.authService.sendVerificationCode(this.email)
      alert('Verification code sent to your email.');
    } catch (error: any) {
      alert(error.message || 'Failed to resend verification code. Please try again.');
    }
  }
}

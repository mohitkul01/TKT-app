import { Component, computed } from '@angular/core';
import { AuthService } from '../../services/auth.service';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home {
  user: any;
  
  isLoggedIn = computed(() => this.user() !== null)
  userName = computed(() => this.user()?.displayName ?? 'Guest');

  constructor(private authService: AuthService, private router: Router) {
    this.user = this.authService.getCurrentUser();
  }

  async logout() {
    await this.authService.signOut()
    // await this.router.navigate(['/login'])
  }

}

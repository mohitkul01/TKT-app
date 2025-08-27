import { Injectable, signal, computed } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { 
  createUserWithEmailAndPassword, 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword,
  User as FirebaseUser, 
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

interface UserData {
  name: string;
  email: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private auth = getAuth(initializeApp(environment.firebaseConfig));
  private readonly currentUser = signal<FirebaseUser | null>(null);
  private readonly API_URL = 'http://0.0.0.0:8080'
  isEmailVerified = signal<boolean>(false);
  
  // Computed signals for commonly used values
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly userEmail = computed(() => this.currentUser()?.email ?? null);

  constructor(private http: HttpClient) {
    onAuthStateChanged(this.auth, (user: FirebaseUser | null) => {
      this.currentUser.set(user);
    });
  }
  getCurrentUser() {
    return this.currentUser;
  }

  async signInWithGoogle(): Promise<string> {
    try {
      const provider = new GoogleAuthProvider()
      const result = await signInWithPopup(this.auth, provider)
      const user = result.user;

      // await this.addUserData({
      //   name: user.displayName || '',
      //   email: user.email || ''
      // })

      return `Signed in as ${user.email}`
    } catch (error: any) {
      throw new Error(error.message)
    }
  }

  async signUp(email: string, password: string, userName: string): Promise<string> {
    try {
      const userCredential = await createUserWithEmailAndPassword(this.auth, email, password);
      const user = userCredential.user;
      const response = await this.addUserData({
        name: userName || email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') || '',
        email: user.email || ''
      });
      console.log('User data added (signup service):', response);

      this.isEmailVerified.set(response.is_verified);
      if (!response.is_verified) {
        await this.sendVerificationCode(user.email || '');
      }
      return `Signed up as ${user.email}`;
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  async signIn(email: string, password: string): Promise<string> {
    try {
      const userCredential = await signInWithEmailAndPassword(this.auth, email, password);
      const user = userCredential.user;

      return `Signed in as ${userCredential.user.email}`;
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  async signOut(): Promise<void> {
    try {
      await this.auth.signOut();
      this.currentUser.set(null);
      
    } catch (error: any) {
      throw new Error(error.message);
    }
  }

  private async getAuthHeaders(): Promise<HttpHeaders> {
    const user = this.currentUser();
    if (!user) throw new Error('No user signed in');
    const idToken = await user.getIdToken();
    return new HttpHeaders().set('Authorization', `Bearer ${idToken}`);
  }

  async addUserData(userData: UserData): Promise<any> {
    try {
      const headers = await this.getAuthHeaders();
      return firstValueFrom(this.http.post(`${this.API_URL}/add-user`, userData, { headers }));
    } catch (error: any) {
      throw new Error(`Failed to add user data: ${error.message}`);
    }
  }

  async getUserData(): Promise<any> {
    try {
      const headers = await this.getAuthHeaders();
      return firstValueFrom(this.http.get(`${this.API_URL}/get-user`, { headers }));
    } catch (error: any) {
      throw new Error(`Failed to get user data: ${error.message}`);
    }
  }

  async sendVerificationCode(email: string): Promise<void> {
    try {
      const headers = await this.getAuthHeaders()
      firstValueFrom(this.http.post(`${this.API_URL}/send-verification`, { email }, { headers }));
    } catch (error: any) {
      throw new Error(`Failed to send verification code: ${error.message}`);
    }
  }

  async verifyCode(email: string, name: string, code: string): Promise<void> {
    try {
      const headers = await this.getAuthHeaders()
      firstValueFrom(this.http.post(`${this.API_URL}/verify-code`, { email, code }, { headers })); 
      this.isEmailVerified.set(true); 

      const user = this.currentUser();
      console.log('User from verifyCode:', user);
      if (user) {
        await this.addUserData({
          name: name || email.split('@')[0].replace(/[^a-zA-Z0-9]/g, ''),
          email: user.email || ''
        });
      }
    } catch (error: any) {
      throw new Error(`Failed to verify code: ${error.message}`);
    }
  }
}

